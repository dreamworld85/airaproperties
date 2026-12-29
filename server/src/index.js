import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ override: true });
if (!process.env.DATABASE_URL && !process.env.DB_PASSWORD) {
  dotenv.config({ path: path.resolve(__dirname, "../../.env"), override: true });
  dotenv.config({ path: path.resolve(process.cwd(), "../.env"), override: true });
}

import sharp from "sharp";

// Auto-configure persistent UPLOADS_DIR on Hostinger server immediately at startup
const hostingerUploadsDir = "/home/u859202671/domains/api.airaproperties.in/uploads";
if (!process.env.UPLOADS_DIR && (process.cwd().includes("api.airaproperties.in") || fs.existsSync(hostingerUploadsDir))) {
  process.env.UPLOADS_DIR = hostingerUploadsDir;
}

import { pool } from "./db.js";

// Ensure uploads directory exists
const serverUploadsDir = process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : path.join(process.cwd(), "uploads");
if (!fs.existsSync(serverUploadsDir)) {
  console.log("Creating uploads directory...");
  fs.mkdirSync(serverUploadsDir, { recursive: true });
}

import { seedPlans } from "./seedPlans.js";
import { getStarterPackForRole } from "./utils/starterPack.js";

import authRoutes from "./routes/auth.js";
import propertyRoutes from "./routes/properties.js";
import adminRoutes from "./routes/admin.js";
import userRoutes from "./routes/users.js";
import paymentRoutes from "./routes/payments.js";
import builderRoutes from "./routes/builders.js";
import propertyRequestRoutes from "./routes/propertyRequests.js";
import feedRoutes from "./routes/feeds.js";
import metaWebhookRoutes, { verifyWebhookAndRenewToken } from "./routes/metaWebhook.js";
import { subscribeTokenToTopic, districtToTopic } from "./utils/firebaseAdmin.js";
import { isAdminRequest, isSecretSettingKey, settingsForRequest, isAdminAuthConfigured } from "./middleware/adminAuth.js";

// Auto-migrate database table columns for subscription offers
async function checkDbMigration() {
  try {
    // Ensure base tables exist before checking columns
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(160) UNIQUE,
        phone VARCHAR(20) UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        location VARCHAR(160),
        avatar_url VARCHAR(500),
        role VARCHAR(50) NOT NULL DEFAULT 'user',
        login_count INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS properties (
        id INT AUTO_INCREMENT PRIMARY KEY,
        owner_id INT NOT NULL,
        title VARCHAR(200) NOT NULL,
        property_type ENUM('House','Villa','Apartment','Land','Commercial Space') NOT NULL,
        purpose ENUM('For Sale','For Rent') NOT NULL,
        price DECIMAL(14,2) NOT NULL,
        area_sqft INT NOT NULL,
        address VARCHAR(255) NOT NULL,
        district VARCHAR(80) NOT NULL,
        bedrooms INT DEFAULT 0,
        bathrooms INT DEFAULT 0,
        furnishing ENUM('Unfurnished','Semi-Furnished','Fully Furnished') DEFAULT NULL,
        facing VARCHAR(20),
        property_age VARCHAR(30),
        description TEXT,
        listing_role ENUM('Owner','Broker','Agency') NOT NULL,
        contact_number VARCHAR(20),
        whatsapp_number VARCHAR(20),
        owner_name VARCHAR(120),
        broker_name VARCHAR(120),
        agency_name VARCHAR(120),
        agency_logo_url VARCHAR(500),
        status ENUM('Draft','Pending','Active','Inactive','Rejected','Sold') DEFAULT 'Pending',
        views INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS property_media (
        id INT AUTO_INCREMENT PRIMARY KEY,
        property_id INT NOT NULL,
        media_type ENUM('image','video') NOT NULL,
        url VARCHAR(500) NOT NULL,
        sort_order INT DEFAULT 0,
        FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS saved_properties (
        user_id INT NOT NULL,
        property_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, property_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS enquiries (
        id INT AUTO_INCREMENT PRIMARY KEY,
        property_id INT NOT NULL,
        visitor_id INT NOT NULL,
        name VARCHAR(255) NULL,
        phone VARCHAR(50) NULL,
        email VARCHAR(255) NULL,
        message VARCHAR(500),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
        FOREIGN KEY (visitor_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Ensure columns exist if table was already created
    await pool.query(`
      ALTER TABLE properties 
        ADD COLUMN IF NOT EXISTS fb_post_id VARCHAR(100) NULL,
        ADD COLUMN IF NOT EXISTS ig_post_id VARCHAR(100) NULL;
    `).catch(() => {});

    await pool.query(`
      ALTER TABLE enquiries 
        MODIFY COLUMN visitor_id INT NULL,
        ADD COLUMN IF NOT EXISTS name VARCHAR(255) NULL AFTER visitor_id,
        ADD COLUMN IF NOT EXISTS phone VARCHAR(50) NULL AFTER name,
        ADD COLUMN IF NOT EXISTS email VARCHAR(255) NULL AFTER phone,
        ADD COLUMN IF NOT EXISTS source VARCHAR(50) DEFAULT 'web',
        ADD COLUMN IF NOT EXISTS external_id VARCHAR(120) NULL,
        ADD COLUMN IF NOT EXISTS post_id VARCHAR(120) NULL;
    `).catch(() => {});

    await pool.query(`
      CREATE TABLE IF NOT EXISTS subscription_plans (
        role VARCHAR(50) NOT NULL,
        duration_months INT NOT NULL DEFAULT 1,
        price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        discount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        description VARCHAR(255) NULL DEFAULT '',
        features TEXT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (role, duration_months)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS phone_otps (
        id INT AUTO_INCREMENT PRIMARY KEY,
        phone VARCHAR(20) NOT NULL,
        otp VARCHAR(10) NOT NULL,
        purpose ENUM('signup', 'forgot_password', 'login') NOT NULL DEFAULT 'signup',
        expires_at DATETIME NOT NULL,
        is_verified TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_phone (phone),
        INDEX idx_phone_purpose (phone, purpose)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS role_switch_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        requested_role ENUM('Broker', 'Agency') NOT NULL,
        status ENUM('Pending', 'Approved', 'Rejected') DEFAULT 'Pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS reported_listings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        property_id INT NOT NULL,
        reporter_id INT NOT NULL,
        reason VARCHAR(255) NOT NULL,
        status ENUM('Pending', 'Resolved') DEFAULT 'Pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
        FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NULL,
        action VARCHAR(255) NOT NULL,
        category ENUM('Users', 'Properties', 'System') NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    const [userCols] = await pool.query("SHOW COLUMNS FROM users");
    const userColNames = userCols.map(c => c.Field);
    if (!userColNames.includes("reset_otp")) {
      console.log("Adding reset_otp column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN reset_otp VARCHAR(10) NULL");
    }
    if (!userColNames.includes("reset_otp_expires_at")) {
      console.log("Adding reset_otp_expires_at column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN reset_otp_expires_at DATETIME NULL");
    }
    if (!userColNames.includes("enquiry_credits_left")) {
      console.log("Adding enquiry_credits_left column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN enquiry_credits_left INT NOT NULL DEFAULT 3");
    }
    if (!userColNames.includes("listing_slots_left")) {
      console.log("Adding listing_slots_left column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN listing_slots_left INT NOT NULL DEFAULT 2");
    }

    // Verify credit_transactions table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS credit_transactions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        credit_type VARCHAR(50) NOT NULL,
        transaction_type ENUM('purchase', 'usage', 'refund', 'bonus', 'admin_adjustment') NOT NULL,
        amount_credits INT NOT NULL,
        balance_after INT NOT NULL,
        price_paid DECIMAL(10,2) DEFAULT 0.00,
        currency VARCHAR(10) DEFAULT 'INR',
        payment_id VARCHAR(255) DEFAULT NULL,
        order_id VARCHAR(255) DEFAULT NULL,
        property_id INT DEFAULT NULL,
        notes VARCHAR(255) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_user_type (user_id, credit_type)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    try {
      await pool.query("ALTER TABLE credit_transactions MODIFY COLUMN credit_type VARCHAR(50) NOT NULL");
    } catch (e) {
      // Ignored if already VARCHAR
    }

    const [cols] = await pool.query("SHOW COLUMNS FROM subscription_plans");
    const colNames = cols.map(c => c.Field);
    if (!colNames.includes("description")) {
      console.log("Adding description column to subscription_plans...");
      await pool.query("ALTER TABLE subscription_plans ADD COLUMN description VARCHAR(255) NULL DEFAULT ''");
    }
    if (!colNames.includes("discount")) {
      console.log("Adding discount column to subscription_plans...");
      await pool.query("ALTER TABLE subscription_plans ADD COLUMN discount DECIMAL(10,2) NOT NULL DEFAULT 0.00");
    }
    if (!colNames.includes("plan_type")) {
      console.log("Adding plan_type column to subscription_plans...");
      await pool.query("ALTER TABLE subscription_plans ADD COLUMN plan_type VARCHAR(50) NOT NULL DEFAULT 'combo'");
    } else {
      try {
        await pool.query("ALTER TABLE subscription_plans MODIFY COLUMN plan_type VARCHAR(50) NOT NULL DEFAULT 'combo'");
      } catch (e) {}
    }
    if (!colNames.includes("credits")) {
      console.log("Adding credits column to subscription_plans...");
      await pool.query("ALTER TABLE subscription_plans ADD COLUMN credits INT NOT NULL DEFAULT 10");
    }

    // Seed default Social Media Publish plans if not exists
    try {
      const [socialPlans] = await pool.query("SELECT COUNT(*) AS count FROM subscription_plans WHERE role = 'social_media'");
      if (socialPlans[0].count === 0) {
        console.log("Seeding default Social Media Publish plans...");
        await pool.query(`
          INSERT INTO subscription_plans (plan_id, name, role, plan_type, credits, listing_slots, enquiry_tokens, duration_months, price, discount, description, features, is_active) VALUES
          ('social_media_starter', 'Social Media Starter', 'social_media', 'social_media', 1, 1, 0, 0, 499.00, 100.00, 'Promote 1 Property across Instagram, Facebook & WhatsApp network with dedicated reach.', ?, 1),
          ('social_media_pro', 'Social Media Pro (3 Properties)', 'social_media', 'social_media', 3, 3, 0, 0, 1299.00, 300.00, 'Promote 3 Properties with video highlights and high-engagement targeted campaigns.', ?, 1)
        `, [
          JSON.stringify([
            "1 Property Promoted Across Platforms",
            "Instagram Reel & Carousel Post Blast",
            "Facebook Page & Real Estate Group Sharing",
            "WhatsApp Broadcast to Active Buyers",
            "Verified Listing Badge & Reach Analytics"
          ]),
          JSON.stringify([
            "3 Properties Promoted Across Platforms",
            "Instagram Reels + Story Highlights Blast",
            "Facebook Sponsored Boost & Community Groups",
            "YouTube Shorts Video Showcase",
            "Dedicated Buyer Lead Inquiries Forwarding",
            "Save ₹300 with Multi-Property Discount"
          ])
        ]);
      }
    } catch (e) {
      console.warn("Could not seed default social media plans:", e.message);
    }
    if (!colNames.includes("plan_id")) {
      console.log("Adding plan_id column to subscription_plans...");
      await pool.query("ALTER TABLE subscription_plans ADD COLUMN plan_id VARCHAR(60) NULL");
    }
    
    // Create notifications table if it does not exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        sender_id INT NULL,
        type VARCHAR(50) NOT NULL,
        message VARCHAR(500) NOT NULL,
        property_id INT NULL,
        is_read TINYINT(1) DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
      )
    `);
    console.log("Database notifications table verified.");

    const [notifCols] = await pool.query("SHOW COLUMNS FROM notifications");
    const notifColNames = notifCols.map(c => c.Field);
    if (!notifColNames.includes("title")) {
      console.log("Adding title column to notifications...");
      await pool.query("ALTER TABLE notifications ADD COLUMN title VARCHAR(120) NULL");
    }
    if (!notifColNames.includes("link")) {
      console.log("Adding link column to notifications...");
      await pool.query("ALTER TABLE notifications ADD COLUMN link VARCHAR(255) NULL");
    }

    // Verify push_notifications table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS push_notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        body TEXT NOT NULL,
        image_url VARCHAR(500) NULL,
        click_action VARCHAR(500) NULL,
        target_type VARCHAR(50) DEFAULT 'topic',
        target_topic VARCHAR(100) NULL,
        target_district VARCHAR(100) NULL,
        property_id INT NULL,
        sent_by VARCHAR(50) DEFAULT 'Admin',
        status VARCHAR(50) DEFAULT 'sent',
        error_message TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Verify user_fcm_tokens table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_fcm_tokens (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NULL,
        token VARCHAR(500) NOT NULL UNIQUE,
        device_info VARCHAR(255) NULL,
        district VARCHAR(100) NULL,
        last_seen_at TIMESTAMP NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    try {
      await pool.query("ALTER TABLE user_fcm_tokens ADD COLUMN district VARCHAR(100) NULL");
    } catch (_ignoreErr) {}
    try {
      await pool.query("ALTER TABLE user_fcm_tokens ADD COLUMN last_seen_at TIMESTAMP NULL");
    } catch (_ignoreErr) {}
    try {
      await pool.query("ALTER TABLE user_fcm_tokens ADD COLUMN is_admin TINYINT(1) DEFAULT 0");
    } catch (_ignoreErr) {}
    try {
      await pool.query("ALTER TABLE user_fcm_tokens ADD COLUMN role VARCHAR(50) NULL");
    } catch (_ignoreErr) {}

    // Verify settings table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS settings (
        \`key\` VARCHAR(120) PRIMARY KEY,
        \`value\` LONGTEXT NOT NULL
      )
    `);

    try {
      await pool.query("ALTER TABLE settings MODIFY COLUMN `value` LONGTEXT NOT NULL");
    } catch (_ignoreErr) {
      // Column may already be LONGTEXT
    }

    // Verify social_accounts table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS social_accounts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        provider VARCHAR(20) NOT NULL,
        provider_user_id VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY unique_provider_user (provider, provider_user_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);
    console.log("Database social_accounts table verified.");

    // Meta Messenger & Marketplace Lead Tables
    await pool.query(`
      CREATE TABLE IF NOT EXISTS fb_conversations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        thread_key VARCHAR(160) UNIQUE NOT NULL,
        sender_psid VARCHAR(100) NOT NULL,
        sender_name VARCHAR(160),
        sender_profile_pic VARCHAR(500),
        page_id VARCHAR(100),
        channel_type ENUM('marketplace','page_dm') NOT NULL DEFAULT 'page_dm',
        property_id INT NULL,
        listing_ref VARCHAR(160) NULL,
        listing_title VARCHAR(255) NULL,
        last_message TEXT,
        last_message_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        unread_count INT DEFAULT 0,
        status ENUM('new','in_progress','resolved') DEFAULT 'new',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_fb_conv_channel (channel_type),
        INDEX idx_fb_conv_property (property_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS fb_messages (
        id INT AUTO_INCREMENT PRIMARY KEY,
        conversation_id INT NOT NULL,
        mid VARCHAR(180) UNIQUE NULL,
        direction ENUM('inbound','outbound') NOT NULL DEFAULT 'inbound',
        sender_psid VARCHAR(100),
        message_text TEXT,
        attachments_json TEXT NULL,
        referral_json TEXT NULL,
        is_marketplace TINYINT(1) DEFAULT 0,
        sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (conversation_id) REFERENCES fb_conversations(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS fb_webhook_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        event_type VARCHAR(80) NOT NULL,
        channel_type VARCHAR(40),
        payload_summary TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Database Meta Messenger & Marketplace lead tables verified.");

    // Seed default landing page settings if they don't exist
    const defaultSettings = [
      { key: "landing_hero_title", value: "Find Your Perfect Kerala Nest & Escape" },
      { key: "landing_hero_description", value: "Explore curated houses, villas, apartments, and land plots across the lush greenery of Kerala. Connect directly with owners, brokers, and certified agencies." },
      { key: "landing_hero_image", value: "https://images.unsplash.com/photo-1564507592333-c60657eea523?w=1000&q=80" },
      { key: "landing_app_title", value: "Download Our Mobile App For Real-Time Notifications" },
      { key: "landing_app_description", value: "Visiting our mobile app gives you access to maps, instant push notifications for matching properties, real-time agent chats, and location-aware search features. Scan the QR code or click the download button below to load the mobile-optimized experience directly on your smartphone." },
      { key: "landing_app_download_url", value: "http://localhost:5173/login" },
      { key: "landing_app_qr_image", value: "" },
      { key: "login_heading", value: "Hello!" },
      { key: "login_subheading", value: "Welcome to Property" },
      { key: "desktop_logo_url", value: "/brand_logo-web.png" },
      { key: "mobile_logo_url", value: "/brand_logo.png" }
    ];

    for (const setting of defaultSettings) {
      await pool.query(
        "INSERT IGNORE INTO settings (`key`, `value`) VALUES (?, ?)",
        [setting.key, setting.value]
      );
    }

    // Verify app_download_page_settings table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app_download_page_settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        brand_logo_url VARCHAR(255) NULL,
        main_title VARCHAR(255) NOT NULL,
        subtitle VARCHAR(500) NOT NULL,
        google_play_url VARCHAR(255) NOT NULL,
        app_store_url VARCHAR(255) NOT NULL,
        safe_secure_title VARCHAR(255) NOT NULL,
        safe_secure_desc VARCHAR(255) NOT NULL,
        trusted_users_title VARCHAR(255) NOT NULL,
        trusted_users_desc VARCHAR(255) NOT NULL,
        footer_brand VARCHAR(255) NOT NULL,
        footer_tagline VARCHAR(255) NOT NULL
      )
    `);

    const [downloadSettingsCount] = await pool.query("SELECT COUNT(*) as count FROM app_download_page_settings");
    if (downloadSettingsCount[0].count === 0) {
      await pool.query(`
        INSERT INTO app_download_page_settings (
          brand_logo_url, 
          main_title, 
          subtitle, 
          google_play_url, 
          app_store_url, 
          safe_secure_title, 
          safe_secure_desc, 
          trusted_users_title, 
          trusted_users_desc, 
          footer_brand, 
          footer_tagline
        ) VALUES (
          '', 
          'You\\'ve received a property on Kerala Realty', 
          'To view this property and more details, download the Kerala Realty app.', 
          'https://play.google.com/store', 
          'https://www.apple.com/app-store', 
          'Safe & Secure', 
          'We don\\'t share any personal information.', 
          'Trusted by thousands', 
          'Trusted by thousands of users across Kerala.', 
          'Kerala Realty', 
          'Your trusted property partner in Kerala'
        )
      `);
      console.log("Seeded default app download page settings successfully.");
    }

    // Verify mobile_share_page_settings table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS mobile_share_page_settings (
        id INT AUTO_INCREMENT PRIMARY KEY,
        brand_name VARCHAR(150) NOT NULL,
        brand_logo_url VARCHAR(255) NULL,
        tagline VARCHAR(255) NOT NULL,
        illustration_url VARCHAR(255) NULL,
        description_quote VARCHAR(500) NOT NULL,
        button_text VARCHAR(150) NOT NULL,
        google_play_url VARCHAR(255) NOT NULL,
        app_store_url VARCHAR(255) NOT NULL,
        trust_text VARCHAR(255) NOT NULL
      )
    `);

    const [shareCols] = await pool.query("SHOW COLUMNS FROM mobile_share_page_settings");
    const shareColNames = shareCols.map(c => c.Field);
    if (!shareColNames.includes("background_image_url")) {
      console.log("Adding background_image_url column to mobile_share_page_settings...");
      await pool.query("ALTER TABLE mobile_share_page_settings ADD COLUMN background_image_url VARCHAR(255) NULL DEFAULT '/share_interstitial_bg.png'");
    }

    const [mobileShareSettingsCount] = await pool.query("SELECT COUNT(*) as count FROM mobile_share_page_settings");
    if (mobileShareSettingsCount[0].count === 0) {
      await pool.query(`
        INSERT INTO mobile_share_page_settings (
          brand_name,
          brand_logo_url,
          tagline,
          illustration_url,
          description_quote,
          button_text,
          google_play_url,
          app_store_url,
          trust_text
        ) VALUES (
          'Aira Properties',
          '/brand_logo.png',
          'Your trusted property partner',
          '',
          'The best way to buy, sell and rent properties.',
          'Download the App to continue',
          'https://play.google.com/store',
          'https://www.apple.com/app-store',
          'Secure. Trusted. Reliable.'
        )
      `);
      console.log("Seeded default mobile share page settings successfully.");
    }

    // Verify landing_features table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS landing_features (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(150) NOT NULL,
        description TEXT NOT NULL,
        icon VARCHAR(80) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Seed default landing features if empty
    const [featuresCount] = await pool.query("SELECT COUNT(*) as count FROM landing_features");
    if (featuresCount[0].count === 0) {
      const defaultFeatures = [
        { title: "Verified Listings", description: "Every property on our platform goes through mandatory moderation and title review checks, ensuring high-quality leads and scam-free deals.", icon: "CheckCircle2" },
        { title: "District & Local Maps", description: "Easily filter properties by district, location, area size, and exact budget. Make informed choices with local community map references.", icon: "Map" },
        { title: "Direct Inquiry Channels", description: "Direct phone and WhatsApp integrations let you contact owners or certified agents instantly, cutting out unnecessary delay or middleman margins.", icon: "Shield" }
      ];
      for (const feat of defaultFeatures) {
        await pool.query(
          "INSERT INTO landing_features (title, description, icon) VALUES (?, ?, ?)",
          [feat.title, feat.description, feat.icon]
        );
      }
      console.log("Seeded default landing page features successfully.");
    }

    // Verify property_reviews table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS property_reviews (
        id INT AUTO_INCREMENT PRIMARY KEY,
        property_id INT NOT NULL,
        user_id INT NOT NULL,
        rating INT NOT NULL,
        comment TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);
    console.log("Database property_reviews table verified.");

    // Verify customer_reviews table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS customer_reviews (
        id INT AUTO_INCREMENT PRIMARY KEY,
        target_user_id INT NOT NULL,
        reviewer_id INT NULL,
        reviewer_name VARCHAR(120) NOT NULL,
        reviewer_phone VARCHAR(50) NULL,
        reviewer_email VARCHAR(160) NULL,
        rating INT NOT NULL DEFAULT 5,
        comment TEXT NOT NULL,
        is_confirmed TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_target_user (target_user_id),
        INDEX idx_reviewer (reviewer_id),
        INDEX idx_confirmed (is_confirmed)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Database customer_reviews table verified.");

    // Verify property_views table exists and has all columns
    await pool.query(`
      CREATE TABLE IF NOT EXISTS property_views (
        id INT AUTO_INCREMENT PRIMARY KEY,
        property_id INT NOT NULL,
        visitor_id INT NULL,
        ip_address VARCHAR(100) NULL,
        user_agent VARCHAR(500) NULL,
        viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
        FOREIGN KEY (visitor_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Migrate property_views if columns are missing
    const [viewCols] = await pool.query("SHOW COLUMNS FROM property_views");
    const viewColNames = viewCols.map(c => c.Field);
    if (!viewColNames.includes("ip_address")) {
      console.log("Adding ip_address column to property_views...");
      await pool.query("ALTER TABLE property_views ADD COLUMN ip_address VARCHAR(100) NULL");
    }
    if (!viewColNames.includes("user_agent")) {
      console.log("Adding user_agent column to property_views...");
      await pool.query("ALTER TABLE property_views ADD COLUMN user_agent VARCHAR(500) NULL");
    }
    console.log("Database property_views table verified.");
    
    // Seed default trial days if not exists
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('default_trial_days', '5')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('default_trial_days_broker', '5')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('default_trial_days_agency', '3')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('default_free_inquiries_owner', '15')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('default_free_listings_owner', '1')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('default_free_inquiries_broker', '35')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('default_free_listings_broker', '10')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('default_free_inquiries_agency', '100')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('default_free_listings_agency', '15')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('contact_email', 'support@airaproperties.in')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('contact_phone', '+91 484 2901234 (10 AM - 6 PM)')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('contact_address', 'Aira Properties Private Limited,\\nInfopark Phase II, Kakkanad,\\nKochi, Kerala - 682030')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('featured_price', '299')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('featured_text', 'Pin your listing to the top of home feed and search results to get up to 10x more leads.')");

    // Add custom trial and free subscription columns to users table
    const [existingUserCols] = await pool.query("SHOW COLUMNS FROM users");
    const existingUserColNames = existingUserCols.map(c => c.Field);
    
    if (!existingUserColNames.includes("role")) {
      console.log("Adding role column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN role VARCHAR(50) NOT NULL DEFAULT 'user'");
    }

    if (!existingUserColNames.includes("trial_ends_at")) {
      console.log("Adding trial_ends_at column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN trial_ends_at DATETIME NULL");
    }

    if (!existingUserColNames.includes("subscription_status")) {
      console.log("Adding subscription_status column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN subscription_status VARCHAR(50) NULL");
    }

    if (!existingUserColNames.includes("razorpay_subscription_id")) {
      console.log("Adding razorpay_subscription_id column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN razorpay_subscription_id VARCHAR(255) NULL");
    }

    if (!existingUserColNames.includes("is_disabled")) {
      console.log("Adding is_disabled column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN is_disabled TINYINT(1) NOT NULL DEFAULT 0");
    }

    if (!existingUserColNames.includes("login_count")) {
      console.log("Adding login_count column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN login_count INT NOT NULL DEFAULT 0").catch(() => {});
      await pool.query("UPDATE users SET login_count = 1 WHERE last_login IS NOT NULL").catch(() => {});
    }

    if (!userColNames.includes("last_login")) {
      console.log("Adding last_login column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN last_login TIMESTAMP NULL");
    }

    if (!userColNames.includes("custom_trial_expiry")) {
      console.log("Adding custom_trial_expiry column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN custom_trial_expiry DATETIME NULL");
    }
    
    if (!userColNames.includes("is_free_subscription_granted")) {
      console.log("Adding is_free_subscription_granted column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN is_free_subscription_granted TINYINT(1) NOT NULL DEFAULT 0");
    }

    if (!userColNames.includes("subscription_expires_at")) {
      console.log("Adding subscription_expires_at column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN subscription_expires_at DATETIME NULL");
    }

    if (!userColNames.includes("subscription_duration_months")) {
      console.log("Adding subscription_duration_months column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN subscription_duration_months INT NULL");
    }

    if (!userColNames.includes("agency_address")) {
      console.log("Adding agency_address column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN agency_address TEXT NULL");
    }

    if (!userColNames.includes("agency_district")) {
      console.log("Adding agency_district column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN agency_district VARCHAR(100) NULL");
    }

    if (!userColNames.includes("agency_logo_url")) {
      console.log("Adding agency_logo_url column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN agency_logo_url VARCHAR(255) NULL");
    }

    if (!userColNames.includes("whatsapp_number")) {
      console.log("Adding whatsapp_number column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN whatsapp_number VARCHAR(50) NULL");
    }

    if (!userColNames.includes("agency_banner_url")) {
      console.log("Adding agency_banner_url column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN agency_banner_url VARCHAR(500) NULL");
    }

    if (!userColNames.includes("state")) {
      console.log("Adding state column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN state VARCHAR(100) NULL DEFAULT 'Kerala'");
    }

    if (!userColNames.includes("district")) {
      console.log("Adding district column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN district VARCHAR(100) NULL");
    }

    if (!userColNames.includes("address")) {
      console.log("Adding address column to users...");
      await pool.query("ALTER TABLE users ADD COLUMN address TEXT NULL");
    }

    // Modify subscription_plans table schema
    const [planCols] = await pool.query("SHOW COLUMNS FROM subscription_plans");
    const planColNames = planCols.map(c => c.Field);
    if (!planColNames.includes("duration_months")) {
      console.log("Upgrading subscription_plans table for multi-duration plans...");
      await pool.query("ALTER TABLE subscription_plans DROP PRIMARY KEY");
      await pool.query("ALTER TABLE subscription_plans ADD COLUMN duration_months INT NOT NULL DEFAULT 1");
      await pool.query("ALTER TABLE subscription_plans ADD PRIMARY KEY (role, duration_months)");
      
      // Seed 6-month and 12-month plans (and User buyer plans)
      await pool.query(`
        INSERT IGNORE INTO subscription_plans (role, duration_months, price, discount, description) VALUES
        ('Owner', 6, 75.00, 15.00, 'Save 20% on 6-month plan'),
        ('Owner', 12, 120.00, 30.00, 'Best Value: 1 year premium'),
        ('Broker', 6, 950.00, 190.00, 'Save 17%: 6 months broker plan'),
        ('Broker', 12, 1600.00, 400.00, 'Best Value: 1 year broker premium'),
        ('Agency', 6, 999.00, 199.00, 'Save 17%: 6 months agency plan'),
        ('Agency', 12, 1699.00, 400.00, 'Best Value: 1 year agency premium'),
        ('User', 1, 20.00, 0.00, 'Buyer basic subscription to unlock unlimited contacts'),
        ('User', 6, 99.00, 20.00, 'Save 17%: 6 months buyer plan'),
        ('User', 12, 150.00, 30.00, 'Best Value: 1 year buyer premium')
      `);
    }

    // Ensure role column is VARCHAR(50) and features column exists
    await pool.query("ALTER TABLE subscription_plans MODIFY COLUMN role VARCHAR(50) NOT NULL");
    const [updatedPlanCols] = await pool.query("SHOW COLUMNS FROM subscription_plans");
    const updatedPlanColNames = updatedPlanCols.map(c => c.Field);
    if (!updatedPlanColNames.includes("features")) {
      await pool.query("ALTER TABLE subscription_plans ADD COLUMN features TEXT NULL");
    }

    if (!updatedPlanColNames.includes("is_active")) {
      await pool.query("ALTER TABLE subscription_plans ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1");
    }

    // Add use_admin_contact column to properties table
    const [propCols] = await pool.query("SHOW COLUMNS FROM properties");
    const propColNames = propCols.map(c => c.Field);
    if (!propColNames.includes("use_admin_contact")) {
      console.log("Adding use_admin_contact column to properties...");
      await pool.query("ALTER TABLE properties ADD COLUMN use_admin_contact TINYINT(1) NOT NULL DEFAULT 0");
    }

    if (!propColNames.includes("is_price_negotiable")) {
      console.log("Adding is_price_negotiable column to properties...");
      await pool.query("ALTER TABLE properties ADD COLUMN is_price_negotiable TINYINT(1) NOT NULL DEFAULT 0");
    }

    if (!propColNames.includes("is_featured")) {
      console.log("Adding is_featured column to properties...");
      await pool.query("ALTER TABLE properties ADD COLUMN is_featured TINYINT(1) NOT NULL DEFAULT 0");
    }

    if (!propColNames.includes("is_broker_personal_property")) {
      console.log("Adding is_broker_personal_property column to properties...");
      await pool.query("ALTER TABLE properties ADD COLUMN is_broker_personal_property TINYINT(1) NOT NULL DEFAULT 0");
    }

    if (!propColNames.includes("state")) {
      console.log("Adding state column to properties...");
      await pool.query("ALTER TABLE properties ADD COLUMN state VARCHAR(100) NOT NULL DEFAULT 'Kerala'");
    }

    if (!propColNames.includes("area_unit")) {
      console.log("Adding area_unit column to properties...");
      await pool.query("ALTER TABLE properties ADD COLUMN area_unit VARCHAR(30) NULL DEFAULT 'Cents'");
    }

    if (!propColNames.includes("land_area")) {
      console.log("Adding land_area column to properties...");
      await pool.query("ALTER TABLE properties ADD COLUMN land_area VARCHAR(100) NULL");
    }

    if (!propColNames.includes("building_area")) {
      console.log("Adding building_area column to properties...");
      await pool.query("ALTER TABLE properties ADD COLUMN building_area VARCHAR(100) NULL");
    }

    if (!propColNames.includes("land_type")) {
      console.log("Adding land_type column to properties...");
      await pool.query("ALTER TABLE properties ADD COLUMN land_type VARCHAR(50) NULL");
    }

    // Ensure 'Sold' is in status ENUM of properties table and migrate any blank status to 'Sold'
    try {
      await pool.query("ALTER TABLE properties MODIFY COLUMN status ENUM('Draft','Pending','Active','Inactive','Rejected','Sold') DEFAULT 'Pending'");
      await pool.query("UPDATE properties SET status = 'Sold' WHERE status = '' OR status IS NULL");
      console.log("Properties status ENUM successfully updated to include 'Sold'");
    } catch (enumErr) {
      console.error("Error migrating properties status enum:", enumErr.message);
    }

    // Ensure furnishing column is VARCHAR(100) so any furnishing value (Unfurnished, Semi-Furnished, Fully Furnished) works reliably
    try {
      await pool.query("ALTER TABLE properties MODIFY COLUMN furnishing VARCHAR(100) NULL DEFAULT NULL");
      console.log("Properties furnishing column verified as VARCHAR(100)");
    } catch (furnishErr) {
      console.warn("Notice: properties furnishing alter:", furnishErr.message);
    }

    // Run role migration: User -> user, Owner -> owner, etc.
    await pool.query("UPDATE users SET role = 'user' WHERE role = 'User' OR role = 'buyer' OR role = ''");
    await pool.query("UPDATE users SET role = 'owner' WHERE role = 'Owner'");
    await pool.query("UPDATE users SET role = 'broker' WHERE role = 'Broker'");
    await pool.query("UPDATE users SET role = 'agency' WHERE role = 'Agency'");

    // Modify Enum column to lowercase
    await pool.query("ALTER TABLE users MODIFY COLUMN role ENUM('owner','broker','agency','user','Admin') DEFAULT 'user'");

    // Convert subscription plans roles
    await pool.query("UPDATE subscription_plans SET role = 'user' WHERE role = 'User' OR role = 'buyer'");
    await pool.query("UPDATE subscription_plans SET role = 'owner' WHERE role = 'Owner'");
    await pool.query("UPDATE subscription_plans SET role = 'broker' WHERE role = 'Broker'");
    await pool.query("UPDATE subscription_plans SET role = 'agency' WHERE role = 'Agency'");

    // Seed default admin contact number and email
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('admin_contact_number', '+91 94460 12345')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('admin_email', 'admin@keralarealty.com')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('default_trial_days_user', '30')");
    await pool.query("INSERT IGNORE INTO settings (`key`, `value`) VALUES ('default_free_inquiries_limit', '20')");

    // Create contact_clicks table tracking unique contact clicks
    await pool.query(`
      CREATE TABLE IF NOT EXISTS contact_clicks (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        property_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY unique_user_property (user_id, property_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Create property_leads table tracking calls and whatsapp clicks
    await pool.query(`
      CREATE TABLE IF NOT EXISTS property_leads (
        id INT AUTO_INCREMENT PRIMARY KEY,
        property_id INT NOT NULL,
        user_id INT NULL,
        interaction_type VARCHAR(20) NOT NULL DEFAULT 'Call',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_pl_prop (property_id),
        INDEX idx_pl_user (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Create top_locations table if it does not exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS top_locations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        state VARCHAR(255) NOT NULL DEFAULT 'Kerala',
        image_url VARCHAR(500) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Verify top_locations has state column
    const [topLocCols] = await pool.query("SHOW COLUMNS FROM top_locations");
    const topLocColNames = topLocCols.map(c => c.Field);
    if (!topLocColNames.includes("state")) {
      console.log("Adding state column to top_locations...");
      await pool.query("ALTER TABLE top_locations ADD COLUMN state VARCHAR(255) NOT NULL DEFAULT 'Kerala'");
    }
    // Update known non-kerala locations
    await pool.query("UPDATE top_locations SET state = 'Karnataka' WHERE (name LIKE '%Bangalore%' OR name LIKE '%Bengaluru%') AND (state IS NULL OR state = '' OR state = 'Kerala')");
    console.log("Database top_locations table verified.");

    // Create property_types table if it does not exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS property_types (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        category VARCHAR(50) NOT NULL DEFAULT 'Residential',
        icon_url VARCHAR(500) NULL,
        show_pc_header TINYINT(1) NOT NULL DEFAULT 0,
        show_mobile_header TINYINT(1) NOT NULL DEFAULT 0,
        for_sale TINYINT(1) NOT NULL DEFAULT 1,
        for_rent TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Ensure columns exist if table was already created
    const [ptCols] = await pool.query("SHOW COLUMNS FROM property_types");
    const ptColNames = ptCols.map(c => c.Field);
    if (!ptColNames.includes("icon_url")) {
      console.log("Adding icon_url column to property_types...");
      await pool.query("ALTER TABLE property_types ADD COLUMN icon_url VARCHAR(500) NULL");
    }
    if (!ptColNames.includes("show_pc_header")) {
      console.log("Adding show_pc_header column to property_types...");
      await pool.query("ALTER TABLE property_types ADD COLUMN show_pc_header TINYINT(1) NOT NULL DEFAULT 0");
    }
    if (!ptColNames.includes("show_mobile_header")) {
      console.log("Adding show_mobile_header column to property_types...");
      await pool.query("ALTER TABLE property_types ADD COLUMN show_mobile_header TINYINT(1) NOT NULL DEFAULT 0");
    }
    if (!ptColNames.includes("sort_order")) {
      console.log("Adding sort_order column to property_types...");
      await pool.query("ALTER TABLE property_types ADD COLUMN sort_order INT NOT NULL DEFAULT 0");
      await pool.query("UPDATE property_types SET sort_order = id WHERE sort_order = 0");
    }

    const [existingTypes] = await pool.query("SELECT COUNT(*) as count FROM property_types");
    if (existingTypes[0].count === 0) {
      console.log("Seeding default property types...");
      const defaultTypes = [
        ['Apartment', 'Residential', '/images/Apartment.svg', 1, 1, 1, 1],
        ['Independent House / Villa', 'Residential', '/images/villa.svg', 1, 1, 1, 1],
        ['Plot / Land', 'Both', '/images/villa.svg', 1, 1, 1, 1],
        ['House', 'Residential', '/images/house.svg', 1, 1, 1, 1],
        ['Builder Floor', 'Residential', '/images/house.svg', 0, 0, 1, 1],
        ['1 RK/ Studio Apartment', 'Residential', '/images/Apartment.svg', 0, 0, 1, 1],
        ['Farmhouse', 'Residential', '/images/villa.svg', 0, 0, 1, 0],
        ['Serviced Apartment', 'Residential', '/images/Apartment.svg', 0, 0, 0, 1],
        ['Office Space', 'Commercial', '/images/Apartment.svg', 0, 0, 1, 1],
        ['Retail Shop', 'Commercial', '/images/Apartment.svg', 0, 0, 1, 1],
        ['Warehouse', 'Commercial', '/images/Apartment.svg', 0, 0, 1, 1],
        ['Co-working Space', 'Commercial', '/images/Apartment.svg', 0, 0, 0, 1],
        ['Hotels/Resorts', 'Commercial', '/images/Apartment.svg', 1, 1, 1, 1],
        ['Other', 'Both', '/images/all-properties.svg', 0, 0, 1, 1]
      ];
      for (const item of defaultTypes) {
        await pool.query(
          "INSERT IGNORE INTO property_types (name, category, icon_url, show_pc_header, show_mobile_header, for_sale, for_rent) VALUES (?, ?, ?, ?, ?, ?, ?)",
          item
        );
      }
    } else {
      // Ensure House exists if not present
      await pool.query(
        "INSERT IGNORE INTO property_types (name, category, icon_url, show_pc_header, show_mobile_header, for_sale, for_rent) VALUES ('House', 'Residential', '/images/house.svg', 1, 1, 1, 1)"
      );
      // Ensure Hotels/Resorts exists if not present
      await pool.query(
        "INSERT IGNORE INTO property_types (name, category, icon_url, show_pc_header, show_mobile_header, for_sale, for_rent) VALUES ('Hotels/Resorts', 'Commercial', '/images/Apartment.svg', 1, 1, 1, 1)"
      );
      // Update default icons and header flags for key types if currently NULL or empty
      await pool.query("UPDATE property_types SET icon_url = '/images/Apartment.svg', show_pc_header = 1, show_mobile_header = 1 WHERE name = 'Apartment' AND (icon_url IS NULL OR icon_url = '')");
      await pool.query("UPDATE property_types SET icon_url = '/images/villa.svg', show_pc_header = 1, show_mobile_header = 1 WHERE name = 'Independent House / Villa' AND (icon_url IS NULL OR icon_url = '')");
      await pool.query("UPDATE property_types SET icon_url = '/images/villa.svg', show_pc_header = 1, show_mobile_header = 1 WHERE name = 'Plot / Land' AND (icon_url IS NULL OR icon_url = '')");
      await pool.query("UPDATE property_types SET icon_url = '/images/house.svg', show_pc_header = 1, show_mobile_header = 1 WHERE name = 'House' AND (icon_url IS NULL OR icon_url = '')");
      await pool.query("UPDATE property_types SET icon_url = '/images/villa.svg' WHERE icon_url IS NULL OR icon_url = ''");
    }
    console.log("Database property_types table verified.");

    // Create property_requests table if it does not exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS property_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NULL,
        full_name VARCHAR(150) NOT NULL,
        phone VARCHAR(50) NOT NULL,
        email VARCHAR(150) NULL,
        request_type VARCHAR(50) NOT NULL,
        property_type VARCHAR(50) NOT NULL,
        preferred_location VARCHAR(200) NOT NULL,
        bedrooms VARCHAR(50) NULL,
        budget_range VARCHAR(100) NOT NULL,
        move_in_date VARCHAR(100) NULL,
        furnished VARCHAR(50) NULL,
        description TEXT NOT NULL,
        special_requirements TEXT NULL,
        contact_preference VARCHAR(100) NULL,
        best_time_to_contact VARCHAR(100) NULL,
        status VARCHAR(50) DEFAULT 'New',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_request_type (request_type),
        INDEX idx_location (preferred_location),
        INDEX idx_status (status),
        INDEX idx_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Database property_requests table verified.");

    // Create service_enquiries table if it does not exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS service_enquiries (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NULL,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(120) NOT NULL,
        city VARCHAR(120) NOT NULL,
        user_class VARCHAR(50) NOT NULL,
        phone VARCHAR(50) NOT NULL,
        service_name VARCHAR(120) NOT NULL,
        status VARCHAR(50) DEFAULT 'New',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Database service_enquiries table verified.");

    // Seed default top locations if empty
    const [locations] = await pool.query("SELECT COUNT(*) AS count FROM top_locations");
    if (locations[0].count === 0) {
      console.log("Seeding default top locations...");
      const defaultLocations = [
        { name: "Bali", image_url: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=300&h=300&fit=crop" },
        { name: "Jakarta", image_url: "https://images.unsplash.com/photo-1505995433366-e12047f3f144?w=300&h=300&fit=crop" },
        { name: "Yogyakarta", image_url: "https://images.unsplash.com/photo-1584810359583-96fc3448beaa?w=300&h=300&fit=crop" }
      ];
      for (const loc of defaultLocations) {
        await pool.query("INSERT INTO top_locations (name, image_url) VALUES (?, ?)", [loc.name, loc.image_url]);
      }
    }

    // Create builder_inquiries table if it does not exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS builder_inquiries (
        id INT AUTO_INCREMENT PRIMARY KEY,
        company_name VARCHAR(200) NOT NULL,
        contact_person VARCHAR(120) NOT NULL,
        phone VARCHAR(30) NOT NULL,
        email VARCHAR(160) NOT NULL,
        office_address TEXT NOT NULL,
        city_district VARCHAR(100) DEFAULT '',
        active_projects VARCHAR(50) DEFAULT '1-2 Projects',
        package_preference VARCHAR(100) DEFAULT 'Builder Standard',
        experience_years INT DEFAULT 0,
        message TEXT,
        status ENUM('Pending', 'Contacted', 'Approved', 'Rejected') DEFAULT 'Pending',
        admin_notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Database builder_inquiries table verified.");

    // Create builders table if it does not exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS builders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(200) NOT NULL,
        slug VARCHAR(200) UNIQUE NOT NULL,
        tagline VARCHAR(255) DEFAULT '',
        logo_url VARCHAR(500) DEFAULT '',
        banner_url VARCHAR(500) DEFAULT '',
        about TEXT,
        experience_years INT DEFAULT 15,
        total_projects INT DEFAULT 20,
        ongoing_projects INT DEFAULT 5,
        completed_projects INT DEFAULT 15,
        upcoming_projects INT DEFAULT 3,
        rera_id VARCHAR(100) DEFAULT '',
        office_address TEXT,
        district VARCHAR(100) DEFAULT 'Kochi',
        phone VARCHAR(50) DEFAULT '',
        email VARCHAR(160) DEFAULT '',
        website VARCHAR(255) DEFAULT '',
        is_featured TINYINT(1) DEFAULT 1,
        is_verified TINYINT(1) DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Database builders table verified.");

    // Create builder_projects table if it does not exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS builder_projects (
        id INT AUTO_INCREMENT PRIMARY KEY,
        builder_id INT NOT NULL,
        title VARCHAR(200) NOT NULL,
        project_type VARCHAR(100) DEFAULT 'Luxury Apartments',
        status ENUM('Completed', 'Ongoing', 'Upcoming') NOT NULL DEFAULT 'Ongoing',
        location VARCHAR(200) NOT NULL,
        district VARCHAR(100) NOT NULL,
        price_range VARCHAR(100) NOT NULL,
        units_config VARCHAR(150) NOT NULL,
        area_sqft_range VARCHAR(100) DEFAULT '1200 - 2400 sq.ft',
        possession_date VARCHAR(100) DEFAULT 'Dec 2026',
        cover_image VARCHAR(500) NOT NULL,
        gallery_images JSON,
        rera_reg_number VARCHAR(100) DEFAULT '',
        amenities JSON,
        brochure_url VARCHAR(500) DEFAULT '',
        is_featured TINYINT(1) DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (builder_id) REFERENCES builders(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Database builder_projects table verified.");

    // Create builder_leads table if it does not exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS builder_leads (
        id INT AUTO_INCREMENT PRIMARY KEY,
        builder_id INT NOT NULL,
        project_id INT NULL,
        name VARCHAR(120) NOT NULL,
        phone VARCHAR(30) NOT NULL,
        email VARCHAR(160) NULL,
        message TEXT,
        source VARCHAR(50) DEFAULT 'microsite',
        status ENUM('New', 'Contacted', 'Qualified', 'Closed') DEFAULT 'New',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (builder_id) REFERENCES builders(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    console.log("Database builder_leads table verified.");

    // Seed default verified builders and projects if empty
    const [existingBuilders] = await pool.query("SELECT COUNT(*) AS count FROM builders");
    if (existingBuilders[0].count === 0) {
      console.log("Seeding verified builders and project showcases...");
      
      // 1. Skyline Builders
      const [skylineRes] = await pool.query(
        `INSERT INTO builders (name, slug, tagline, logo_url, banner_url, about, experience_years, total_projects, ongoing_projects, completed_projects, upcoming_projects, rera_id, office_address, district, phone, email, website)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          "Skyline Builders",
          "skyline-builders",
          "Crafting Iconic Living Landmarks Across Kerala Since 1989",
          "https://images.unsplash.com/photo-1541888946425-d0fbb1861593?w=200&h=200&fit=crop",
          "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1600&h=600&fit=crop",
          "With over three decades of engineering excellence, Skyline Builders has redefined luxury urban living in Kerala. Having successfully delivered more than 150 landmarks across Kochi, Trivandrum, Kozhikode, and Kottayam, our commitment to architectural purity, green living standards, and punctual handovers makes us Kerala's most awarded real estate pioneer.",
          35, 154, 8, 142, 4,
          "K-RERA/PRJ/ERN/042/2021",
          "Skyline House, Rajaji Road, Kochi, Kerala - 682035",
          "Ernakulam",
          "+91 484 4077777",
          "enquiries@skylinebuilders.com",
          "https://www.skylinebuilders.com"
        ]
      );
      const skylineId = skylineRes.insertId;

      await pool.query(
        `INSERT INTO builder_projects (builder_id, title, project_type, status, location, district, price_range, units_config, area_sqft_range, possession_date, cover_image, gallery_images, rera_reg_number, amenities)
         VALUES 
         (?, 'Skyline Epic Waterfront', 'Luxury Waterfront Apartments', 'Ongoing', 'Marine Drive', 'Ernakulam', '₹1.85 Cr - ₹3.40 Cr', '3 & 4 BHK Panoramic Sky Suites', '2150 - 3800 sq.ft', 'December 2026', 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1000&fit=crop', '[]', 'K-RERA/PRJ/089/2023', '["Infinity Pool overlooking Arabian Sea", "Rooftop Helipad & Sky Lounge", "Automated Smart Home Controls", "Clubhouse & Squash Court", "EV Superchargers"]'),
         (?, 'Skyline Cambridge Greens', 'Smart Urban Residences', 'Ongoing', 'Edappally Metro Station', 'Ernakulam', '₹78 Lakhs - ₹1.25 Cr', '2 & 3 BHK Contemporary Homes', '1180 - 1760 sq.ft', 'August 2027', 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1000&fit=crop', '[]', 'K-RERA/PRJ/112/2023', '["Heated Indoor Swimming Pool", "Solar Powered Common Areas", "Children Play Arena", "Fitness Centre & Yoga Deck"]'),
         (?, 'Skyline Green Woods Estate', 'Exclusive Nature Villas', 'Upcoming', 'Kakkanad Infopark Corridor', 'Ernakulam', '₹1.45 Cr - ₹2.80 Cr', '3 & 4 BHK Independent Luxury Villas', '2400 - 3600 sq.ft', 'Booking Open (2028)', 'https://images.unsplash.com/photo-1613977257363-707ba9348227?w=1000&fit=crop', '[]', 'K-RERA/PRJ/144/2024', '["Private Landscaped Gardens", "Gated 24/7 Security", "Central Clubhouse", "Rainwater Harvesting", "Tennis Court"]'),
         (?, 'Skyline 24 Carat', 'Ultra Luxury Ready Residences', 'Completed', 'Panampilly Nagar', 'Ernakulam', '₹1.35 Cr - ₹2.10 Cr', '3 BHK Ready To Move Living', '1920 - 2450 sq.ft', 'Ready to Move (Occupancy Certified)', 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1000&fit=crop', '[]', 'K-RERA/PRJ/015/2020', '["Occupancy Certificate Issued", "Immediate Registry", "Full Generator Backup", "Double Height Grand Lobby"]')`,
        [skylineId, skylineId, skylineId, skylineId]
      );

      // 2. Asset Homes
      const [assetRes] = await pool.query(
        `INSERT INTO builders (name, slug, tagline, logo_url, banner_url, about, experience_years, total_projects, ongoing_projects, completed_projects, upcoming_projects, rera_id, office_address, district, phone, email, website)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          "Asset Homes",
          "asset-homes",
          "The Responsible Builder — 100+ Delightful Communities Delivered",
          "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=200&h=200&fit=crop",
          "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1600&h=600&fit=crop",
          "Asset Homes is an ISO 9001:2015 certified builder committed to sustainable development and client delight. Known for our 10-year free transit insurance and pioneering 25-point life care commitments, we build homes with love, intelligence, and environmental consciousness.",
          18, 112, 6, 102, 4,
          "K-RERA/PRJ/TRV/018/2022",
          "Asset Tree, G-129, Panampilly Nagar, Kochi, Kerala - 682036",
          "Ernakulam",
          "+91 484 6755555",
          "sales@assethomes.in",
          "https://www.assethomes.in"
        ]
      );
      const assetId = assetRes.insertId;

      await pool.query(
        `INSERT INTO builder_projects (builder_id, title, project_type, status, location, district, price_range, units_config, area_sqft_range, possession_date, cover_image, gallery_images, rera_reg_number, amenities)
         VALUES 
         (?, 'Asset Signature Tech Smart', 'Modern Tech Residences', 'Ongoing', 'Kazhakoottam Technopark', 'Thiruvananthapuram', '₹65 Lakhs - ₹1.10 Cr', '2 & 3 BHK Tech-Savvy Apartments', '1050 - 1650 sq.ft', 'June 2027', 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=1000&fit=crop', '[]', 'K-RERA/PRJ/TRV/076/2023', '["Walk-to-Work Proximity", "Coworking Lounge with Hi-Speed Fiber", "Rooftop Swimming Pool", "EV Charging Station"]'),
         (?, 'Asset Marina Bay Sky Suites', 'Sea-facing Sky Villas', 'Upcoming', 'Calicut Beachfront', 'Kozhikode', '₹1.60 Cr - ₹2.95 Cr', '3 & 4 BHK Panoramic Sea-facing Homes', '2200 - 3400 sq.ft', 'Pre-Launch Booking', 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=1000&fit=crop', '[]', 'K-RERA/PRJ/KKD/033/2024', '["180 Degree Arabian Sea Views", "Private Jacuzzi in Balconies", "State-of-the-Art Wellness Spa"]'),
         (?, 'Asset Zenith High-Rise', 'Premium Finished Living', 'Completed', 'Vyttila Mobility Hub', 'Ernakulam', '₹95 Lakhs - ₹1.50 Cr', '3 BHK Ready To Occupy', '1580 - 2100 sq.ft', 'Ready to Move', 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1000&fit=crop', '[]', 'K-RERA/PRJ/ERN/012/2019', '["Multi-level Car Parking", "Grand Banquet Hall", "24/7 Power Back-up"]')`,
        [assetId, assetId, assetId]
      );

      // 3. Sobha Developers
      const [sobhaRes] = await pool.query(
        `INSERT INTO builders (name, slug, tagline, logo_url, banner_url, about, experience_years, total_projects, ongoing_projects, completed_projects, upcoming_projects, rera_id, office_address, district, phone, email, website)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          "Sobha Developers",
          "sobha-developers",
          "Passion at Work — Unmatched German Craftsmanship & Architectural Purity",
          "https://images.unsplash.com/photo-1503387762-592deb58ef4e?w=200&h=200&fit=crop",
          "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1600&h=600&fit=crop",
          "Sobha is India's premier backward-integrated real estate developer with an unblemished record of quality and timely deliveries. With our own concrete, glazing, interior woodwork, and metal fabrication divisions, we deliver European finishing and structural durability that lasts generations.",
          28, 170, 10, 152, 8,
          "K-RERA/PRJ/TCR/005/2020",
          "Sobha City, Puzhakkal Padam, Thrissur, Kerala - 680553",
          "Thrissur",
          "+91 487 2388888",
          "sales@sobha.com",
          "https://www.sobha.com"
        ]
      );
      const sobhaId = sobhaRes.insertId;

      await pool.query(
        `INSERT INTO builder_projects (builder_id, title, project_type, status, location, district, price_range, units_config, area_sqft_range, possession_date, cover_image, gallery_images, rera_reg_number, amenities)
         VALUES 
         (?, 'Sobha Silverstar Residency', 'Integrated Luxury Living', 'Ongoing', 'Puzhakkal Sobha City', 'Thrissur', '₹85 Lakhs - ₹1.95 Cr', '2, 3 & 4 BHK German Standard Residences', '1350 - 2800 sq.ft', 'October 2026', 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1000&fit=crop', '[]', 'K-RERA/PRJ/TCR/041/2022', '["55-Acre Gated Integrated Township", "Private 6.5 Acre Artificial Lake", "Olympic Size Swimming Pool", "Commercial Mall On-premises"]'),
         (?, 'Sobha City Topaz', 'Township Luxury Apartments', 'Completed', 'Puzhakkal', 'Thrissur', '₹1.10 Cr - ₹2.25 Cr', '3 & 4 BHK Ready Luxury Homes', '1800 - 3100 sq.ft', 'Ready to Move', 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1000&fit=crop', '[]', 'K-RERA/PRJ/TCR/008/2019', '["Clubhouse with Squash & Badminton", "Central Landscaped Promenades", "24/7 Security & CCTV Surveillance"]'),
         (?, 'Sobha Riverfront Meadows', 'Exclusive River-edge Gated Villas', 'Upcoming', 'Aluva Riverbanks', 'Ernakulam', '₹2.20 Cr - ₹4.50 Cr', '4 & 5 BHK Bespoke Riverfront Mansions', '3200 - 5200 sq.ft', 'Launching Early 2027', 'https://images.unsplash.com/photo-1613977257363-707ba9348227?w=1000&fit=crop', '[]', 'K-RERA/PRJ/ERN/098/2024', '["Direct Periyar River Access & Private Boating Jetty", "Private Plunge Pools", "Solar-powered Eco-residences"]')`,
        [sobhaId, sobhaId, sobhaId]
      );

      // Seed initial partner inquiries so admin has immediate data to test
      await pool.query(
        `INSERT INTO builder_inquiries (company_name, contact_person, phone, email, office_address, city_district, active_projects, package_preference, experience_years, message, status)
         VALUES 
         ('Prestige Group Kerala', 'Rajeev Menon', '+91 98470 11223', 'rajeev@prestigegroup.in', 'Level 4, Prestige TMS Square, NH 47 Bypass, Edappally', 'Ernakulam', '6-10 Projects', 'Builder Elite Showcase', 22, 'We are launching 3 new residential towers along Marine Drive and Kakkanad. Interested in developer showcase and NRI buyer push campaigns.', 'Pending'),
         ('Muthoot Homez Private Limited', 'Anjali Varma', '+91 94471 88990', 'anjali@muthoothomez.com', 'Muthoot Chambers, Kurians Tower, Banerji Road', 'Ernakulam', '3-5 Projects', 'Builder Launchpad', 14, 'Looking to list our upcoming premium villa gated community in Aluva with 3D walk-through embeds.', 'Contacted'),
         ('Confident Group Kerala', 'Gireesh Kumar', '+91 97455 33445', 'gireesh@confident-group.com', 'Confident House, S.A. Road, Kadavanthra', 'Ernakulam', '10+ Projects', 'Builder Enterprise Conglomerate', 19, 'We wish to partner for exclusive homepage banners and microsite listings for our upcoming Kochi and Trivandrum high-rises.', 'Approved')`
      );
      console.log("Seeded verified builders, project catalogs, and partner inquiries successfully.");
    }

    // Synchronize pricing & feature plans catalog
    await seedPlans();

    // Ensure starter plans are activated for ALL users based on their role:
    // Buyer -> Starter Pack, Owner -> Owner Starter, Broker -> Broker Starter, Agency -> Agency Starter
    try {
      await pool.query("UPDATE users SET role = 'Buyer' WHERE role = 'user' OR role IS NULL OR role = ''");

      const roleConfigs = [
        { role: "Buyer", match: "(role = 'Buyer' OR role = 'user' OR role IS NULL OR role = '')" },
        { role: "Owner", match: "LOWER(role) = 'owner'" },
        { role: "Broker", match: "LOWER(role) = 'broker'" },
        { role: "Agency", match: "LOWER(role) = 'agency'" },
      ];

      for (const item of roleConfigs) {
        const starter = await getStarterPackForRole(item.role);
        await pool.query(
          `UPDATE users 
           SET subscription_status = 'active',
               enquiry_credits_left = GREATEST(COALESCE(enquiry_credits_left, 0), ?),
               listing_slots_left = GREATEST(COALESCE(listing_slots_left, 0), ?)
           WHERE ${item.match}`,
          [starter.enquiryTokens, starter.listingSlots]
        );
      }
      console.log("Synchronized and activated role starter plans for all users successfully.");
    } catch (starterErr) {
      console.warn("Could not synchronize starter pack defaults to users:", starterErr.message);
    }
  } catch (err) {
    console.error("Database migration check failed:", err);
  }
}
checkDbMigration();

// Auto-generate system-documentation.json in the project root on server startup
function generateSystemDocumentationFile() {
  try {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    const rootPath = path.resolve(__dirname, "..", "..");
    const docPath = path.join(rootPath, "system-documentation.json");

    const docContent = {
      appName: "Kerala Realty",
      techStack: {
        frontend: "React, Tailwind CSS, Lucide Icons",
        backend: "Node.js, Express",
        database: "MySQL"
      },
      overview: {
        targetAudience: "Kerala-based property buyers, owners, brokers, and agencies",
        uiDesign: "Senior-friendly, optimized for single-screen views, compact layout design"
      },
      userRolesAndWorkflows: {
        defaultRole: "user (buyer)",
        freeInquiryLimit: 20,
        roleTransition: "Permanent role lock (Owner, Broker, or Agency) upon first property creation step based on uploader contact info",
        adminRoleApproval: "Role switches and upgrades require explicit administrator approval via the admin console"
      },
      postingLimitsAndSubscriptions: {
        limits: {
          Owner: "2 free listings initially, then up to 5 properties/month under paid plans",
          Broker: "15 to 20 property postings per month limit",
          Agency: "15 to 20 property postings per month limit"
        },
        subscriptionPlans: {
          durations: ["1 Month", "6 Months", "1 Year"],
          dynamicManagement: "Admin manages package features, pricing tiers, and discounts dynamically"
        }
      },
      viewTrackingSystem: {
        incrementLogic: "Real-time, synchronous increment (+1) per property detail page load",
        cooldownFilter: {
          authenticatedUser: "24-hour uniqueness cooldown scoped to visitor_id (prevents duplicate counting)",
          anonymousVisitor: "24-hour uniqueness cooldown scoped to IP Address + User Agent combination",
          ownerExclusion: "Owner visits to their own property pages are excluded from view stats"
        },
        uiDisplay: "Eye icon (Lucide-react Eye) with view count rendered next to property cards and detail headers"
      },
      adminControls: {
        pricingSettings: "Toggled via general settings panel (e.g., featured listings price)",
        freeTierTrialConfig: "Default trial days configured per user role (e.g., 5-30 days)",
        fallbackContact: "Option to fallback to admin contact number for listings uploaded under unpaid/inactive subscriptions"
      }
    };

    fs.writeFileSync(docPath, JSON.stringify(docContent, null, 2), "utf8");
    console.log("System documentation JSON generated successfully at project root.");
  } catch (err) {
    console.error("Failed to generate system documentation JSON:", err);
  }
}
generateSystemDocumentationFile();

// Auto-generate kerala-realty-system-blueprint.json in the project root on server startup
function generateSystemBlueprintFile() {
  try {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    const rootPath = path.resolve(__dirname, "..", "..");
    const docPath = path.join(rootPath, "kerala-realty-system-blueprint.json");

    const docContent = {
      blueprintName: "Kerala Realty System Blueprint",
      version: "1.0.0",
      projectMetadata: {
        appName: "Kerala Realty",
        architecture: "Client-Server (Single Page Application)",
        techStack: {
          frontend: "React, React Router DOM, Tailwind CSS, Lucide Icons, Fetch API",
          backend: "Node.js, Express, Nodemon, JWT, Multer",
          database: "MySQL",
          paymentGateway: "Razorpay"
        }
      },
      databaseSchema: {
        users: {
          description: "Stores user accounts and their current active subscription status and role.",
          fields: {
            id: "INT AUTO_INCREMENT PRIMARY KEY",
            name: "VARCHAR(255) NOT NULL",
            email: "VARCHAR(255) UNIQUE NULL",
            phone: "VARCHAR(50) UNIQUE NULL",
            whatsapp_number: "VARCHAR(50) NULL",
            password: "VARCHAR(255) NOT NULL",
            role: "ENUM('owner','broker','agency','user','Admin') DEFAULT 'user'",
            trial_ends_at: "DATETIME NULL",
            subscription_status: "VARCHAR(50) NULL",
            subscription_expires_at: "DATETIME NULL",
            subscription_duration_months: "INT NULL",
            razorpay_subscription_id: "VARCHAR(255) NULL",
            is_free_subscription_granted: "TINYINT(1) DEFAULT 0",
            is_disabled: "TINYINT(1) DEFAULT 0",
            last_login: "TIMESTAMP NULL",
            created_at: "TIMESTAMP DEFAULT CURRENT_TIMESTAMP"
          }
        },
        properties: {
          description: "Stores property listings submitted by owners, brokers, and agencies.",
          fields: {
            id: "INT AUTO_INCREMENT PRIMARY KEY",
            owner_id: "INT NOT NULL (FK users.id)",
            title: "VARCHAR(255) NOT NULL",
            property_type: "VARCHAR(100) NOT NULL",
            purpose: "VARCHAR(50) NOT NULL",
            price: "DECIMAL(15,2) NOT NULL",
            area_sqft: "INT NOT NULL",
            address: "TEXT NOT NULL",
            district: "VARCHAR(100) NOT NULL",
            bedrooms: "INT DEFAULT 0",
            bathrooms: "INT DEFAULT 0",
            furnishing: "VARCHAR(100) NULL",
            facing: "VARCHAR(100) NULL",
            property_age: "VARCHAR(100) NULL",
            description: "TEXT NULL",
            listing_role: "VARCHAR(50) NOT NULL",
            status: "ENUM('Draft','Pending','Active','Inactive','Rejected') DEFAULT 'Pending'",
            views: "INT DEFAULT 0",
            youtube_url: "VARCHAR(255) NULL",
            contact_number: "VARCHAR(50) NULL",
            whatsapp_number: "VARCHAR(50) NULL",
            use_admin_contact: "TINYINT(1) DEFAULT 0",
            is_featured: "TINYINT(1) DEFAULT 0",
            is_price_negotiable: "TINYINT(1) DEFAULT 0",
            is_broker_personal_property: "TINYINT(1) DEFAULT 0",
            created_at: "TIMESTAMP DEFAULT CURRENT_TIMESTAMP"
          }
        },
        subscription_plans: {
          description: "Stores the dynamic plans catalog offered to each role.",
          fields: {
            role: "VARCHAR(50) NOT NULL",
            duration_months: "INT NOT NULL",
            price: "DECIMAL(10,2) NOT NULL",
            discount: "DECIMAL(10,2) DEFAULT 0.00",
            description: "VARCHAR(255) NULL",
            features: "TEXT NULL",
            "PRIMARY KEY": "(role, duration_months)"
          }
        },
        property_views: {
          description: "Tracks uniqueness of page views per property.",
          fields: {
            id: "INT AUTO_INCREMENT PRIMARY KEY",
            property_id: "INT NOT NULL (FK properties.id)",
            visitor_id: "INT NULL (FK users.id)",
            ip_address: "VARCHAR(100) NULL",
            user_agent: "VARCHAR(500) NULL",
            viewed_at: "TIMESTAMP DEFAULT CURRENT_TIMESTAMP"
          }
        },
        contact_clicks: {
          description: "Tracks unique seller contact unveils by buyers.",
          fields: {
            id: "INT AUTO_INCREMENT PRIMARY KEY",
            user_id: "INT NOT NULL (FK users.id)",
            property_id: "INT NOT NULL (FK properties.id)",
            created_at: "TIMESTAMP DEFAULT CURRENT_TIMESTAMP",
            "UNIQUE KEY": "(user_id, property_id)"
          }
        }
      },
      frontendUserPages: {
        home: {
          features: [
            "Welcome banner with customizable URL from settings",
            "Filter pills for All, Land, House, Villa, Apartment categories",
            "Search bar with text query matching location & title",
            "Grid of featured and regular listings as Property Cards",
            "Bottom Navigation for Home, Search, Add Property, Enquiries, Profile"
          ]
        },
        search: {
          features: [
            "Dynamic query-based lookup including seller name, email, contact numbers, address, and location",
            "Filters for Property Type, Purpose (For Sale / For Rent), and District",
            "Sleek cards listing price, title, location, views (with Eye icon), and posted date"
          ]
        },
        propertyDetails: {
          features: [
            "Dynamic banner image/video slider carousel",
            "Dynamic Role Badge fetched synchronously from users.role",
            "Views counter rendered next to small Eye icon",
            "Primary action CTAs: Call and WhatsApp buttons",
            "Automatic contact number fallback to Admin contact if owner has no active plan"
          ]
        },
        addPropertyWizard: {
          steps: [
            "Step 1: Category (Commercial, Residential, Land), Purpose (Sale, Rent, Lease), Location details",
            "Step 2: Media Uploader (Compact image thumbnails grid, horizontal video button)",
            "Step 3: Details & Contact (Furnishing, Age dropdowns, WhatsApp, owner role choice: Owner, Broker, Agency which locks their profile role, personal broker checkbox)",
            "Step 4: Review (Price, specifications summary with validation to confirm and publish)"
          ]
        },
        subscriptionCheckout: {
          features: [
            "Role-specific pricing plans cards (1 Month, 6 Months, 1 Year durations)",
            "Razorpay checkout integration on click of Buy Now button"
          ]
        }
      },
      adminPanelPages: {
        pricingSettings: {
          layout: "2-column grid displaying pricing, discounts, duration, and feature lists for Owner, Broker, and Agency tiers",
          controls: "Allows adding, deleting, and modifying plans dynamically in the database"
        },
        trialAndRoleUpgrades: {
          controls: "Admin approves pending role upgrade requests and extends or expires trial days dynamically"
        },
        userAndPropertyManagement: {
          controls: [
            "Ability to block, activate, or verify user profiles",
            "View and moderate all property listings",
            "Define fallback contact number settings"
          ]
        }
      },
      businessLogicAndWorkflows: {
        onboarding: "New users sign up with a default role of 'user' (buyer) and are never prompted to pay until they perform seller actions.",
        freeInquiryThreshold: "Buyers can unlock details for up to 20 unique properties. Once exceeded, a checkout page unlocks to purchase a Buyer subscription.",
        roleTransitionLock: "When a buyer uploads their first property, they must pick a seller role (Owner, Broker, or Agency). This role is permanently locked into their user profile.",
        postingLimits: {
          Owner: "2 free listings initially, then up to 5 listings/month under a paid subscription.",
          BrokerAndAgency: "Up to 15-20 listings/month limit depending on plan settings."
        },
        viewTracking: "Visits are tracked synchronously. Cooldown prevents counting duplicates from the same visitor ID or IP + User Agent within 24 hours. Owner visits are skipped."
      }
    };

    fs.writeFileSync(docPath, JSON.stringify(docContent, null, 2), "utf8");
    console.log("Master system blueprint JSON generated successfully at project root.");
  } catch (err) {
    console.error("Failed to generate master system blueprint JSON:", err);
  }
}
generateSystemBlueprintFile();

dotenv.config({ override: true });

// Auto-configure persistent UPLOADS_DIR on Hostinger server
if (process.cwd().includes("api.airaproperties.in")) {
  const envPath = path.resolve(".env");
  let envContent = "";
  if (fs.existsSync(envPath)) {
    envContent = fs.readFileSync(envPath, "utf8");
  }
  if (!envContent.includes("UPLOADS_DIR")) {
    console.log("Auto-injecting persistent UPLOADS_DIR into .env");
    envContent += "\nUPLOADS_DIR=/home/u859202671/domains/api.airaproperties.in/uploads\n";
    fs.writeFileSync(envPath, envContent, "utf8");
    // Reload environment variables
    dotenv.config({ override: true });
  }
}

const app = express();
const defaultOrigins = ["http://localhost:5173", "http://localhost:5174", "http://localhost:5175", "https://airaproperties.in", "https://api.airaproperties.in"];
const envOrigins = (process.env.CLIENT_ORIGIN || "").split(",").filter(Boolean);
const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin) || origin.includes("localhost") || origin.endsWith(".airaproperties.in") || origin === "https://airaproperties.in") {
      callback(null, true);
    } else {
      callback(null, true);
    }
  },
  credentials: true
}));
app.use(express.json({
  limit: "50mb"
}));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

const uploadsDir = process.env.UPLOADS_DIR 
  ? path.resolve(process.env.UPLOADS_DIR) 
  : (fs.existsSync(hostingerUploadsDir) ? hostingerUploadsDir : path.resolve("src/uploads"));

// Ensure persistent upload directory exists
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Auto-migrate files from all candidate folders to persistent uploads folder
const candidateDirs = [
  path.join(__dirname, "uploads"),
  path.join(process.cwd(), "server", "src", "uploads"),
  path.join(process.cwd(), "server", "uploads"),
  path.resolve("server/src/uploads"),
  path.resolve("server/uploads"),
  path.resolve("src/uploads"),
  path.resolve("uploads"),
  path.join(process.cwd(), "src", "uploads"),
  path.join(process.cwd(), "uploads"),
  path.join(process.cwd(), "..", "server", "src", "uploads"),
  path.join(process.cwd(), "..", "server", "uploads"),
  path.join(process.cwd(), "..", "src", "uploads"),
  path.join(process.cwd(), "..", "uploads"),
];

const versionsDir = path.resolve(process.cwd(), "..", "..");
if (fs.existsSync(versionsDir) && versionsDir.includes("versions")) {
  try {
    const versionFolders = fs.readdirSync(versionsDir);
    for (const v of versionFolders) {
      candidateDirs.push(path.join(versionsDir, v, "nodejs", "server", "src", "uploads"));
      candidateDirs.push(path.join(versionsDir, v, "nodejs", "server", "uploads"));
      candidateDirs.push(path.join(versionsDir, v, "nodejs", "src", "uploads"));
      candidateDirs.push(path.join(versionsDir, v, "nodejs", "uploads"));
      candidateDirs.push(path.join(versionsDir, v, "server", "src", "uploads"));
    }
  } catch (e) {
    console.error("Error reading versionsDir:", e);
  }
}

for (const cand of candidateDirs) {
  if (fs.existsSync(cand) && path.resolve(cand) !== path.resolve(uploadsDir)) {
    try {
      const files = fs.readdirSync(cand);
      files.forEach(file => {
        const srcFile = path.join(cand, file);
        const destFile = path.join(uploadsDir, file);
        try {
          if (fs.statSync(srcFile).isFile() && !fs.existsSync(destFile)) {
            fs.copyFileSync(srcFile, destFile);
            console.log(`Migrated upload asset from ${cand}: ${file}`);
          }
        } catch (copyErr) {}
      });
    } catch (err) {
      console.error(`Failed to migrate upload assets from ${cand}:`, err);
    }
  }
}

app.use("/uploads", express.static(uploadsDir));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/uploads", express.static(path.join(process.cwd(), "server", "src", "uploads")));
app.use("/uploads", express.static(path.resolve("server/src/uploads")));
app.use("/uploads", express.static(path.resolve("src/uploads")));
app.use("/uploads", express.static(path.resolve("uploads")));
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

app.get("/api/sync-uploads", (req, res) => {
  let newlySynced = 0;
  for (const cand of candidateDirs) {
    if (fs.existsSync(cand) && path.resolve(cand) !== path.resolve(uploadsDir)) {
      try {
        const files = fs.readdirSync(cand);
        files.forEach(file => {
          const srcFile = path.join(cand, file);
          const destFile = path.join(uploadsDir, file);
          if (fs.statSync(srcFile).isFile() && !fs.existsSync(destFile)) {
            fs.copyFileSync(srcFile, destFile);
            newlySynced++;
          }
        });
      } catch (err) {}
    }
  }
  const total = fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir).length : 0;
  res.json({ success: true, newlySynced, totalUploads: total });
});

// Dynamic fallback route for /uploads/:filename to catch and auto-sync any missed files
app.get("/uploads/:filename", async (req, res, next) => {
  const filename = path.basename(req.params.filename);
  const width = req.query.w ? parseInt(req.query.w, 10) : (req.query.thumb ? 600 : 0);
  const quality = req.query.q ? Math.min(100, Math.max(10, parseInt(req.query.q, 10))) : 82;
  const isImage = /\.(webp|jpg|jpeg|png)$/i.test(filename);

  // If thumbnail requested, check cached thumbnail first
  if (width > 0 && isImage) {
    const thumbsDir = path.join(uploadsDir, "thumbs");
    const thumbFilename = `${width}_${filename}`;
    const cachedThumbPath = path.join(thumbsDir, thumbFilename);
    if (fs.existsSync(cachedThumbPath)) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      return res.sendFile(cachedThumbPath);
    }
  }
  const searchPaths = [
    path.join(uploadsDir, filename),
    path.join(__dirname, "uploads", filename),
    path.join(process.cwd(), "server", "src", "uploads", filename),
    path.join(process.cwd(), "server", "uploads", filename),
    path.join(path.resolve("server/src/uploads"), filename),
    path.join(path.resolve("server/uploads"), filename),
    path.join(path.resolve("src/uploads"), filename),
    path.join(path.resolve("uploads"), filename),
    path.join(process.cwd(), "src", "uploads", filename),
    path.join(process.cwd(), "uploads", filename),
    path.join(hostingerUploadsDir, filename),
  ];

  if (fs.existsSync(versionsDir) && versionsDir.includes("versions")) {
    try {
      const versionFolders = fs.readdirSync(versionsDir);
      for (const v of versionFolders) {
        searchPaths.push(path.join(versionsDir, v, "nodejs", "server", "src", "uploads", filename));
        searchPaths.push(path.join(versionsDir, v, "nodejs", "server", "uploads", filename));
        searchPaths.push(path.join(versionsDir, v, "nodejs", "src", "uploads", filename));
        searchPaths.push(path.join(versionsDir, v, "nodejs", "uploads", filename));
        searchPaths.push(path.join(versionsDir, v, "server", "src", "uploads", filename));
      }
    } catch (e) {}
  }

  for (const p of searchPaths) {
    if (fs.existsSync(p)) {
      try {
        const dest = path.join(uploadsDir, filename);
        if (path.resolve(p) !== path.resolve(dest) && !fs.existsSync(dest)) {
          fs.copyFileSync(p, dest);
          console.log(`Auto-synced /uploads/${filename} from ${p} to ${dest}`);
        }
      } catch (copyErr) {
        console.error("Auto-sync error:", copyErr);
      }
      // Generate and cache thumbnail if requested
      if (width > 0 && isImage && sharp) {
        try {
          const thumbsDir = path.join(uploadsDir, "thumbs");
          if (!fs.existsSync(thumbsDir)) fs.mkdirSync(thumbsDir, { recursive: true });
          const thumbFilename = `${width}_${filename}`;
          const cachedThumbPath = path.join(thumbsDir, thumbFilename);

          await sharp(p)
            .resize({ width: Math.min(1200, width), withoutEnlargement: true })
            .webp({ quality })
            .toFile(cachedThumbPath);

          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          res.setHeader("Content-Type", "image/webp");
          return res.sendFile(cachedThumbPath);
        } catch (sharpErr) {
          console.warn("Failed generating sharp thumbnail:", sharpErr);
        }
      }

      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      return res.sendFile(p);
    }
  }

  // Fallback: If not found on local disk and running in local dev, fetch from live production server
  if (!filename.endsWith(".apk") && !process.cwd().includes("api.airaproperties.in")) {
    import("https").then(({ default: https }) => {
      const remoteUrl = `https://api.airaproperties.in/uploads/${filename}`;
      https.get(remoteUrl, (remoteRes) => {
        if (remoteRes.statusCode === 200) {
          const dest = path.join(uploadsDir, filename);
          const fileStream = fs.createWriteStream(dest);
          remoteRes.pipe(fileStream);
          fileStream.on("finish", () => {
            fileStream.close();
            console.log(`Auto-downloaded /uploads/${filename} from live server`);
          });
          // Pipe to response immediately
          if (remoteRes.headers["content-type"]) {
            res.setHeader("Content-Type", remoteRes.headers["content-type"]);
          }
          return remoteRes.pipe(res);
        } else {
          return next();
        }
      }).on("error", () => next());
    }).catch(() => next());
    return;
  }

  next();
});

app.use("/apk", express.static(uploadsDir));

app.get(["/apk", "/apk/"], (_req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Download Aira Properties Android APK</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; background: #FAF8F3; color: #22302E; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; text-align: center; }
          .card { background: #fff; padding: 32px; border-radius: 16px; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.1); max-width: 400px; width: 100%; box-sizing: border-box; }
          h1 { color: #0F3D3E; margin-bottom: 8px; font-size: 24px; }
          p { color: #6B7A78; font-size: 14px; margin-bottom: 24px; }
          .btn { display: block; width: 100%; padding: 14px 20px; margin: 10px 0; background: #1B5E4F; color: #fff; text-decoration: none; border-radius: 12px; font-weight: 600; box-sizing: border-box; transition: background 0.2s; }
          .btn:hover { background: #0F3D3E; }
          .btn-admin { background: #0F3D3E; }
        </style>
      </head>
      <body>
        <div class="card">
          <h1>Aira Properties Mobile Apps</h1>
          <p>Download the official Android APK files below:</p>
          <a href="/apk/airaproperties.apk" class="btn" download>📱 Download Aira Properties App</a>
          <a href="/apk/aira-admin.apk" class="btn btn-admin" download>🛠️ Download Aira Admin App</a>
        </div>
      </body>
    </html>
  `);
});

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatIndianPrice(price) {
  const num = Number(price);
  if (!Number.isFinite(num) || num <= 0) return "";
  if (num >= 10000000) {
    const cr = (num / 10000000).toFixed(2).replace(/\.?0+$/, "");
    return `₹${cr} Cr`;
  }
  if (num >= 100000) {
    const lac = (num / 100000).toFixed(2).replace(/\.?0+$/, "");
    return `₹${lac} L`;
  }
  return `₹${Math.round(num).toLocaleString("en-IN")}`;
}

function buildCleanPropertyLocation(property) {
  const rawAddress = String(property.address || "").trim();
  const isMaskedAddress = /exact location hidden|log in to view|login to view|hidden/i.test(rawAddress);
  const cleanAddress = isMaskedAddress ? "" : rawAddress;
  const district = String(property.district || "").trim();
  const state = String(property.state || "").trim();

  const parts = [];
  for (const part of [cleanAddress, district, state]) {
    if (!part) continue;
    const lower = part.toLowerCase();
    if (!parts.some((existing) => existing.toLowerCase() === lower || existing.toLowerCase().includes(lower))) {
      parts.push(part);
    }
  }
  return parts.length > 0 ? parts.join(", ") : "Kerala";
}

function getRequestOrigin(req) {
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  const proto = forwardedProto || req.protocol || "http";
  const host = req.headers["x-forwarded-host"] || req.get("host") || `localhost:${process.env.PORT || 4000}`;
  return `${proto}://${host}`;
}

async function fetchPropertyForShare(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) return null;

  try {
    const [[property]] = await pool.query(
      `SELECT p.*, u.name as uploader_name, u.phone as uploader_phone
       FROM properties p
       LEFT JOIN users u ON p.owner_id = u.id
       WHERE p.id = ?`,
      [numericId]
    );

    if (!property) return null;

    // Always pick the first attached IMAGE (never a video)
    const [mediaRows] = await pool.query(
      "SELECT url FROM property_media WHERE property_id = ? AND media_type = 'image' ORDER BY sort_order ASC, id ASC LIMIT 1",
      [numericId]
    );

    return {
      ...property,
      firstImageUrl: mediaRows.length > 0 ? mediaRows[0].url : null,
    };
  } catch (dbErr) {
    // Local dev fallback when local MySQL isn't running: read live public property metadata
    if (!process.cwd().includes("api.airaproperties.in")) {
      try {
        const resp = await fetch(`https://api.airaproperties.in/api/properties/${numericId}`);
        if (resp.ok) {
          const data = await resp.json();
          if (data && !data.error) {
            return {
              id: data.id || numericId,
              title: data.title,
              property_type: data.propertyType || data.property_type,
              purpose: data.purpose,
              price: data.price,
              address: data.address,
              district: data.district,
              state: data.state,
              area_sqft: data.areaSqft || data.area_sqft,
              area_unit: data.areaUnit || data.area_unit,
              bedrooms: data.bedrooms,
              bathrooms: data.bathrooms,
              contact_number: data.contactNumber || data.contact_number,
              whatsapp_number: data.whatsappNumber || data.whatsapp_number,
              uploader_phone: data.ownerPhone || data.uploader_phone,
              firstImageUrl: Array.isArray(data.images) && data.images.length > 0 ? data.images[0] : null,
            };
          }
        }
      } catch (_fallbackErr) {
        // Ignore fallback failure
      }
    }
    throw dbErr;
  }
}

function findLocalUploadPath(filename) {
  const safeName = path.basename(filename);
  const searchPaths = [
    path.join(uploadsDir, safeName),
    path.join(__dirname, "uploads", safeName),
    path.join(process.cwd(), "server", "src", "uploads", safeName),
    path.join(process.cwd(), "server", "uploads", safeName),
    path.join(path.resolve("server/src/uploads"), safeName),
    path.join(path.resolve("server/uploads"), safeName),
    path.join(path.resolve("src/uploads"), safeName),
    path.join(path.resolve("uploads"), safeName),
    path.join(process.cwd(), "src", "uploads", safeName),
    path.join(process.cwd(), "uploads", safeName),
    path.join(hostingerUploadsDir, safeName),
  ];
  for (const p of searchPaths) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function resolveImageBufferForOg(rawUrl) {
  if (rawUrl) {
    if (/^https?:\/\//i.test(rawUrl)) {
      try {
        const parsed = new URL(rawUrl);
        if (parsed.pathname.startsWith("/uploads/")) {
          const localMatch = findLocalUploadPath(path.basename(parsed.pathname));
          if (localMatch) return fs.readFileSync(localMatch);
        }
      } catch {}
      try {
        const resp = await fetch(rawUrl);
        if (resp.ok) {
          return Buffer.from(await resp.arrayBuffer());
        }
      } catch {}
    } else {
      const localMatch = findLocalUploadPath(path.basename(rawUrl));
      if (localMatch) return fs.readFileSync(localMatch);
      // Fallback to live uploads server in local dev
      if (!process.cwd().includes("api.airaproperties.in")) {
        try {
          const remoteUrl = `https://api.airaproperties.in${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`;
          const resp = await fetch(remoteUrl);
          if (resp.ok) {
            return Buffer.from(await resp.arrayBuffer());
          }
        } catch {}
      }
    }
  }

  // Fallback banner/logo from local public or dist folder
  const fallbackPaths = [
    path.join(process.cwd(), "public", "kerala_house_banner.jpg"),
    path.join(process.cwd(), "dist", "kerala_house_banner.jpg"),
    path.join(process.cwd(), "public", "brand_logo-web.png"),
    path.join(process.cwd(), "dist", "brand_logo-web.png"),
  ];
  for (const fp of fallbackPaths) {
    if (fs.existsSync(fp)) return fs.readFileSync(fp);
  }
  return null;
}

function buildPropertyShareMeta(property, origin, pageUrl) {
  const id = property.id;
  const pType = String(property.property_type || property.propertyType || "Property").trim();
  const pPurpose = String(property.purpose || "For Sale").trim();
  const pLocation = buildCleanPropertyLocation(property);
  const shortLocation = String(property.district || property.state || pLocation || "Kerala").trim();
  const pPrice = formatIndianPrice(property.price);

  // Title highlights Property Type, Location, and Price right up front
  const ogTitle = `${pType} in ${shortLocation}${pPrice ? ` • ${pPrice}` : ""} | Aira Properties`;

  // Description highlights Property Type, Location, Price, Purpose, and listing title
  const descParts = [
    `${pType} (${pPurpose})`,
    `Location: ${pLocation}`,
  ];
  if (pPrice) descParts.push(`Price: ${pPrice}`);
  if (property.title) {
    const cleanTitle = String(property.title).trim();
    if (cleanTitle && cleanTitle.toLowerCase() !== `${pType} in ${shortLocation}`.toLowerCase()) {
      descParts.push(cleanTitle);
    }
  }
  const ogDesc = `${descParts.join(" • ")} | Aira Properties`;

  const imageVersion = property.firstImageUrl
    ? encodeURIComponent(path.parse(String(property.firstImageUrl)).name.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 24))
    : "default";

  // Serve WhatsApp/social-compatible 1200x630 JPEG of the first attached property image
  const imageOrigin = origin.includes("localhost") || origin.includes("127.0.0.1") || origin.includes("api.airaproperties.in")
    ? origin
    : "https://api.airaproperties.in";
  const ogImageUrl = `${imageOrigin}/api/share/property/${id}/image.jpg?v=${imageVersion}`;

  return {
    pType,
    pPurpose,
    pLocation,
    shortLocation,
    pPrice,
    ogTitle,
    ogDesc,
    ogImageUrl,
    pageUrl,
  };
}

function stripStaticSeoMeta(html) {
  return html
    .replace(/<title[^>]*>[\s\S]*?<\/title>/gi, "")
    .replace(/<meta\s+[^>]*name=["']description["'][^>]*\/?>/gi, "")
    .replace(/<meta\s+[^>]*property=["']og:[^"']*["'][^>]*\/?>/gi, "")
    .replace(/<meta\s+[^>]*name=["']twitter:[^"']*["'][^>]*\/?>/gi, "")
    .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*\/?>/gi, "");
}

function buildPropertyMetaTagsHtml(meta) {
  const safeTitle = escapeHtml(meta.ogTitle);
  const safeDesc = escapeHtml(meta.ogDesc);
  const safeImage = escapeHtml(meta.ogImageUrl);
  const safeUrl = escapeHtml(meta.pageUrl);
  const isHttps = meta.ogImageUrl.startsWith("https://");

  return `
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDesc}" />
    <link rel="canonical" href="${safeUrl}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Aira Properties" />
    <meta property="og:url" content="${safeUrl}" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:image" content="${safeImage}" />
    ${isHttps ? `<meta property="og:image:secure_url" content="${safeImage}" />` : ""}
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${safeTitle}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${safeUrl}" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImage}" />
  `;
}

// GET /api/share/property/:id/image.jpg - WhatsApp/Facebook/Twitter-ready 1200x630 JPEG of the first attached photo
app.get(["/api/share/property/:id/image.jpg", "/api/share/property/:id/image"], async (req, res) => {
  try {
    const { id } = req.params;
    const property = await fetchPropertyForShare(id);
    const rawUrl = property?.firstImageUrl || null;

    const ogCacheDir = path.join(uploadsDir, "og");
    const safeKey = rawUrl
      ? path.basename(String(rawUrl)).replace(/[^a-zA-Z0-9._-]/g, "_")
      : "fallback";
    const cacheFilePath = path.join(ogCacheDir, `prop_${id}_${safeKey}.jpg`);

    if (fs.existsSync(cacheFilePath) && fs.statSync(cacheFilePath).size > 0) {
      res.setHeader("Content-Type", "image/jpeg");
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.setHeader("Access-Control-Allow-Origin", "*");
      return res.sendFile(cacheFilePath);
    }

    const imgBuffer = await resolveImageBufferForOg(rawUrl);
    if (!imgBuffer) {
      return res.status(404).send("Image not found");
    }

    const jpegBuffer = await sharp(imgBuffer)
      .rotate()
      .resize(1200, 630, { fit: "cover", position: "centre" })
      .jpeg({ quality: 82, progressive: true })
      .toBuffer();

    try {
      if (!fs.existsSync(ogCacheDir)) fs.mkdirSync(ogCacheDir, { recursive: true });
      fs.writeFileSync(cacheFilePath, jpegBuffer);
    } catch (_cacheErr) {
      // Non-fatal if cache write fails
    }

    res.setHeader("Content-Type", "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.setHeader("Access-Control-Allow-Origin", "*");
    return res.send(jpegBuffer);
  } catch (err) {
    console.error("OG IMAGE ERROR:", err);
    return res.status(500).send("Failed to generate share image");
  }
});

// GET /api/share/property/:id - Dynamic SSR OpenGraph card for Facebook, WhatsApp, Twitter, etc.
app.get("/api/share/property/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const property = await fetchPropertyForShare(id);

    if (!property) {
      return res.redirect("https://airaproperties.in");
    }

    const reqOrigin = getRequestOrigin(req);
    const isLocalHost = reqOrigin.includes("localhost") || reqOrigin.includes("127.0.0.1");
    const targetUrl = isLocalHost
      ? `${reqOrigin}/property/${id}`
      : `https://airaproperties.in/property/${id}`;
    const meta = buildPropertyShareMeta(property, reqOrigin, targetUrl);

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  ${buildPropertyMetaTagsHtml(meta)}

  <!-- Instant Browser Redirect to Property Page -->
  <meta http-equiv="refresh" content="0;url=${escapeHtml(targetUrl)}" />
  <script>
    window.location.replace(${JSON.stringify(targetUrl)});
  </script>
</head>
<body style="font-family: system-ui, -apple-system, sans-serif; background: #FAF8F3; padding: 40px; text-align: center; color: #0F3D3E;">
  <div style="max-width: 450px; margin: 0 auto; background: white; padding: 24px; border-radius: 16px; box-shadow: 0 4px 20px rgba(0,0,0,0.08);">
    <img src="${escapeHtml(meta.ogImageUrl)}" style="width: 100%; height: 220px; object-fit: cover; border-radius: 12px; margin-bottom: 16px;" alt="${escapeHtml(meta.ogTitle)}" />
    <h2 style="margin: 0 0 8px 0; font-size: 18px;">${escapeHtml(meta.ogTitle)}</h2>
    <p style="margin: 0 0 16px 0; font-size: 14px; color: #666;">${escapeHtml(meta.ogDesc)}</p>
    <a href="${escapeHtml(targetUrl)}" style="display: inline-block; background: #1B5E4F; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold;">View Property on Aira Properties</a>
  </div>
</body>
</html>`);
  } catch (err) {
    console.error("SHARE PROPERTY ERROR:", err);
    res.redirect(`https://airaproperties.in/property/${req.params.id}`);
  }
});

app.get("/api/health", (_req, res) => res.json({ ok: true }));

// GET /api/property-types (Public Property Types getter)
app.get("/api/property-types", async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM property_types ORDER BY sort_order ASC, id ASC");
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/settings (Public batch settings getter)
app.get("/api/settings", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT `key`, `value` FROM settings");
    const settingsMap = {};
    for (const r of rows) {
      settingsMap[r.key] = r.value;
    }
    // Secret keys (payment, Facebook, Firebase credentials) are only returned to admins.
    res.json(settingsForRequest(req, settingsMap));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/settings/:key (Public settings getter)
app.get("/api/settings/:key", async (req, res) => {
  try {
    const { key } = req.params;
    if (isSecretSettingKey(key) && !isAdminRequest(req)) {
      return res.status(401).json({ error: "Unauthorized admin access." });
    }
    const [rows] = await pool.query("SELECT `value` FROM settings WHERE `key` = ?", [key]);
    if (rows.length === 0) {
      return res.json({ key, value: null });
    }
    res.json({ key, value: rows[0].value });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/debug-files", (req, res) => {
  try {
    const cwd = process.cwd();
    const exists = fs.existsSync(uploadsDir);
    let files = [];
    if (exists) {
      files = fs.readdirSync(uploadsDir).map(name => {
        const filePath = path.join(uploadsDir, name);
        try {
          const stat = fs.statSync(filePath);
          return { name, size: stat.size, mtime: stat.mtimeMs };
        } catch (e) {
          return { name, size: 0, mtime: 0 };
        }
      });
      // Sort newest files first
      files.sort((a, b) => b.mtime - a.mtime);
    }

    const checkFile = req.query.file || "1789930502497-33597333.webp";
    const foundInUploads = fs.existsSync(path.join(uploadsDir, checkFile));
    let foundInOther = null;

    for (const cand of candidateDirs) {
      const p = path.join(cand, checkFile);
      if (fs.existsSync(p)) {
        foundInOther = p;
        // Auto-copy to uploadsDir immediately
        try {
          fs.copyFileSync(p, path.join(uploadsDir, checkFile));
        } catch (e) {}
        break;
      }
    }

    res.json({
      cwd,
      uploadsDir,
      exists,
      filesCount: files.length,
      checkFile,
      foundInUploads: foundInUploads || !!foundInOther,
      foundInOther,
      candidateDirs: candidateDirs.map(d => ({ dir: d, exists: fs.existsSync(d) })),
      latestFiles: files.slice(0, 30).map(f => f.name),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
// POST /api/service-enquiries
app.post("/api/service-enquiries", async (req, res) => {
  try {
    const { userId, name, email, city, userClass, phone, serviceName } = req.body;
    if (!name || !email || !city || !userClass || !phone) {
      return res.status(400).json({ error: "All required fields must be provided" });
    }
    const [result] = await pool.query(
      `INSERT INTO service_enquiries (user_id, name, email, city, user_class, phone, service_name)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId || null, name, email, city, userClass, phone, serviceName || "General Service"]
    );
    res.json({ success: true, id: result.insertId });
  } catch (err) {
    console.error("Failed to save service enquiry:", err);
    res.status(500).json({ error: err.message });
  }
});

// Public Settings API (Used by BrandContext, App, and Landing)
app.get("/api/settings", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT `key`, `value` FROM settings");
    const settingsMap = {};
    for (const r of rows) {
      settingsMap[r.key] = r.value;
    }
    // Secret keys (payment, Facebook, Firebase credentials) are only returned to admins.
    res.json(settingsForRequest(req, settingsMap));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/settings/:key", async (req, res) => {
  try {
    const { key } = req.params;
    if (isSecretSettingKey(key) && !isAdminRequest(req)) {
      return res.status(401).json({ error: "Unauthorized admin access." });
    }
    const [[row]] = await pool.query("SELECT `value` FROM settings WHERE `key` = ?", [key]);
    res.json({ key, value: row ? row.value : null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/properties", propertyRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/users", userRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/builders", builderRoutes);
app.use("/api/property-requests", propertyRequestRoutes);
app.use("/api/feeds", feedRoutes);
app.use("/api/meta", metaWebhookRoutes);

// Register FCM Push Notification Token (supports POST and GET with body or query)
const handleRegisterToken = async (req, res) => {
  try {
    let rawBody = req.body;
    if (typeof rawBody === "string") {
      try {
        rawBody = JSON.parse(rawBody);
      } catch (_) {}
    }
    const token = rawBody?.token || req.query?.token;
    const userId = rawBody?.userId || req.query?.userId || null;
    const district = rawBody?.district || req.query?.district || null;
    // Only a verified admin token (or an admin user account, checked below) marks a device as admin.
    // The request body's isAdmin flag is no longer trusted on its own.
    let isAdminFlag = isAdminRequest(req);

    if (!token) {
      return res.status(400).json({ error: "FCM token is required" });
    }

    if (userId && !isAdminFlag) {
      try {
        const [[u]] = await pool.query("SELECT role FROM users WHERE id = ?", [userId]);
        if (u && (u.role === "Admin" || u.role === "admin")) {
          isAdminFlag = true;
        }
      } catch (_e) {}
    }

    await pool.query(
      `INSERT INTO user_fcm_tokens (user_id, token, district, is_admin, last_seen_at)
       VALUES (?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE 
         user_id = COALESCE(VALUES(user_id), user_id),
         district = COALESCE(VALUES(district), district),
         is_admin = CASE WHEN VALUES(is_admin) = 1 THEN 1 ELSE is_admin END,
         last_seen_at = NOW()`,
      [userId || null, token, district || null, isAdminFlag ? 1 : 0]
    );

    if (isAdminFlag) {
      // Subscribed to admin-only topic
      subscribeTokenToTopic(token, "admin_alerts").catch(() => {});
    }

    // Auto subscribe token to "all_users"
    subscribeTokenToTopic(token, "all_users").catch(() => {});

    // If district provided, subscribe to district topic
    if (district) {
      const distTopic = districtToTopic(district);
      subscribeTokenToTopic(token, distTopic).catch(() => {});
    }

    res.json({ success: true, message: "Token registered successfully", isAdmin: isAdminFlag });
  } catch (err) {
    console.error("[REGISTER TOKEN ERROR]", err);
    res.status(500).json({ error: err.message });
  }
};

app.post("/api/notifications/register-token", handleRegisterToken);
app.get("/api/notifications/register-token", handleRegisterToken);

// Serve frontend static build assets from dist if present
export function getActiveDistDir() {
  const airaCurrent = "/home/u859202671/domains/airaproperties.in/hbuilds/current/nodejs/dist";
  if (fs.existsSync(airaCurrent)) return airaCurrent;

  const versionsDir = "/home/u859202671/domains/airaproperties.in/hbuilds/versions";
  if (fs.existsSync(versionsDir)) {
    try {
      const dirs = fs.readdirSync(versionsDir)
        .map(name => ({ name, time: fs.statSync(path.join(versionsDir, name)).mtimeMs }))
        .sort((a, b) => b.time - a.time);
      for (const d of dirs) {
        const candidate = path.join(versionsDir, d.name, "nodejs", "dist");
        if (fs.existsSync(candidate)) return candidate;
      }
    } catch (e) {
      console.warn("Could not inspect airaproperties versions:", e);
    }
  }

  const rootDistDir = path.resolve(process.cwd(), "..", "dist");
  if (fs.existsSync(rootDistDir)) return rootDistDir;

  const localDistDir = path.resolve(process.cwd(), "dist");
  if (fs.existsSync(localDistDir)) return localDistDir;

  return null;
}

export const activeDistDir = getActiveDistDir();

// Auto-sync frontend build to main domain document root on Hostinger
export const hostingerFrontendDir = "/home/u859202671/domains/airaproperties.in/public_html";

export async function injectCustomCodeIntoIndexHtml(targetDir = hostingerFrontendDir) {
  try {
    const [rows] = await pool.query(
      "SELECT `key`, `value` FROM settings WHERE `key` LIKE 'custom_%'"
    );
    const settings = {};
    for (const r of rows) {
      settings[r.key] = r.value;
    }

    let headCode = "";
    if (settings.custom_google_verification && settings.custom_google_verification.trim()) {
      let val = settings.custom_google_verification.trim();
      const match = val.match(/content=["']([^"']+)["']/i);
      if (match) val = match[1];
      headCode += `    <meta name="google-site-verification" content="${val}" />\n`;
    }
    if (settings.custom_meta_description && settings.custom_meta_description.trim()) {
      headCode += `    <meta name="description" content="${settings.custom_meta_description.trim().replace(/"/g, '&quot;')}" />\n`;
    }
    if (settings.custom_meta_keywords && settings.custom_meta_keywords.trim()) {
      headCode += `    <meta name="keywords" content="${settings.custom_meta_keywords.trim().replace(/"/g, '&quot;')}" />\n`;
    }
    if (settings.custom_css && settings.custom_css.trim()) {
      headCode += `    <style id="aira-custom-styles">\n${settings.custom_css}\n    </style>\n`;
    }
    if (settings.custom_header_code && settings.custom_header_code.trim()) {
      headCode += `    ${settings.custom_header_code.trim()}\n`;
    }

    let footerCode = "";
    if (settings.custom_footer_code && settings.custom_footer_code.trim()) {
      footerCode += `    ${settings.custom_footer_code.trim()}\n`;
    }

    const headBlock = headCode
      ? `<!-- BEGIN CUSTOM CODE: HEAD -->\n${headCode}    <!-- END CUSTOM CODE: HEAD -->`
      : "";
    const footerBlock = footerCode
      ? `<!-- BEGIN CUSTOM CODE: FOOTER -->\n${footerCode}    <!-- END CUSTOM CODE: FOOTER -->`
      : "";

    const candidateFiles = [
      targetDir ? path.join(targetDir, "index.html") : null,
      activeDistDir ? path.join(activeDistDir, "index.html") : null,
      path.resolve("dist/index.html"),
      path.resolve("../dist/index.html")
    ].filter(Boolean);

    let updatedCount = 0;
    for (const htmlPath of candidateFiles) {
      if (!fs.existsSync(htmlPath)) continue;
      let html = fs.readFileSync(htmlPath, "utf8");

      // Replace or insert HEAD block
      if (html.includes("<!-- BEGIN CUSTOM CODE: HEAD -->")) {
        html = html.replace(
          /<!-- BEGIN CUSTOM CODE: HEAD -->[\s\S]*?<!-- END CUSTOM CODE: HEAD -->/,
          headBlock || "<!-- BEGIN CUSTOM CODE: HEAD -->\n    <!-- END CUSTOM CODE: HEAD -->"
        );
      } else if (headBlock && html.includes("</head>")) {
        html = html.replace("</head>", `${headBlock}\n  </head>`);
      }

      // Replace or insert FOOTER block
      if (html.includes("<!-- BEGIN CUSTOM CODE: FOOTER -->")) {
        html = html.replace(
          /<!-- BEGIN CUSTOM CODE: FOOTER -->[\s\S]*?<!-- END CUSTOM CODE: FOOTER -->/,
          footerBlock || "<!-- BEGIN CUSTOM CODE: FOOTER -->\n    <!-- END CUSTOM CODE: FOOTER -->"
        );
      } else if (footerBlock && html.includes("</body>")) {
        html = html.replace("</body>", `${footerBlock}\n  </body>`);
      }

      fs.writeFileSync(htmlPath, html, "utf8");
      updatedCount++;
      console.log(`[CUSTOM CODE] Injected custom code into: ${htmlPath}`);
    }
    return { success: true, updatedCount };
  } catch (err) {
    console.error("[CUSTOM CODE] Failed to inject custom code into index.html:", err);
    return { success: false, error: err.message };
  }
}

export async function syncFrontendToLive(targetDir = hostingerFrontendDir) {
  const sourceDist = getActiveDistDir();
  if (!sourceDist || !fs.existsSync(targetDir)) {
    return { synced: false, reason: "sourceDist or targetDir not found", sourceDist, targetDirExists: fs.existsSync(targetDir) };
  }
  try {
    fs.cpSync(sourceDist, targetDir, { recursive: true, force: true });
    console.log(`[DEPLOY] Successfully synced full frontend build from ${sourceDist} to ${targetDir}`);
    await injectCustomCodeIntoIndexHtml(targetDir);

    // Clean legacy gcm_sender_id from live manifest.json to prevent Chrome "Registration failed - push service error"
    const manifestPath = path.join(targetDir, "manifest.json");
    if (fs.existsSync(manifestPath)) {
      try {
        let manifestContent = fs.readFileSync(manifestPath, "utf8");
        if (manifestContent.includes("gcm_sender_id")) {
          const parsed = JSON.parse(manifestContent);
          delete parsed.gcm_sender_id;
          fs.writeFileSync(manifestPath, JSON.stringify(parsed, null, 2), "utf8");
          console.log(`[DEPLOY] Cleaned legacy gcm_sender_id from ${manifestPath}`);
        }
      } catch (mErr) {
        console.error("[DEPLOY] Error cleaning manifest:", mErr);
      }
    }

    return { synced: true, source: sourceDist, target: targetDir };
  } catch (err) {
    console.error(`[DEPLOY] Failed syncing frontend build to ${targetDir}:`, err);
    return { synced: false, error: err.message };
  }
}

app.get("/api/sync-frontend", async (_req, res) => {
  const result = await syncFrontendToLive();
  res.json(result);
});

app.get("/api/sync-custom-code", async (_req, res) => {
  const result = await injectCustomCodeIntoIndexHtml();
  res.json(result);
});

app.get("/api/debug-fcm-status", async (_req, res) => {
  try {
    const [tokenRows] = await pool.query(
      "SELECT id, user_id, district, token, created_at, last_seen_at FROM user_fcm_tokens ORDER BY id DESC LIMIT 15"
    );
    const [recentPushes] = await pool.query(
      "SELECT * FROM push_notifications ORDER BY created_at DESC LIMIT 5"
    );
    const maskedTokens = tokenRows.map(r => ({
      ...r,
      tokenSnippet: r.token ? r.token.substring(0, 12) + "..." + r.token.substring(r.token.length - 8) : null
    }));
    res.json({
      totalTokens: tokenRows.length,
      tokens: maskedTokens,
      recentPushes
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

if (fs.existsSync(hostingerFrontendDir)) {
  syncFrontendToLive(hostingerFrontendDir);
} else {
  injectCustomCodeIntoIndexHtml();
}

// Dynamic route for brand logos: always serve current active logo from settings
app.get(["/brand_logo.png", "/brand_logo-web.png"], async (req, res, next) => {
  try {
    const isWeb = req.path.includes("brand_logo-web");
    const priorityKey = isWeb ? "desktop_logo_url" : "mobile_logo_url";
    const fallbackKey = isWeb ? "mobile_logo_url" : "desktop_logo_url";
    const [rows] = await pool.query(
      "SELECT `key`, `value` FROM settings WHERE `key` IN (?, ?, 'brand_logo_url') AND `value` IS NOT NULL AND `value` != ''",
      [priorityKey, fallbackKey]
    );
    let logoValue = null;
    if (rows && rows.length > 0) {
      const matchPriority = rows.find(r => r.key === priorityKey);
      const matchFallback = rows.find(r => r.key === fallbackKey);
      const matchBrand = rows.find(r => r.key === "brand_logo_url");
      logoValue = (matchPriority || matchFallback || matchBrand)?.value;
    }
    if (logoValue) {
      const logoFilename = String(logoValue).replace(/^\/?uploads\//, "");
      const searchPaths = [
        path.join(serverUploadsDir, logoFilename),
        path.join(__dirname, "uploads", logoFilename),
        path.join(process.cwd(), "server", "src", "uploads", logoFilename),
        path.join(process.cwd(), "server", "uploads", logoFilename),
        path.join(process.cwd(), "uploads", logoFilename),
        path.join(hostingerUploadsDir, logoFilename),
        path.join(process.cwd(), "public", path.basename(req.path)),
      ];
      for (const p of searchPaths) {
        if (fs.existsSync(p)) {
          res.setHeader("Cache-Control", "public, max-age=3600");
          res.setHeader("Content-Type", "image/png");
          return res.sendFile(p);
        }
      }
    }
  } catch (err) {
    console.error("Error serving dynamic brand logo:", err);
  }
  next();
});

if (activeDistDir) {
  console.log(`Serving static frontend build from: ${activeDistDir}`);
  app.use(express.static(activeDistDir));

  // Inject dynamic OpenGraph / Twitter meta tags directly on /property/:id so sharing
  // http://localhost:4000/property/:id or https://.../property/:id shows the property's
  // first image, property type, location, and price on WhatsApp and all social platforms.
  app.get("/property/:id", async (req, res, next) => {
    const { id } = req.params;
    if (!/^\d+$/.test(String(id || ""))) {
      return next();
    }
    const indexHtmlPath = path.join(activeDistDir, "index.html");
    if (!fs.existsSync(indexHtmlPath)) {
      return next();
    }
    try {
      const property = await fetchPropertyForShare(id);
      if (!property) {
        return res.sendFile(indexHtmlPath);
      }
      const origin = getRequestOrigin(req);
      const pageUrl = `${origin}/property/${id}`;
      const meta = buildPropertyShareMeta(property, origin, pageUrl);

      let html = fs.readFileSync(indexHtmlPath, "utf8");
      html = stripStaticSeoMeta(html);
      const metaBlock = buildPropertyMetaTagsHtml(meta);
      if (/<head[^>]*>/i.test(html)) {
        html = html.replace(/<head([^>]*)>/i, `<head$1>${metaBlock}`);
      } else {
        html = `${metaBlock}\n${html}`;
      }

      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      return res.send(html);
    } catch (err) {
      console.error("PROPERTY SSR OG ERROR:", err);
      return res.sendFile(indexHtmlPath);
    }
  });

  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/") || req.path.startsWith("/apk/")) {
      return next();
    }
    const indexHtmlPath = path.join(activeDistDir, "index.html");
    if (fs.existsSync(indexHtmlPath)) {
      return res.sendFile(indexHtmlPath);
    }
    next();
  });
}

app.use((err, _req, res, _next) => {
  console.error("EXPRESS ERROR:", err);
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "Invalid JSON payload" });
  }
  const status = typeof err.status === "number" ? err.status : 500;
  res.status(status).json({ error: err.message || "Internal server error" });
});

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`Kerala Realty API listening on http://localhost:${port}`);
  if (!isAdminAuthConfigured()) {
    console.warn(
      "WARNING: admin login is disabled. Set ADMIN_PASSWORD_HASH and ADMIN_JWT_SECRET (32+ chars) in .env; " +
      "run `node scripts/hash-admin-password.js` to create them."
    );
  }
  // Auto-verify Meta webhook subscription & renew token on startup and every 12 hours
  setTimeout(() => {
    verifyWebhookAndRenewToken().catch((err) =>
      console.error("[META HEALTH] Initial check failed:", err)
    );
  }, 15000);
  setInterval(() => {
    verifyWebhookAndRenewToken().catch((err) =>
      console.error("[META HEALTH] Scheduled check failed:", err)
    );
  }, 12 * 60 * 60 * 1000);
});
