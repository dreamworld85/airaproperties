import { Router } from "express";
import { pool } from "../db.js";
import { upload, optimizeImages } from "../middleware/upload.js";
import { deleteUploadedFile } from "../utils/fileHelper.js";
import { deleteUserCompletely } from "../utils/userCleanup.js";
import {
  requireAdmin,
  isAdminRequest,
  isSecretSettingKey,
  settingsForRequest,
  isAdminAuthConfigured,
  verifyAdminCredentials,
  issueAdminToken,
  loginRetryAfter,
  recordFailedLogin,
  clearFailedLogins,
} from "../middleware/adminAuth.js";
import { 
  sendNotificationToTopic, 
  sendAdminPushNotification,
  districtToTopic, 
  isFirebaseAdminReady,
  getFirebaseAdminDetails,
  setFirebaseServiceAccount,
  ensureFirebaseAdminInitialized
} from "../utils/firebaseAdmin.js";
import fs from "fs";
import path from "path";
import { spawn } from "child_process";

const router = Router();

// Admin routes are protected by the shared signed-token check (middleware/adminAuth.js).
const checkAdminSession = requireAdmin;

// POST /api/admin/login
router.post("/login", async (req, res) => {
  if (!isAdminAuthConfigured()) {
    console.error("Admin login attempted but ADMIN_PASSWORD_HASH / ADMIN_JWT_SECRET are not set.");
    return res.status(503).json({ message: "Admin login is not configured on the server." });
  }

  const retryAfter = loginRetryAfter(req);
  if (retryAfter > 0) {
    res.set("Retry-After", String(retryAfter));
    return res.status(429).json({ message: "Too many failed attempts. Please try again later." });
  }

  const { username, password } = req.body || {};
  const ok = await verifyAdminCredentials(username, password);
  if (!ok) {
    recordFailedLogin(req);
    return res.status(400).json({ message: "Invalid admin credentials." });
  }

  clearFailedLogins(req);
  return res.json({ token: issueAdminToken() });
});

// GET /api/admin/settings (Public batch settings reader)
router.get("/settings", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT `key`, `value` FROM settings");
    const settingsMap = {};
    for (const r of rows) {
      settingsMap[r.key] = r.value;
    }
    res.json(settingsForRequest(req, settingsMap));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/settings/:key (Public settings reader; secret keys need an admin token)
router.get("/settings/:key", async (req, res) => {
  try {
    const { key } = req.params;
    if (isSecretSettingKey(key) && !isAdminRequest(req)) {
      return res.status(401).json({ message: "Unauthorized admin access." });
    }
    const [[row]] = await pool.query("SELECT `value` FROM settings WHERE `key` = ?", [key]);
    if (!row) {
      if (key === "razorpay_key_id") {
        return res.json({ key, value: process.env.RAZORPAY_KEY_ID || "" });
      }
      if (key === "razorpay_key_secret") {
        return res.json({ key, value: process.env.RAZORPAY_KEY_SECRET || "" });
      }
      return res.json({ key, value: null });
    }
    res.json({ key, value: row.value });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/subscription-plans (Public subscription plans reader)
router.get("/subscription-plans", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM subscription_plans");
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/landing/content (Public route for fetching Landing page content)
router.get("/landing/content", async (req, res) => {
  try {
    const [settingsRows] = await pool.query("SELECT `key`, `value` FROM settings WHERE `key` LIKE 'landing_%'");
    const [featuresRows] = await pool.query("SELECT * FROM landing_features ORDER BY id ASC");
    
    const content = {};
    settingsRows.forEach(row => {
      content[row.key] = row.value;
    });
    
    res.json({
      settings: content,
      features: featuresRows
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/app-download-settings (Public)
router.get("/app-download-settings", async (req, res) => {
  try {
    const [[settings]] = await pool.query("SELECT * FROM app_download_page_settings LIMIT 1");
    if (!settings) {
      return res.status(404).json({ message: "App download settings not found." });
    }
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/mobile-share-settings (Public)
router.get("/mobile-share-settings", async (req, res) => {
  try {
    const [[settings]] = await pool.query("SELECT * FROM mobile_share_page_settings LIMIT 1");
    if (!settings) {
      return res.status(404).json({ message: "Settings not found." });
    }
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// GET /api/admin/top-locations (Public)
router.get("/top-locations", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM top_locations ORDER BY id ASC");
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Apply admin protection check to all subsequent routes
router.use(checkAdminSession);

// GET /api/admin/session: lets the admin panel check that its token is still valid
router.get("/session", (req, res) => {
  res.json({ ok: true, username: req.admin?.username || "admin", expiresAt: req.admin?.expiresAt || null });
});

// GET /api/admin/activity-logs (Admin Protected)
router.get("/activity-logs", async (req, res) => {
  try {
    const [propertyViews] = await pool.query(`
      SELECT 
        pv.id,
        pv.viewed_at,
        pv.ip_address,
        pv.user_agent,
        p.title as property_title,
        p.id as property_id,
        u.name as visitor_name,
        u.email as visitor_email
      FROM property_views pv
      JOIN properties p ON pv.property_id = p.id
      LEFT JOIN users u ON pv.visitor_id = u.id
      ORDER BY pv.viewed_at DESC
      LIMIT 200
    `);

    const [contactClicks] = await pool.query(`
      SELECT 
        cc.id,
        cc.created_at,
        p.title as property_title,
        p.id as property_id,
        u.name as user_name,
        u.email as user_email
      FROM contact_clicks cc
      JOIN properties p ON cc.property_id = p.id
      JOIN users u ON cc.user_id = u.id
      ORDER BY cc.created_at DESC
      LIMIT 200
    `);

    res.json({
      propertyViews,
      contactClicks
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/app-download-settings (Admin Protected)
router.put("/app-download-settings", upload.single("logo"), async (req, res) => {
  try {
    const { 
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
    } = req.body;

    let logoUrl = req.body.brand_logo_url; // fallback to existing logo URL

    if (req.file) {
      logoUrl = `/uploads/${req.file.filename}`;
    }

    // Get the first record ID or create if missing
    const [rows] = await pool.query("SELECT id FROM app_download_page_settings LIMIT 1");
    if (rows.length === 0) {
      await pool.query(
        `INSERT INTO app_download_page_settings (
          brand_logo_url, main_title, subtitle, google_play_url, app_store_url,
          safe_secure_title, safe_secure_desc, trusted_users_title, trusted_users_desc,
          footer_brand, footer_tagline
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          logoUrl || "", main_title || "", subtitle || "", google_play_url || "", app_store_url || "",
          safe_secure_title || "", safe_secure_desc || "", trusted_users_title || "", trusted_users_desc || "",
          footer_brand || "", footer_tagline || ""
        ]
      );
    } else {
      const settingId = rows[0].id;
      await pool.query(
        `UPDATE app_download_page_settings SET
          brand_logo_url = ?, main_title = ?, subtitle = ?, google_play_url = ?, app_store_url = ?,
          safe_secure_title = ?, safe_secure_desc = ?, trusted_users_title = ?, trusted_users_desc = ?,
          footer_brand = ?, footer_tagline = ?
        WHERE id = ?`,
        [
          logoUrl, main_title, subtitle, google_play_url, app_store_url,
          safe_secure_title, safe_secure_desc, trusted_users_title, trusted_users_desc,
          footer_brand, footer_tagline,
          settingId
        ]
      );
    }

    res.json({ message: "App download settings updated successfully.", brand_logo_url: logoUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/mobile-share-settings (Admin Protected)
router.put("/mobile-share-settings", upload.fields([
  { name: "logo", maxCount: 1 },
  { name: "illustration", maxCount: 1 },
  { name: "background", maxCount: 1 }
]), async (req, res) => {
  try {
    const { 
      brand_name, 
      tagline, 
      description_quote, 
      button_text, 
      google_play_url, 
      app_store_url, 
      trust_text 
    } = req.body;

    let logoUrl = req.body.brand_logo_url;
    let illustrationUrl = req.body.illustration_url;
    let backgroundUrl = req.body.background_image_url;

    if (req.files) {
      if (req.files.logo && req.files.logo[0]) {
        logoUrl = `/uploads/${req.files.logo[0].filename}`;
      }
      if (req.files.illustration && req.files.illustration[0]) {
        illustrationUrl = `/uploads/${req.files.illustration[0].filename}`;
      }
      if (req.files.background && req.files.background[0]) {
        backgroundUrl = `/uploads/${req.files.background[0].filename}`;
      }
    }

    const [rows] = await pool.query("SELECT id FROM mobile_share_page_settings LIMIT 1");
    if (rows.length === 0) {
      await pool.query(
        `INSERT INTO mobile_share_page_settings (
          brand_name, brand_logo_url, tagline, illustration_url, 
          description_quote, button_text, google_play_url, app_store_url, trust_text, background_image_url
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          brand_name || "", logoUrl || "", tagline || "", illustrationUrl || "",
          description_quote || "", button_text || "", google_play_url || "", app_store_url || "", trust_text || "", backgroundUrl || ""
        ]
      );
    } else {
      const settingId = rows[0].id;
      await pool.query(
        `UPDATE mobile_share_page_settings SET
          brand_name = ?, brand_logo_url = ?, tagline = ?, illustration_url = ?, 
          description_quote = ?, button_text = ?, google_play_url = ?, app_store_url = ?, trust_text = ?, background_image_url = ?
        WHERE id = ?`,
        [
          brand_name, logoUrl, tagline, illustrationUrl,
          description_quote, button_text, google_play_url, app_store_url, trust_text, backgroundUrl,
          settingId
        ]
      );
    }

    res.json({ 
      message: "Mobile share settings updated successfully.", 
      brand_logo_url: logoUrl,
      illustration_url: illustrationUrl,
      background_image_url: backgroundUrl
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});



// PUT /api/admin/settings/:key (Admin settings updater)
router.put("/settings/:key", upload.any(), async (req, res) => {
  try {
    const { key } = req.params;
    let value = req.body.value;
    const file = req.file || (req.files && req.files[0]);

    const isImageKey = [
      "welcome_banner_url",
      "home_hero_banner_url",
      "login_banner_url",
      "loading_banner_url",
      "landing_hero_image",
      "landing_app_qr_image",
      "desktop_logo_url",
      "mobile_logo_url",
      "brand_logo_url",
      "app_logo_url"
    ].includes(key) || key.includes("logo") || key.includes("image") || key.includes("banner");

    if ((isImageKey || file) && file) {
      value = `/uploads/${file.filename}`;
    }

    if (value === undefined || value === null) {
      return res.status(400).json({ message: "Setting value is required." });
    }

    // Loading-screen background color: "#RRGGBB", or "" to reset to the default.
    if (key === "loading_bg_color") {
      value = String(value).trim();
      if (value !== "" && !/^#[0-9a-fA-F]{6}$/.test(value)) {
        return res.status(400).json({ message: "Color must be a hex value like #0D2436." });
      }
    }

    await pool.query(
      "INSERT INTO settings (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value` = ?",
      [key, value, value]
    );

    // Dynamic Recalculation of User Trials
    if (
      key === "default_trial_days" || 
      key === "default_trial_days_broker" || 
      key === "default_trial_days_agency" ||
      key === "default_trial_days_user"
    ) {
      const days = parseInt(value, 10);
      if (!isNaN(days) && days >= 0) {
        let role = "owner";
        if (key === "default_trial_days_broker") role = "broker";
        else if (key === "default_trial_days_agency") role = "agency";
        else if (key === "default_trial_days_user") role = "user";

        // Recalculate trial_ends_at for this role's users who don't have custom overrides
        await pool.query(
          "UPDATE users SET trial_ends_at = DATE_ADD(created_at, INTERVAL ? DAY) WHERE role = ? AND custom_trial_expiry IS NULL",
          [days, role]
        );
        
        const logAction = `Global trial settings updated for ${role} to ${days} days. User trial windows recalculated.`;
        await pool.query(
          "INSERT INTO activity_logs (user_id, action, category) VALUES (null, ?, 'System')",
          [logAction]
        );
      }
    }

    if (key.startsWith("custom_")) {
      try {
        const { injectCustomCodeIntoIndexHtml } = await import("../index.js");
        await injectCustomCodeIntoIndexHtml();
      } catch (injectErr) {
        console.warn("Could not inject custom code into index.html:", injectErr.message);
      }
    }

    // Auto-sync brand logos to static file assets
    if (["desktop_logo_url", "mobile_logo_url", "brand_logo_url"].includes(key) && value) {
      try {
        const logoFilename = String(value).replace(/^\/?uploads\//, "");
        const uploadCandidatePaths = [
          path.resolve(process.cwd(), "uploads", logoFilename),
          path.resolve(process.cwd(), "server", "src", "uploads", logoFilename),
          path.resolve(process.cwd(), "server", "uploads", logoFilename),
          path.resolve(process.env.UPLOADS_DIR || "", logoFilename),
          path.resolve("/home/u859202671/domains/api.airaproperties.in/uploads", logoFilename)
        ];
        let foundSrc = null;
        for (const p of uploadCandidatePaths) {
          if (p && fs.existsSync(p)) {
            foundSrc = p;
            break;
          }
        }
        if (foundSrc) {
          const targets = [
            path.resolve(process.cwd(), "public", "brand_logo.png"),
            path.resolve(process.cwd(), "public", "brand_logo-web.png"),
            path.resolve(process.cwd(), "dist", "brand_logo.png"),
            path.resolve(process.cwd(), "dist", "brand_logo-web.png"),
            path.resolve(process.cwd(), "server", "dist", "brand_logo.png"),
            path.resolve(process.cwd(), "server", "dist", "brand_logo-web.png"),
            "/home/u859202671/domains/airaproperties.in/public_html/brand_logo.png",
            "/home/u859202671/domains/airaproperties.in/public_html/brand_logo-web.png",
          ];
          for (const target of targets) {
            try {
              const targetDir = path.dirname(target);
              if (fs.existsSync(targetDir)) {
                fs.copyFileSync(foundSrc, target);
              }
            } catch (_err) {}
          }
        }
      } catch (syncLogoErr) {
        console.warn("Could not sync brand logo to static assets:", syncLogoErr.message);
      }
    }

    res.json({ message: "Setting updated successfully.", key, value });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/landing/features (Create new feature card)
router.post("/landing/features", async (req, res) => {
  try {
    const { title, description, icon } = req.body;
    if (!title || !description || !icon) {
      return res.status(400).json({ message: "Title, description, and icon are required." });
    }
    const [result] = await pool.query(
      "INSERT INTO landing_features (title, description, icon) VALUES (?, ?, ?)",
      [title, description, icon]
    );
    res.json({ id: result.insertId, title, description, icon });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/landing/features/:id (Update feature card)
router.put("/landing/features/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, icon } = req.body;
    if (!title || !description || !icon) {
      return res.status(400).json({ message: "Title, description, and icon are required." });
    }
    await pool.query(
      "UPDATE landing_features SET title = ?, description = ?, icon = ? WHERE id = ?",
      [title, description, icon, id]
    );
    res.json({ id: Number(id), title, description, icon });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/landing/features/:id (Delete feature card)
router.delete("/landing/features/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM landing_features WHERE id = ?", [id]);
    res.json({ success: true, message: "Feature deleted successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/stats
router.get("/stats", async (req, res) => {
  try {
    const [[{ count: users }]] = await pool.query("SELECT COUNT(*) as count FROM users");
    const [[{ count: properties }]] = await pool.query("SELECT COUNT(*) as count FROM properties");
    const [[{ count: pending }]] = await pool.query("SELECT COUNT(*) as count FROM properties WHERE status = 'Pending'");
    const [[{ count: reports }]] = await pool.query("SELECT COUNT(*) as count FROM reported_listings WHERE status = 'Pending'");

    const [[{ count: usersSignedToday }]] = await pool.query(
      "SELECT COUNT(*) as count FROM users WHERE DATE(last_login) = CURDATE() OR DATE(created_at) = CURDATE()"
    );

    const [[{ count: propertiesPostedToday }]] = await pool.query(
      "SELECT COUNT(*) as count FROM properties WHERE DATE(created_at) = CURDATE()"
    );

    res.json({
      users,
      properties,
      pending,
      reports,
      usersSignedToday,
      propertiesPostedToday,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/users
router.get("/users", async (req, res) => {
  try {
    const { search = "", role = "All" } = req.query;
    let query = "SELECT id, name, email, phone, role, is_disabled, state, district, address, location, created_at FROM users WHERE 1=1";
    const params = [];

    if (search) {
      query += " AND (name LIKE ? OR email LIKE ? OR phone LIKE ?)";
      const wild = `%${search}%`;
      params.push(wild, wild, wild);
    }

    if (role !== "All") {
      if (role.toLowerCase() === "buyer") {
        query += " AND (LOWER(role) = 'buyer' OR LOWER(role) = 'user' OR role IS NULL)";
      } else {
        query += " AND LOWER(role) = LOWER(?)";
        params.push(role);
      }
    }

    query += " ORDER BY created_at DESC";

    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/users/:id
router.get("/users/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [[user]] = await pool.query("SELECT id, name, email, phone, role, is_disabled, custom_trial_expiry, trial_ends_at, is_free_subscription_granted, enquiry_credits_left, listing_slots_left, state, district, address, location, created_at FROM users WHERE id = ?", [id]);
    if (!user) return res.status(404).json({ message: "User not found." });

    const [[{ count: listings }]] = await pool.query("SELECT COUNT(*) as count FROM properties WHERE owner_id = ? AND status = 'Active'", [id]);
    const [[{ count: enquiries }]] = await pool.query("SELECT COUNT(*) as count FROM enquiries WHERE visitor_id = ?", [id]);
    const [[{ count: saved }]] = await pool.query("SELECT COUNT(*) as count FROM saved_properties WHERE user_id = ?", [id]);
    const [[{ count: reviews }]] = await pool.query("SELECT COUNT(*) as count FROM property_reviews WHERE user_id = ?", [id]);

    const [userProperties] = await pool.query(
      "SELECT id, title, price, CONCAT_WS(', ', NULLIF(address, ''), NULLIF(district, ''), NULLIF(state, '')) AS location, status, updated_at FROM properties WHERE owner_id = ? ORDER BY updated_at DESC",
      [id]
    );

    const [mediaRows] = await pool.query(
      `SELECT m.url, m.property_id, p.title AS property_title 
       FROM property_media m
       JOIN properties p ON p.id = m.property_id
       WHERE p.owner_id = ? AND m.media_type = 'image'`,
      [id]
    );

    res.json({
      ...user,
      listings,
      enquiries,
      saved,
      reviews,
      properties: userProperties,
      uploadedPhotos: mediaRows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/users/:id/profile (Update User Profile by Admin)
router.put("/users/:id/profile", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, phone, state, district, address, location } = req.body;
    const trimmedEmail = email && String(email).trim() ? String(email).trim().toLowerCase() : null;
    const trimmedPhone = phone && String(phone).trim() ? String(phone).trim() : null;
    const trimmedName = name && String(name).trim() ? String(name).trim() : null;
    const trimmedState = state && String(state).trim() ? String(state).trim() : null;
    const trimmedDistrict = district && String(district).trim() ? String(district).trim() : null;
    const trimmedAddress = address && String(address).trim() ? String(address).trim() : null;
    const trimmedLocation = location && String(location).trim() ? String(location).trim() : null;

    if (trimmedEmail) {
      const [dupEmail] = await pool.query(
        "SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?",
        [trimmedEmail, id]
      );
      if (dupEmail.length > 0) {
        return res.status(409).json({ error: "Email address is already in use by another user." });
      }
    }

    if (trimmedPhone) {
      const [dupPhone] = await pool.query(
        "SELECT id FROM users WHERE phone = ? AND id != ?",
        [trimmedPhone, id]
      );
      if (dupPhone.length > 0) {
        return res.status(409).json({ error: "Phone number is already in use by another user." });
      }
    }

    await pool.query(
      `UPDATE users SET
        name = COALESCE(?, name),
        email = ?,
        phone = COALESCE(?, phone),
        state = CASE WHEN ? = 1 THEN ? ELSE state END,
        district = CASE WHEN ? = 1 THEN ? ELSE district END,
        address = CASE WHEN ? = 1 THEN ? ELSE address END,
        location = CASE WHEN ? = 1 THEN ? ELSE location END
       WHERE id = ?`,
      [
        trimmedName,
        trimmedEmail,
        trimmedPhone,
        state !== undefined ? 1 : 0,
        trimmedState,
        district !== undefined ? 1 : 0,
        trimmedDistrict,
        address !== undefined ? 1 : 0,
        trimmedAddress,
        location !== undefined ? 1 : 0,
        trimmedLocation,
        id
      ]
    );

    // Log admin activity
    const action = `User ID #${id} profile details (Email: ${trimmedEmail || 'None'}, Phone: ${trimmedPhone || 'None'}) updated by Admin`;
    await pool.query("INSERT INTO activity_logs (user_id, action, category) VALUES (null, ?, 'Users')", [action]);

    res.json({ success: true, message: "User profile updated successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/users/:id/status
router.put("/users/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { is_disabled } = req.body;
    await pool.query("UPDATE users SET is_disabled = ? WHERE id = ?", [is_disabled, id]);
    
    // Log activity
    const action = is_disabled ? `User ID #${id} disabled by Admin` : `User ID #${id} enabled by Admin`;
    await pool.query("INSERT INTO activity_logs (user_id, action, category) VALUES (null, ?, 'Users')", [action]);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/users/:id/subscription-override
router.put("/users/:id/subscription-override", async (req, res) => {
  try {
    const { id } = req.params;
    const { custom_trial_expiry, is_free_subscription_granted, enquiry_credits_left, listing_slots_left } = req.body;

    const trialExpiryVal = custom_trial_expiry ? new Date(custom_trial_expiry) : null;

    // Check if free subscription or trial is newly granted or extended
    const [[existing]] = await pool.query("SELECT is_free_subscription_granted, custom_trial_expiry, enquiry_credits_left, listing_slots_left FROM users WHERE id = ?", [id]);
    const wasGranted = existing ? existing.is_free_subscription_granted === 1 : false;
    const previousTrialExpiry = existing && existing.custom_trial_expiry ? new Date(existing.custom_trial_expiry) : null;
    
    const isNowGranted = is_free_subscription_granted === true || is_free_subscription_granted === 1;
    const isTrialExtended = trialExpiryVal && (!previousTrialExpiry || trialExpiryVal.getTime() !== previousTrialExpiry.getTime());

    const updateFields = ["custom_trial_expiry = ?", "is_free_subscription_granted = ?"];
    const updateParams = [trialExpiryVal, isNowGranted ? 1 : 0];

    if (enquiry_credits_left !== undefined && enquiry_credits_left !== null) {
      updateFields.push("enquiry_credits_left = ?");
      updateParams.push(Number(enquiry_credits_left));
      await pool.query(
        `INSERT INTO credit_transactions (user_id, credit_type, transaction_type, amount_credits, balance_after, notes)
         VALUES (?, 'enquiry', 'admin_adjustment', ?, ?, 'Admin adjusted enquiry tokens')`,
        [id, Number(enquiry_credits_left) - Number(existing?.enquiry_credits_left || 0), Number(enquiry_credits_left)]
      );
    }

    if (listing_slots_left !== undefined && listing_slots_left !== null) {
      updateFields.push("listing_slots_left = ?");
      updateParams.push(Number(listing_slots_left));
      await pool.query(
        `INSERT INTO credit_transactions (user_id, credit_type, transaction_type, amount_credits, balance_after, notes)
         VALUES (?, 'listing_slot', 'admin_adjustment', ?, ?, 'Admin adjusted listing slots')`,
        [id, Number(listing_slots_left) - Number(existing?.listing_slots_left || 0), Number(listing_slots_left)]
      );
    }

    updateParams.push(id);
    await pool.query(
      `UPDATE users SET ${updateFields.join(", ")} WHERE id = ?`,
      updateParams
    );

    if (isNowGranted && !wasGranted) {
      await pool.query(
        `INSERT INTO notifications (user_id, sender_id, type, message, title, link)
         VALUES (?, null, 'System', ?, ?, ?)`,
        [
          id,
          "Congratulations! The Admin has granted you a Free Premium Subscription. You now have unlimited access to all features.",
          "Free Subscription Granted",
          "/profile"
        ]
      );
    }

    if (isTrialExtended) {
      const formattedDate = trialExpiryVal.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
      await pool.query(
        `INSERT INTO notifications (user_id, sender_id, type, message, title, link)
         VALUES (?, null, 'System', ?, ?, ?)`,
        [
          id,
          `Your premium trial period has been updated/extended by the Admin to expire on ${formattedDate}.`,
          "Trial Period Updated",
          "/profile"
        ]
      );
    }

    const action = `User ID #${id} subscription overrides updated by Admin (Free Grant: ${isNowGranted ? 'Yes' : 'No'}, Trial Expiry: ${custom_trial_expiry || 'None'})`;
    await pool.query("INSERT INTO activity_logs (user_id, action, category) VALUES (null, ?, 'Users')", [action]);

    res.json({ success: true, message: "Subscription overrides updated successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/users/:id - Completely delete user, uploaded properties, tokens, and all data
router.delete("/users/:id", async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { id } = req.params;
    await conn.beginTransaction();

    const result = await deleteUserCompletely(conn, id, { deletedBy: "Admin" });
    if (!result.success) {
      await conn.rollback();
      return res.status(404).json({ error: result.error || "User not found" });
    }

    await conn.commit();
    res.json({ success: true, message: "User and all associated data permanently deleted.", ...result });
  } catch (err) {
    await conn.rollback();
    console.error("[ADMIN DELETE USER ERROR]", err);
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// GET /api/admin/properties
router.get("/properties", async (req, res) => {
  try {
    const { search = "", status = "All", date = "", phone = "", startDate = "", endDate = "" } = req.query;
    let query = `
      SELECT p.*, 
             u.name as uploader_name,
             u.role as user_role,
             u.avatar_url as uploader_avatar,
             u.phone as uploader_phone,
             u.email as uploader_email,
             (SELECT COUNT(*) FROM property_leads pl WHERE pl.property_id = p.id) as leads_count
      FROM properties p 
      JOIN users u ON p.owner_id = u.id 
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      const searchDigits = String(search).trim().replace(/\D/g, "");
      let phoneClause = "";
      const phoneParams = [];
      if (searchDigits.length >= 3) {
        const last10 = searchDigits.length > 10 ? searchDigits.slice(-10) : searchDigits;
        phoneClause = " OR u.phone LIKE ? OR u.whatsapp_number LIKE ? OR p.contact_number LIKE ? OR p.whatsapp_number LIKE ? OR REPLACE(REPLACE(REPLACE(u.phone, '+', ''), ' ', ''), '-', '') LIKE ? OR REPLACE(REPLACE(REPLACE(p.contact_number, '+', ''), ' ', ''), '-', '') LIKE ?";
        const pWild = `%${last10}%`;
        phoneParams.push(pWild, pWild, pWild, pWild, `%${searchDigits}%`, `%${searchDigits}%`);
      }
      query += ` AND (p.title LIKE ? OR p.address LIKE ? OR p.district LIKE ? OR p.state LIKE ? OR u.name LIKE ? OR u.phone LIKE ? OR u.whatsapp_number LIKE ? OR p.contact_number LIKE ? OR p.whatsapp_number LIKE ?${phoneClause})`;
      const wild = `%${search}%`;
      params.push(wild, wild, wild, wild, wild, wild, wild, wild, wild, ...phoneParams);
    }

    if (phone) {
      const cleanPhone = String(phone).trim().replace(/\D/g, "");
      if (cleanPhone.length > 0) {
        const last10 = cleanPhone.length > 10 ? cleanPhone.slice(-10) : cleanPhone;
        const pWild = `%${last10}%`;
        query += ` AND (
          u.phone LIKE ? OR 
          u.phone LIKE ? OR 
          u.whatsapp_number LIKE ? OR 
          p.contact_number LIKE ? OR 
          p.whatsapp_number LIKE ? OR
          REPLACE(REPLACE(REPLACE(u.phone, '+', ''), ' ', ''), '-', '') LIKE ? OR
          REPLACE(REPLACE(REPLACE(p.contact_number, '+', ''), ' ', ''), '-', '') LIKE ?
        )`;
        params.push(pWild, `%${cleanPhone}%`, pWild, pWild, pWild, pWild, pWild);
      } else {
        const rawWild = `%${String(phone).trim()}%`;
        query += ` AND (u.phone LIKE ? OR u.whatsapp_number LIKE ? OR p.contact_number LIKE ? OR p.whatsapp_number LIKE ?)`;
        params.push(rawWild, rawWild, rawWild, rawWild);
      }
    }

    if (date) {
      query += " AND DATE(p.created_at) = ?";
      params.push(date);
    } else {
      if (startDate) {
        query += " AND DATE(p.created_at) >= ?";
        params.push(startDate);
      }
      if (endDate) {
        query += " AND DATE(p.created_at) <= ?";
        params.push(endDate);
      }
    }

    if (status !== "All") {
      if (status === "For Sale" || status === "For Rent") {
        query += " AND p.purpose = ?";
        params.push(status);
      } else {
        query += " AND p.status = ?";
        params.push(status);
      }
    }

    query += " ORDER BY p.created_at DESC, p.id DESC";

    const [rows] = await pool.query(query, params);

    // Fetch media
    if (rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const [mediaRows] = await pool.query(
        "SELECT property_id, url FROM property_media WHERE property_id IN (?) ORDER BY sort_order ASC",
        [ids]
      );
      rows.forEach((row) => {
        row.images = mediaRows.filter((m) => m.property_id === row.id).map((m) => m.url);
      });
    }

    res.json(rows);
  } catch (err) {
    console.error("ADMIN PROPERTIES ERROR:", err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/properties/:id/leads - Fetch all users who clicked Call/WhatsApp for this property
router.get("/properties/:id/leads", async (req, res) => {
  try {
    const { id } = req.params;
    const [leads] = await pool.query(
      `SELECT pl.id, pl.property_id, pl.user_id, pl.interaction_type, pl.created_at,
              u.name, u.phone, u.email, u.avatar_url, u.role as user_role
       FROM property_leads pl
       LEFT JOIN users u ON pl.user_id = u.id
       WHERE pl.property_id = ?
       ORDER BY pl.created_at DESC`,
      [id]
    );
    res.json(leads);
  } catch (err) {
    console.error("ADMIN GET PROPERTY LEADS ERROR:", err);
    res.status(500).json({ error: "Failed to fetch property leads" });
  }
});

// GET /api/admin/properties/:id - Fetch full property details for Admin editing
router.get("/properties/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [[property]] = await pool.query(
      `SELECT p.*, u.name as uploader_name, u.email as uploader_email, u.phone as uploader_phone, u.role as user_role
       FROM properties p
       LEFT JOIN users u ON p.owner_id = u.id
       WHERE p.id = ?`,
      [id]
    );
    if (!property) return res.status(404).json({ error: "Property not found" });

    const [mediaRows] = await pool.query(
      "SELECT id, property_id, media_type, url, sort_order FROM property_media WHERE property_id = ? ORDER BY sort_order ASC",
      [id]
    );

    property.media = mediaRows;
    property.images = mediaRows.filter((m) => m.media_type === "image").map((m) => m.url);
    property.videos = mediaRows.filter((m) => m.media_type === "video").map((m) => m.url);

    res.json(property);
  } catch (err) {
    console.error("ADMIN GET PROPERTY ERROR:", err);
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/properties/:id - Update property details, YouTube URL, status, and images by Admin
router.put("/properties/:id", upload.any(), optimizeImages, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { id } = req.params;
    const {
      title,
      price,
      property_type,
      purpose,
      area_sqft,
      address,
      district,
      state,
      description,
      status,
      youtube_url,
      deleted_media_ids,
    } = req.body;

    await conn.beginTransaction();

    const [[existing]] = await conn.query("SELECT * FROM properties WHERE id = ?", [id]);
    if (!existing) {
      await conn.rollback();
      return res.status(404).json({ error: "Property not found" });
    }

    // 1. Update property table fields
    const updates = [];
    const params = [];

    if (title !== undefined && title !== null) { updates.push("title = ?"); params.push(title); }
    if (price !== undefined && price !== null && String(price).trim() !== "") {
      const cleanPrice = String(price).replace(/[^0-9.]/g, "");
      if (cleanPrice && !isNaN(Number(cleanPrice))) {
        updates.push("price = ?");
        params.push(Number(cleanPrice));
      }
    }
    if (property_type !== undefined && property_type !== null) { updates.push("property_type = ?"); params.push(property_type); }
    if (purpose !== undefined && purpose !== null) { updates.push("purpose = ?"); params.push(purpose); }
    if (area_sqft !== undefined && area_sqft !== null && String(area_sqft).trim() !== "") {
      const cleanArea = String(area_sqft).replace(/[^0-9.]/g, "");
      if (cleanArea && !isNaN(Number(cleanArea))) {
        updates.push("area_sqft = ?");
        params.push(Math.round(Number(cleanArea)));
      }
    }
    if (address !== undefined && address !== null) { updates.push("address = ?"); params.push(address); }
    if (district !== undefined && district !== null) { updates.push("district = ?"); params.push(district); }
    if (state !== undefined && state !== null) { updates.push("state = ?"); params.push(state); }
    if (description !== undefined && description !== null) { updates.push("description = ?"); params.push(description); }
    if (status !== undefined && status !== null) { updates.push("status = ?"); params.push(status); }
    if (youtube_url !== undefined) { updates.push("youtube_url = ?"); params.push(youtube_url || null); }
    if (req.body.land_area !== undefined || req.body.landArea !== undefined) {
      updates.push("land_area = ?");
      params.push(req.body.land_area || req.body.landArea || null);
    }
    if (req.body.building_area !== undefined || req.body.buildingArea !== undefined) {
      updates.push("building_area = ?");
      params.push(req.body.building_area || req.body.buildingArea || null);
    }
    if (req.body.area_unit !== undefined || req.body.areaUnit !== undefined) {
      updates.push("area_unit = ?");
      params.push(req.body.area_unit || req.body.areaUnit || null);
    }
    if (req.body.land_type !== undefined || req.body.landType !== undefined) {
      updates.push("land_type = ?");
      params.push(req.body.land_type || req.body.landType || null);
    }
    if (req.body.bedrooms !== undefined) {
      const b = parseInt(req.body.bedrooms, 10);
      updates.push("bedrooms = ?");
      params.push(isNaN(b) ? 0 : b);
    }
    if (req.body.bathrooms !== undefined) {
      const b = parseInt(req.body.bathrooms, 10);
      updates.push("bathrooms = ?");
      params.push(isNaN(b) ? 0 : b);
    }
    if (req.body.furnishing !== undefined) {
      updates.push("furnishing = ?");
      params.push(req.body.furnishing || null);
    }
    if (req.body.facing !== undefined) {
      updates.push("facing = ?");
      params.push(req.body.facing || null);
    }
    if (req.body.property_age !== undefined || req.body.propertyAge !== undefined) {
      updates.push("property_age = ?");
      params.push(req.body.property_age || req.body.propertyAge || null);
    }
    if (req.body.is_price_negotiable !== undefined) {
      const isNeg = req.body.is_price_negotiable === "1" || req.body.is_price_negotiable === 1 || req.body.is_price_negotiable === true || req.body.is_price_negotiable === "true" ? 1 : 0;
      updates.push("is_price_negotiable = ?");
      params.push(isNeg);
    }
    if (req.body.listing_role !== undefined) {
      updates.push("listing_role = ?");
      params.push(req.body.listing_role || "Owner");
    }
    if (req.body.owner_name !== undefined) {
      updates.push("owner_name = ?");
      params.push(req.body.owner_name || null);
    }
    if (req.body.broker_name !== undefined) {
      updates.push("broker_name = ?");
      params.push(req.body.broker_name || null);
    }
    if (req.body.agency_name !== undefined) {
      updates.push("agency_name = ?");
      params.push(req.body.agency_name || null);
    }
    if (req.body.contact_number !== undefined) {
      updates.push("contact_number = ?");
      params.push(req.body.contact_number || null);
    }
    if (req.body.whatsapp_number !== undefined) {
      updates.push("whatsapp_number = ?");
      params.push(req.body.whatsapp_number || null);
    }
    if (req.body.use_admin_contact !== undefined) {
      const useAdmin = req.body.use_admin_contact === "1" || req.body.use_admin_contact === 1 || req.body.use_admin_contact === true || req.body.use_admin_contact === "true" ? 1 : 0;
      updates.push("use_admin_contact = ?");
      params.push(useAdmin);
    }
    if (req.body.latitude !== undefined) {
      updates.push("latitude = ?");
      params.push(req.body.latitude ? Number(req.body.latitude) : null);
    }
    if (req.body.longitude !== undefined) {
      updates.push("longitude = ?");
      params.push(req.body.longitude ? Number(req.body.longitude) : null);
    }
    if (req.body.is_featured !== undefined) {
      const isFeat = req.body.is_featured === "1" || req.body.is_featured === 1 || req.body.is_featured === true || req.body.is_featured === "true" ? 1 : 0;
      updates.push("is_featured = ?");
      params.push(isFeat);
    }

    if (updates.length > 0) {
      params.push(id);
      await conn.query(`UPDATE properties SET ${updates.join(", ")} WHERE id = ?`, params);
    }

    // 2. Handle deleted media IDs
    let deletedIds = [];
    if (deleted_media_ids) {
      try {
        deletedIds = typeof deleted_media_ids === "string" ? JSON.parse(deleted_media_ids) : deleted_media_ids;
      } catch (e) {
        deletedIds = Array.isArray(deleted_media_ids) ? deleted_media_ids : [deleted_media_ids];
      }
    }

    if (Array.isArray(deletedIds)) {
      deletedIds = deletedIds.map(Number).filter((n) => !isNaN(n) && n > 0);
    }

    if (Array.isArray(deletedIds) && deletedIds.length > 0) {
      const [mediaToDelete] = await conn.query(
        "SELECT id, url FROM property_media WHERE id IN (?) AND property_id = ?",
        [deletedIds, id]
      );
      for (const m of mediaToDelete) {
        if (m.url) await deleteUploadedFile(m.url);
      }
      await conn.query("DELETE FROM property_media WHERE id IN (?) AND property_id = ?", [deletedIds, id]);
    }

    // 3. Handle newly uploaded files
    const files = req.files || [];
    if (files.length > 0) {
      const [[maxSortRow]] = await conn.query(
        "SELECT COALESCE(MAX(sort_order), -1) AS maxSort FROM property_media WHERE property_id = ?",
        [id]
      );
      let sort = maxSortRow.maxSort + 1;
      for (const file of files) {
        const mediaType = file.mimetype && file.mimetype.startsWith("video") ? "video" : "image";
        await conn.query(
          "INSERT INTO property_media (property_id, media_type, url, sort_order) VALUES (?, ?, ?, ?)",
          [id, mediaType, `/uploads/${file.filename}`, sort++]
        );
      }
    }

    // 4. Log admin activity
    const newStatus = status || existing.status;
    const action = `Property ID #${id} updated by Admin (status: '${newStatus}')`;
    await conn.query("INSERT INTO activity_logs (user_id, action, category) VALUES (null, ?, 'Properties')", [action]);

    await conn.commit();
    res.json({ success: true, message: "Property updated successfully by admin" });
  } catch (err) {
    await conn.rollback();
    console.error("ADMIN UPDATE PROPERTY ERROR:", err);
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// DELETE /api/admin/properties/:id/media/:mediaId - Delete a single media item by Admin
router.delete("/properties/:id/media/:mediaId", async (req, res) => {
  try {
    const { id, mediaId } = req.params;
    const [[media]] = await pool.query(
      "SELECT id, url FROM property_media WHERE id = ? AND property_id = ?",
      [mediaId, id]
    );
    if (!media) return res.status(404).json({ error: "Media item not found" });

    if (media.url) {
      await deleteUploadedFile(media.url);
    }
    await pool.query("DELETE FROM property_media WHERE id = ?", [mediaId]);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/properties/:id/status
router.put("/properties/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    await pool.query("UPDATE properties SET status = ? WHERE id = ?", [status, id]);

    // Log activity
    const action = `Property ID #${id} status set to '${status}' by Admin`;
    await pool.query("INSERT INTO activity_logs (user_id, action, category) VALUES (null, ?, 'Properties')", [action]);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/properties/:id
router.delete("/properties/:id", async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { id } = req.params;
    await conn.beginTransaction();

    // 1. Fetch property uploader agency logo and media urls
    const [[property]] = await conn.query("SELECT agency_logo_url FROM properties WHERE id = ?", [id]);
    const [mediaFiles] = await conn.query("SELECT url FROM property_media WHERE property_id = ?", [id]);

    const pathsToDelete = [];
    const agencyLogoToCheck = property?.agency_logo_url || null;
    for (const m of mediaFiles) {
      if (m.url) pathsToDelete.push(m.url);
    }

    // 2. Defensively delete all child records and media associated with this property
    await conn.query("DELETE FROM contact_clicks WHERE property_id = ?", [id]);
    await conn.query("DELETE FROM property_leads WHERE property_id = ?", [id]).catch(() => {});
    await conn.query("DELETE FROM enquiries WHERE property_id = ?", [id]);
    await conn.query("DELETE FROM notifications WHERE property_id = ?", [id]);
    await conn.query("DELETE FROM property_reviews WHERE property_id = ?", [id]);
    await conn.query("DELETE FROM property_views WHERE property_id = ?", [id]);
    await conn.query("DELETE FROM reported_listings WHERE property_id = ?", [id]);
    await conn.query("DELETE FROM saved_properties WHERE property_id = ?", [id]);
    await conn.query("DELETE FROM property_media WHERE property_id = ?", [id]);
    await conn.query("UPDATE credit_transactions SET property_id = NULL WHERE property_id = ?", [id]);

    // Perform hard delete of property from DB
    await conn.query("DELETE FROM properties WHERE id = ?", [id]);

    // Log activity
    const action = `Property ID #${id} deleted by Admin`;
    await conn.query("INSERT INTO activity_logs (user_id, action, category) VALUES (null, ?, 'Properties')", [action]);

    await conn.commit();

    // 3. Delete physical files from disk
    for (const relativePath of pathsToDelete) {
      if (relativePath) {
        await deleteUploadedFile(relativePath);
      }
    }

    // Only delete agency logo file if no user profile or other property still references it
    if (agencyLogoToCheck) {
      try {
        const [usersWithLogo] = await pool.query(
          "SELECT id FROM users WHERE agency_logo_url = ? OR avatar_url = ?",
          [agencyLogoToCheck, agencyLogoToCheck]
        );
        const [otherPropsWithLogo] = await pool.query(
          "SELECT id FROM properties WHERE agency_logo_url = ?",
          [agencyLogoToCheck]
        );
        if (usersWithLogo.length === 0 && otherPropsWithLogo.length === 0) {
          await deleteUploadedFile(agencyLogoToCheck);
        }
      } catch (logoErr) {
        console.error("Failed to check/delete agency logo:", logoErr);
      }
    }

    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// POST /api/admin/properties/:id/facebook-publish
router.post("/properties/:id/facebook-publish", async (req, res) => {
  try {
    const { id } = req.params;

    // Get Page ID and Token from DB settings or process.env
    const [fbPageIdRow] = await pool.query("SELECT `value` FROM settings WHERE `key` = 'facebook_page_id'");
    const [fbTokenRow] = await pool.query("SELECT `value` FROM settings WHERE `key` = 'facebook_page_access_token'");

    const pageId = (fbPageIdRow.length > 0 && fbPageIdRow[0].value) ? fbPageIdRow[0].value : (process.env.FB_PAGE_ID || "1385544157967865");
    const accessToken = (fbTokenRow.length > 0 && fbTokenRow[0].value) ? fbTokenRow[0].value : process.env.FB_PAGE_ACCESS_TOKEN;

    if (!pageId || !accessToken) {
      return res.status(400).json({ error: "Facebook Page ID or Access Token is missing. Please configure it in Settings." });
    }

    const [[property]] = await pool.query(
      `SELECT p.*, u.name as uploader_name, u.phone as uploader_phone
       FROM properties p
       LEFT JOIN users u ON p.owner_id = u.id
       WHERE p.id = ?`,
      [id]
    );

    if (!property) {
      return res.status(404).json({ error: "Property not found." });
    }

    // Fetch primary image
    const [mediaRows] = await pool.query(
      "SELECT url FROM property_media WHERE property_id = ? ORDER BY sort_order ASC LIMIT 1",
      [id]
    );

    const pType = property.property_type || "Property";
    const pLocation = [property.address, property.district, property.state].filter(Boolean).join(", ");
    const contact = property.contact_number || property.whatsapp_number || property.uploader_phone || "";
    const contactLine = contact ? `\n📞 Contact: ${contact}` : "";
    const pPrice = property.price ? `₹${Number(property.price).toLocaleString("en-IN")}` : "Price on Request";
    const listingUrl = `https://airaproperties.in/property/${id}`;

    const specsList = [];
    if (property.bedrooms) specsList.push(`${property.bedrooms} Beds`);
    if (property.bathrooms) specsList.push(`${property.bathrooms} Baths`);
    if (property.area_sqft) specsList.push(`${property.area_sqft} sq.ft`);
    const specsText = specsList.length > 0 ? `\n📐 Specs: ${specsList.join(" • ")}` : "";

    const caption = `🏡 ${property.title}\n` +
      `🏷️ Property Type: ${pType} (${property.purpose || "For Sale"})\n` +
      `📍 Location: ${pLocation}\n` +
      `💰 Price: ${pPrice}${specsText}${contactLine}\n\n` +
      `🔗 View Full Listing & Photos:\n${listingUrl}\n\n` +
      `#AiraProperties #RealEstate #${(property.district || "Kerala").replace(/[^\w]/g, "")} #${(property.state || "India").replace(/[^\w]/g, "")}`;

    let fbRes;
    if (mediaRows.length > 0 && mediaRows[0].url) {
      let fullImageUrl = mediaRows[0].url;
      if (!fullImageUrl.startsWith("http://") && !fullImageUrl.startsWith("https://")) {
        fullImageUrl = `https://api.airaproperties.in${fullImageUrl.startsWith("/") ? "" : "/"}${fullImageUrl}`;
      }

      const params = new URLSearchParams();
      params.append("url", fullImageUrl);
      params.append("caption", caption);
      params.append("access_token", accessToken);

      const response = await fetch(`https://graph.facebook.com/v21.0/${pageId}/photos`, {
        method: "POST",
        body: params,
      });
      fbRes = await response.json();
    } else {
      const params = new URLSearchParams();
      params.append("message", caption);
      params.append("link", listingUrl);
      params.append("access_token", accessToken);

      const response = await fetch(`https://graph.facebook.com/v21.0/${pageId}/feed`, {
        method: "POST",
        body: params,
      });
      fbRes = await response.json();
    }

    if (fbRes.error) {
      console.error("Facebook publish error:", fbRes.error);
      return res.status(400).json({ error: fbRes.error.message || "Failed to post on Facebook." });
    }

    const postId = fbRes.post_id || fbRes.id;
    const postUrl = `https://www.facebook.com/${postId}`;

    // Save post ID directly to properties table so comments map to this property's owner
    await pool.query("UPDATE properties SET fb_post_id = ? WHERE id = ?", [postId, id]).catch(e => console.error(e));

    return res.json({
      success: true,
      postId,
      postUrl,
      message: "Property published to Facebook Page successfully!"
    });
  } catch (err) {
    console.error("Facebook post error:", err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/social/sync-comments — sync Facebook post comments across all properties
router.post("/social/sync-comments", async (req, res) => {
  try {
    const [tokenRow] = await pool.query("SELECT `value` FROM settings WHERE `key` = 'facebook_page_access_token'");
    const [pageIdRow] = await pool.query("SELECT `value` FROM settings WHERE `key` = 'facebook_page_id'");
    const accessToken = tokenRow[0]?.value || process.env.FB_PAGE_ACCESS_TOKEN;
    const pageId = pageIdRow[0]?.value || process.env.FB_PAGE_ID || "1385544157967865";

    if (!accessToken) {
      return res.status(400).json({ error: "Facebook access token not configured." });
    }

    // 1. Auto-match recent posts to properties
    let matchedPosts = 0;
    try {
      const postsRes = await fetch(`https://graph.facebook.com/v21.0/${pageId}/posts?fields=id,message,created_time&limit=25&access_token=${accessToken}`);
      const postsData = await postsRes.json();
      if (Array.isArray(postsData?.data)) {
        for (const post of postsData.data) {
          if (!post.message) continue;
          const match = post.message.match(/airaproperties\.in\/property\/(\d+)/i);
          if (match && match[1]) {
            const propId = parseInt(match[1], 10);
            await pool.query("UPDATE properties SET fb_post_id = ? WHERE id = ?", [post.id, propId]);
            matchedPosts++;
          }
        }
      }
    } catch (e) {
      console.warn("Post scan error:", e.message);
    }

    // 2. Sync comments for all properties
    const [properties] = await pool.query("SELECT id, fb_post_id, owner_id FROM properties WHERE fb_post_id IS NOT NULL");
    let syncedComments = 0;
    for (const prop of properties) {
      try {
        const cRes = await fetch(`https://graph.facebook.com/v21.0/${prop.fb_post_id}/comments?fields=id,message,created_time,from&access_token=${accessToken}&limit=50`);
        const cData = await cRes.json();
        if (Array.isArray(cData?.data)) {
          for (const c of cData.data) {
            if (!c.id) continue;
            const [[existing]] = await pool.query("SELECT id FROM enquiries WHERE external_id = ?", [c.id]);
            if (!existing) {
              const commentTime = c.created_time ? new Date(c.created_time) : new Date();
              const commenterName = c.from?.name || "Facebook Buyer";
              await pool.query(
                `INSERT INTO enquiries (property_id, visitor_id, name, phone, email, message, source, external_id, post_id, created_at)
                 VALUES (?, NULL, ?, NULL, NULL, ?, 'facebook', ?, ?, ?)`,
                [prop.id, commenterName, c.message || "Enquired on Facebook", c.id, prop.fb_post_id, commentTime]
              );
              syncedComments++;
            }
          }
        }
      } catch (err) {
        console.warn(`Error syncing comments for property ${prop.id}:`, err.message);
      }
    }

    res.json({ success: true, matchedPosts, syncedComments });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/reports
router.get("/reports", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT rl.id, rl.reason, rl.status, rl.created_at,
             p.id as property_id, p.title as property_title,
             u.name as reporter_name
      FROM reported_listings rl
      LEFT JOIN properties p ON rl.property_id = p.id
      LEFT JOIN users u ON rl.reporter_id = u.id
      ORDER BY rl.created_at DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/reports/:id/resolve
router.put("/reports/:id/resolve", async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("UPDATE reported_listings SET status = 'Resolved' WHERE id = ?", [id]);

    // Log activity
    await pool.query("INSERT INTO activity_logs (user_id, action, category) VALUES (null, 'Report marked as Resolved by Admin', 'System')");

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/logs
router.get("/logs", async (req, res) => {
  try {
    const { category = "All", search = "" } = req.query;
    let query = "SELECT id, action, category, created_at FROM activity_logs WHERE 1=1";
    const params = [];

    if (category !== "All") {
      query += " AND category = ?";
      params.push(category);
    }

    if (search) {
      query += " AND action LIKE ?";
      params.push(`%${search}%`);
    }

    query += " ORDER BY created_at DESC LIMIT 100";
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/analytics
router.get("/analytics", async (req, res) => {
  try {
    // 1. User growth statistics (last 7 days)
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const label = d.toLocaleDateString("en-US", { weekday: "short" });
      const dateStr = d.toISOString().split("T")[0];
      days.push({ label, dateStr });
    }

    const [growthRows] = await pool.query(
      `SELECT DATE(created_at) as dateStr, COUNT(*) as count 
       FROM users 
       WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
       GROUP BY DATE(created_at)`
    );

    const userGrowth = days.map((day) => {
      const dbRow = growthRows.find((row) => {
        const rowDateStr = new Date(row.dateStr).toISOString().split("T")[0];
        return rowDateStr === day.dateStr;
      });
      return {
        label: day.label,
        value: dbRow ? dbRow.count : 0,
      };
    });

    // 2. Category distribution
    const [categories] = await pool.query(
      `SELECT property_type as name, COUNT(*) as count 
       FROM properties 
       GROUP BY property_type 
       ORDER BY count DESC`
    );

    // 3. Top listing locations (districts)
    const [locations] = await pool.query(
      `SELECT district as name, COUNT(*) as count 
       FROM properties 
       GROUP BY district 
       ORDER BY count DESC 
       LIMIT 5`
    );

    res.json({
      userGrowth,
      categories,
      locations,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/users/:id/reviews
router.get("/users/:id/reviews", async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT pr.id, pr.rating, pr.comment, pr.created_at, pr.property_id, p.title as property_title 
       FROM property_reviews pr 
       JOIN properties p ON p.id = pr.property_id 
       WHERE pr.user_id = ? 
       ORDER BY pr.created_at DESC`,
      [id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/customer-reviews — List all customer reviews with target user and reviewer info
router.get("/customer-reviews", async (req, res) => {
  try {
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

    const [rows] = await pool.query(
      `SELECT 
        cr.id,
        cr.target_user_id,
        cr.reviewer_id,
        cr.reviewer_name,
        cr.reviewer_phone,
        cr.reviewer_email,
        cr.rating,
        cr.comment,
        cr.is_confirmed,
        cr.created_at,
        cr.updated_at,
        u.name AS target_user_name,
        u.email AS target_user_email,
        u.phone AS target_user_phone,
        u.role AS target_user_role,
        IF(u.role = 'Agency', u.name, NULL) AS target_agency_name,
        ru.avatar_url AS reviewer_avatar
       FROM customer_reviews cr
       LEFT JOIN users u ON cr.target_user_id = u.id
       LEFT JOIN users ru ON cr.reviewer_id = ru.id
       ORDER BY cr.created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error("Failed to fetch admin customer reviews:", err);
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/customer-reviews/:id/toggle-confirm — Toggle confirmation status
router.patch("/customer-reviews/:id/toggle-confirm", async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query("SELECT id, is_confirmed FROM customer_reviews WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "Review not found" });
    }
    const newStatus = rows[0].is_confirmed ? 0 : 1;
    await pool.query("UPDATE customer_reviews SET is_confirmed = ? WHERE id = ?", [newStatus, id]);
    res.json({ success: true, is_confirmed: newStatus });
  } catch (err) {
    console.error("Failed to toggle review confirmation:", err);
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/customer-reviews/:id — Edit review details
router.put("/customer-reviews/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { reviewer_name, reviewer_phone, reviewer_email, rating, comment, is_confirmed } = req.body;
    
    await pool.query(
      `UPDATE customer_reviews 
       SET reviewer_name = COALESCE(?, reviewer_name),
           reviewer_phone = COALESCE(?, reviewer_phone),
           reviewer_email = COALESCE(?, reviewer_email),
           rating = COALESCE(?, rating),
           comment = COALESCE(?, comment),
           is_confirmed = COALESCE(?, is_confirmed)
       WHERE id = ?`,
      [
        reviewer_name !== undefined ? reviewer_name : null,
        reviewer_phone !== undefined ? reviewer_phone : null,
        reviewer_email !== undefined ? reviewer_email : null,
        rating !== undefined ? rating : null,
        comment !== undefined ? comment : null,
        is_confirmed !== undefined ? (is_confirmed ? 1 : 0) : null,
        id
      ]
    );

    res.json({ success: true, message: "Review updated successfully." });
  } catch (err) {
    console.error("Failed to update customer review:", err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/customer-reviews/:id — Permanently delete a customer review
router.delete("/customer-reviews/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM customer_reviews WHERE id = ?", [id]);
    res.json({ success: true, message: "Review deleted successfully." });
  } catch (err) {
    console.error("Failed to delete customer review:", err);
    res.status(500).json({ error: err.message });
  }
});


// DELETE /api/admin/reviews/:id
router.delete("/reviews/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM property_reviews WHERE id = ?", [id]);
    
    // Log to activity logs
    await pool.query("INSERT INTO activity_logs (user_id, action, category) VALUES (null, 'Review deleted by Admin', 'System')");

    res.json({ message: "Review deleted successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/subscription-plans (Admin updates plan pricing)
router.put("/subscription-plans", async (req, res) => {
  try {
    const { plans } = req.body;
    if (!Array.isArray(plans)) {
      return res.status(400).json({ message: "Invalid payload format. Expected array of plans." });
    }

    for (const plan of plans) {
      const featuresJson = Array.isArray(plan.features) 
        ? JSON.stringify(plan.features) 
        : (plan.features || null);

      const listingSlots = Number(plan.listing_slots ?? (plan.plan_type === 'listing_slots' ? plan.credits : 0));
      const enquiryTokens = Number(plan.enquiry_tokens ?? (plan.plan_type === 'enquiry_pack' ? plan.credits : 0));
      const isActive = plan.is_active !== undefined ? (plan.is_active ? 1 : 0) : 1;

      if (plan.id) {
        await pool.query(
          `UPDATE subscription_plans 
           SET name = ?, price = ?, description = ?, discount = ?, features = ?, credits = ?, listing_slots = ?, enquiry_tokens = ?, plan_type = ?, is_active = ?
           WHERE id = ?`,
          [
            plan.name || "", 
            plan.price, 
            plan.description || "", 
            plan.discount || 0.00, 
            featuresJson, 
            plan.credits || (enquiryTokens || 10), 
            listingSlots, 
            enquiryTokens, 
            plan.plan_type || 'combo', 
            isActive,
            plan.id
          ]
        );
      } else {
        await pool.query(
          `INSERT INTO subscription_plans (plan_id, name, role, plan_type, credits, listing_slots, enquiry_tokens, duration_months, price, description, discount, features, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            plan.plan_id || null, 
            plan.name || "", 
            plan.role, 
            plan.plan_type || 'combo', 
            plan.credits || (enquiryTokens || 10), 
            listingSlots, 
            enquiryTokens, 
            plan.duration_months || 0, 
            plan.price, 
            plan.description || "", 
            plan.discount || 0.00, 
            featuresJson,
            isActive
          ]
        );
      }
    }

    // Log activity
    await pool.query("INSERT INTO activity_logs (user_id, action, category) VALUES (null, 'Token & slot plans updated by Admin', 'System')");

    res.json({ success: true, message: "Subscription plans updated successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/subscription-plans/:id (Admin deletes individual plan)
router.delete("/subscription-plans/:id", async (req, res) => {
  try {
    const planId = req.params.id;
    await pool.query("DELETE FROM subscription_plans WHERE id = ? OR plan_id = ?", [planId, planId]);
    await pool.query(
      "INSERT INTO activity_logs (user_id, action, category) VALUES (null, ?, 'System')",
      [`Admin deleted subscription plan id/key: ${planId}`]
    );
    res.json({ success: true, message: "Subscription plan deleted successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/subscription-plans/:id/toggle (Toggle individual plan active state)
router.put("/subscription-plans/:id/toggle", async (req, res) => {
  try {
    const planId = req.params.id;
    const [rows] = await pool.query(
      "SELECT id, plan_id, name, is_active, role FROM subscription_plans WHERE id = ? OR plan_id = ?",
      [planId, planId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Plan not found." });
    }

    const currentStatus = rows[0].is_active !== 0;
    const nextStatus = currentStatus ? 0 : 1;

    await pool.query("UPDATE subscription_plans SET is_active = ? WHERE id = ?", [nextStatus, rows[0].id]);
    await pool.query(
      "INSERT INTO activity_logs (user_id, action, category) VALUES (null, ?, 'System')",
      [`Admin ${nextStatus ? "enabled" : "disabled"} subscription plan: ${rows[0].name || rows[0].plan_id}`]
    );

    res.json({
      success: true,
      plan_id: rows[0].plan_id,
      id: rows[0].id,
      is_active: nextStatus,
      message: `Plan '${rows[0].name || rows[0].plan_id}' is now ${nextStatus ? "Enabled" : "Disabled"}.`
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/subscription-plans/boss/toggle-all (Bulk toggle all Boss builder plans)
router.put("/subscription-plans/boss/toggle-all", async (req, res) => {
  try {
    const { enable } = req.body;
    const nextStatus = enable ? 1 : 0;

    await pool.query("UPDATE subscription_plans SET is_active = ? WHERE role = 'builder'", [nextStatus]);
    await pool.query(
      "INSERT INTO activity_logs (user_id, action, category) VALUES (null, ?, 'System')",
      [`Admin ${enable ? "enabled" : "disabled"} all Boss Builder subscription plans`]
    );

    res.json({
      success: true,
      is_active: nextStatus,
      message: `All Boss Builder plans have been ${enable ? "Enabled" : "Disabled"}.`
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/role-switches (Admin reviews upgrade requests)
// GET /api/admin/notifications
router.get("/notifications", async (req, res) => {
  try {
    // 1. Fetch recent user registrations (last 5)
    const [users] = await pool.query(
      "SELECT id, name, email, phone, created_at FROM users ORDER BY created_at DESC LIMIT 5"
    );
    const userNotifications = users.map(u => ({
      id: `user-${u.id}`,
      type: "Registration",
      title: "New User Registration",
      message: `${u.name} registered as a buyer/user.`,
      time: u.created_at,
      link: `/admin/users/${u.id}`
    }));

    // 2. Fetch properties activated under Admin contact (last 5)
    const [properties] = await pool.query(
      `SELECT p.id, p.title, p.created_at, u.name AS owner_name 
       FROM properties p 
       JOIN users u ON p.owner_id = u.id 
       WHERE p.use_admin_contact = 1 AND p.status = 'Active' 
       ORDER BY p.created_at DESC LIMIT 5`
    );
    const propertyNotifications = properties.map(p => ({
      id: `prop-${p.id}`,
      type: "Activation",
      title: "Admin Contact Activation",
      message: `Property "${p.title}" activated under Admin contact fallback by ${p.owner_name}.`,
      time: p.created_at,
      link: `/admin/properties/${p.id}`
    }));

    // 3. Fetch pending role switch requests
    const [roleSwitches] = await pool.query(
      `SELECT r.id, r.requested_role, r.created_at, u.name AS user_name 
       FROM role_switch_requests r 
       JOIN users u ON r.user_id = u.id 
       WHERE r.status = 'Pending' 
       ORDER BY r.created_at DESC LIMIT 5`
    );
    const switchNotifications = roleSwitches.map(r => ({
      id: `switch-${r.id}`,
      type: "RoleUpgrade",
      title: "Pending Role Switch",
      message: `${r.user_name} requested role switch to ${r.requested_role}.`,
      time: r.created_at,
      link: `/admin/role-upgrades`
    }));

    // 4. Fetch recent profile self-deletions from activity_logs (last 5)
    const [deletions] = await pool.query(
      `SELECT id, action, created_at FROM activity_logs 
       WHERE user_id IS NULL AND action LIKE '%self-deleted their account%' 
       ORDER BY created_at DESC LIMIT 5`
    );
    const deletionNotifications = deletions.map(d => ({
      id: `deletion-${d.id}`,
      type: "Deletion",
      title: "Account Self-Deletion",
      message: d.action,
      time: d.created_at,
      link: null
    }));

    // Combine and sort by time desc
    const allNotifications = [
      ...userNotifications,
      ...propertyNotifications,
      ...switchNotifications,
      ...deletionNotifications
    ].sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

    res.json(allNotifications.slice(0, 10)); // return top 10 notifications
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch admin notifications" });
  }
});

router.get("/role-switches", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT rs.id, rs.requested_role, rs.status, rs.created_at,
             u.id as user_id, u.name as user_name, u.email as user_email, u.phone as user_phone
      FROM role_switch_requests rs
      JOIN users u ON rs.user_id = u.id
      ORDER BY rs.created_at DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/role-switches/:id/approve
router.put("/role-switches/:id/approve", async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { id } = req.params;
    await conn.beginTransaction();

    const [requestRows] = await conn.query(
      "SELECT user_id, requested_role FROM role_switch_requests WHERE id = ?",
      [id]
    );
    if (requestRows.length === 0) {
      return res.status(404).json({ message: "Request not found." });
    }
    const { user_id, requested_role } = requestRows[0];

    // Fetch global default trial days setting value based on role
    const finalRole = String(requested_role || "").toLowerCase();
    const settingKey = finalRole === "agency" ? "default_trial_days_agency" : (finalRole === "broker" ? "default_trial_days_broker" : "default_trial_days");
    const [[daysRow]] = await conn.query("SELECT `value` FROM settings WHERE `key` = ?", [settingKey]);
    const defaultDays = daysRow ? parseInt(daysRow.value, 10) : (finalRole === "agency" ? 3 : 5);

    // Update user role and initialize trial
    await conn.query("UPDATE users SET role = ?, trial_ends_at = DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? DAY) WHERE id = ?", [finalRole, defaultDays, user_id]);
    
    // Update request status
    await conn.query("UPDATE role_switch_requests SET status = 'Approved' WHERE id = ?", [id]);

    // Send user-facing notification
    const notificationMessage = `Your role switch request has been approved! Your account role is now upgraded to ${requested_role}.`;
    await conn.query(
      "INSERT INTO notifications (user_id, sender_id, type, message) VALUES (?, null, 'RoleUpgrade', ?)",
      [user_id, notificationMessage]
    );

    // Log activity
    const action = `Role switch request approved for user ID #${user_id}. New Role: ${requested_role}`;
    await conn.query("INSERT INTO activity_logs (user_id, action, category) VALUES (null, ?, 'Users')", [action]);

    await conn.commit();
    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// PUT /api/admin/role-switches/:id/reject
router.put("/role-switches/:id/reject", async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { id } = req.params;
    await conn.beginTransaction();

    const [requestRows] = await conn.query(
      "SELECT user_id, requested_role FROM role_switch_requests WHERE id = ?",
      [id]
    );
    if (requestRows.length > 0) {
      const { user_id, requested_role } = requestRows[0];
      await conn.query("UPDATE role_switch_requests SET status = 'Rejected' WHERE id = ?", [id]);
      
      const notificationMessage = `Your role switch request to ${requested_role} was declined by the administrator.`;
      await conn.query(
        "INSERT INTO notifications (user_id, sender_id, type, message) VALUES (?, null, 'RoleUpgrade', ?)",
        [user_id, notificationMessage]
      );
    }

    await conn.commit();
    res.json({ success: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// GET /api/admin/subscription-stats
router.get("/subscription-stats", async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT role, COUNT(*) as active_subscribers 
      FROM users 
      WHERE subscription_status = 'active' 
      GROUP BY role
    `);
    const stats = { user: 0, owner: 0, broker: 0, agency: 0 };
    rows.forEach(r => {
      const roleKey = String(r.role || "").toLowerCase();
      if (stats[roleKey] !== undefined) {
        stats[roleKey] = r.active_subscribers;
      }
    });
    res.json(stats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/database/export
router.get("/database/export", checkAdminSession, (req, res) => {
  try {
    const host = process.env.DB_HOST || "localhost";
    const port = process.env.DB_PORT || "3306";
    const user = process.env.DB_USER || "root";
    const password = process.env.DB_PASSWORD || "";
    const database = process.env.DB_NAME || "realastate_sparrow";

    const xamppDumpPath = "C:\\xampp\\mysql\\bin\\mysqldump.exe";
    const dumpTool = fs.existsSync(xamppDumpPath) ? xamppDumpPath : "mysqldump";

    const args = [
      `-h`, host,
      `--port=${port}`,
      `-u`, user,
    ];
    if (password) {
      args.push(`-p${password}`);
    }
    args.push(database);

    console.log(`Starting database export using ${dumpTool} for ${database}...`);

    const dumpProcess = spawn(dumpTool, args);

    res.setHeader("Content-Disposition", `attachment; filename="${database}_backup_${Date.now()}.sql"`);
    res.setHeader("Content-Type", "application/sql");

    dumpProcess.stdout.pipe(res);

    let errorOutput = "";
    dumpProcess.stderr.on("data", (data) => {
      errorOutput += data.toString();
    });

    dumpProcess.on("close", (code) => {
      if (code !== 0) {
        console.error(`Database export failed with code ${code}: ${errorOutput}`);
        if (!res.headersSent) {
          res.status(500).json({ error: "Failed to generate database dump: " + errorOutput });
        }
      } else {
        console.log("Database export completed successfully.");
      }
    });
  } catch (err) {
    console.error("Database export error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message });
    }
  }
});

// POST /api/admin/top-locations (Admin Protected)
router.post("/top-locations", upload.single("image"), async (req, res) => {
  try {
    const { name, state } = req.body;
    if (!name) {
      return res.status(400).json({ message: "Location name is required." });
    }
    let imageUrl = "";
    if (req.file) {
      imageUrl = `/uploads/${req.file.filename}`;
    } else if (req.body.imageUrl) {
      imageUrl = req.body.imageUrl;
    } else {
      return res.status(400).json({ message: "Image file or imageUrl is required." });
    }
    const finalState = state && state.trim() ? state.trim() : "Kerala";
    await pool.query("INSERT INTO top_locations (name, state, image_url) VALUES (?, ?, ?)", [name, finalState, imageUrl]);
    res.json({ success: true, message: "Location added successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/top-locations/:id (Admin Protected)
router.put("/top-locations/:id", upload.single("image"), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, state } = req.body;
    
    const [[existing]] = await pool.query("SELECT * FROM top_locations WHERE id = ?", [id]);
    if (!existing) {
      return res.status(404).json({ message: "Location not found." });
    }
    
    let imageUrl = existing.image_url;
    if (req.file) {
      imageUrl = `/uploads/${req.file.filename}`;
      // Clean up the old image file if it is different
      if (existing.image_url && existing.image_url !== imageUrl) {
        await deleteUploadedFile(existing.image_url);
      }
    }
    
    await pool.query(
      "UPDATE top_locations SET name = COALESCE(?, name), state = COALESCE(?, state), image_url = ? WHERE id = ?",
      [name || null, state || null, imageUrl, id]
    );
    res.json({ success: true, message: "Location updated successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/top-locations/:id (Admin Protected)
router.delete("/top-locations/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [[existing]] = await pool.query("SELECT image_url FROM top_locations WHERE id = ?", [id]);
    
    await pool.query("DELETE FROM top_locations WHERE id = ?", [id]);
    
    if (existing && existing.image_url) {
      await deleteUploadedFile(existing.image_url);
    }
    
    res.json({ success: true, message: "Location deleted successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/property-types (Public / Admin)
router.get("/property-types", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM property_types ORDER BY sort_order ASC, id ASC");
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/property-types (Admin Protected)
router.post("/property-types", upload.single("icon"), async (req, res) => {
  try {
    const { name, category, for_sale, for_rent, show_pc_header, show_mobile_header, icon_url } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Property type name is required." });
    }
    const cleanName = name.trim();
    const cleanCategory = ["Residential", "Commercial", "Both"].includes(category) ? category : "Residential";
    const forSaleVal = for_sale === false || for_sale === "false" || for_sale === 0 || for_sale === "0" ? 0 : 1;
    const forRentVal = for_rent === false || for_rent === "false" || for_rent === 0 || for_rent === "0" ? 0 : 1;
    const showPcVal = show_pc_header === true || show_pc_header === "true" || show_pc_header === 1 || show_pc_header === "1" ? 1 : 0;
    const showMobileVal = show_mobile_header === true || show_mobile_header === "true" || show_mobile_header === 1 || show_mobile_header === "1" ? 1 : 0;

    let finalIcon = "/images/villa.svg";
    if (req.file) {
      finalIcon = `/uploads/${req.file.filename}`;
    } else if (icon_url && icon_url.trim()) {
      finalIcon = icon_url.trim();
    }

    // Check if duplicate
    const [[existing]] = await pool.query("SELECT id FROM property_types WHERE LOWER(name) = LOWER(?)", [cleanName]);
    if (existing) {
      return res.status(400).json({ message: "Property type with this name already exists." });
    }

    const [result] = await pool.query(
      "INSERT INTO property_types (name, category, icon_url, show_pc_header, show_mobile_header, for_sale, for_rent) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [cleanName, cleanCategory, finalIcon, showPcVal, showMobileVal, forSaleVal, forRentVal]
    );

    res.json({
      success: true,
      message: "Property type added successfully.",
      id: result.insertId,
      name: cleanName,
      category: cleanCategory,
      icon_url: finalIcon,
      show_pc_header: showPcVal,
      show_mobile_header: showMobileVal,
      for_sale: forSaleVal,
      for_rent: forRentVal
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/property-types/reorder (Admin Protected)
router.put("/property-types/reorder", async (req, res) => {
  try {
    const { order, items } = req.body;
    const orderList = Array.isArray(order) ? order : (Array.isArray(items) ? items.map(i => i.id) : []);
    if (!orderList || orderList.length === 0) {
      return res.status(400).json({ message: "Order list is required." });
    }

    for (let i = 0; i < orderList.length; i++) {
      const typeId = orderList[i];
      await pool.query("UPDATE property_types SET sort_order = ? WHERE id = ?", [i + 1, typeId]);
    }

    res.json({ success: true, message: "Property types reordered successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/property-types/:id (Admin Protected)
router.put("/property-types/:id", upload.single("icon"), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, category, for_sale, for_rent, show_pc_header, show_mobile_header, icon_url } = req.body;
    const [[existing]] = await pool.query("SELECT * FROM property_types WHERE id = ?", [id]);
    if (!existing) {
      return res.status(404).json({ message: "Property type not found." });
    }

    const updatedName = name && name.trim() ? name.trim() : existing.name;
    const updatedCategory = category && ["Residential", "Commercial", "Both"].includes(category) ? category : existing.category;
    const updatedForSale = for_sale !== undefined ? (for_sale === true || for_sale === "true" || for_sale === 1 || for_sale === "1" ? 1 : 0) : existing.for_sale;
    const updatedForRent = for_rent !== undefined ? (for_rent === true || for_rent === "true" || for_rent === 1 || for_rent === "1" ? 1 : 0) : existing.for_rent;
    const updatedShowPc = show_pc_header !== undefined ? (show_pc_header === true || show_pc_header === "true" || show_pc_header === 1 || show_pc_header === "1" ? 1 : 0) : existing.show_pc_header;
    const updatedShowMobile = show_mobile_header !== undefined ? (show_mobile_header === true || show_mobile_header === "true" || show_mobile_header === 1 || show_mobile_header === "1" ? 1 : 0) : existing.show_mobile_header;

    let updatedIcon = existing.icon_url;
    if (req.file) {
      updatedIcon = `/uploads/${req.file.filename}`;
    } else if (icon_url !== undefined && icon_url !== null) {
      updatedIcon = icon_url.trim();
    }

    await pool.query(
      "UPDATE property_types SET name = ?, category = ?, icon_url = ?, show_pc_header = ?, show_mobile_header = ?, for_sale = ?, for_rent = ? WHERE id = ?",
      [updatedName, updatedCategory, updatedIcon, updatedShowPc, updatedShowMobile, updatedForSale, updatedForRent, id]
    );

    res.json({
      success: true,
      message: "Property type updated successfully.",
      propertyType: {
        id: Number(id),
        name: updatedName,
        category: updatedCategory,
        icon_url: updatedIcon,
        show_pc_header: updatedShowPc,
        show_mobile_header: updatedShowMobile,
        for_sale: updatedForSale,
        for_rent: updatedForRent
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/property-types/:id (Admin Protected)
router.delete("/property-types/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM property_types WHERE id = ?", [id]);
    res.json({ success: true, message: "Property type deleted successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/service-enquiries (Admin Protected)
router.get("/service-enquiries", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM service_enquiries ORDER BY id DESC");
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/service-enquiries/:id/status (Admin Protected)
router.patch("/service-enquiries/:id/status", async (req, res) => {
  try {
    const { status } = req.body;
    await pool.query("UPDATE service_enquiries SET status = ? WHERE id = ?", [status, req.params.id]);
    res.json({ success: true, message: "Status updated successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/service-enquiries/:id (Admin Protected)
router.delete("/service-enquiries/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM service_enquiries WHERE id = ?", [req.params.id]);
    res.json({ success: true, message: "Enquiry deleted successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/account-reports (Admin Protected - Shows all users who took packages, payments, slots, tokens, state filter)
router.get("/account-reports", async (req, res) => {
  try {
    const { state, search, planType } = req.query;

    // 1. Overall platform stats
    const [[{ total_amount_all_users }]] = await pool.query(
      "SELECT COALESCE(SUM(price_paid), 0) AS total_amount_all_users FROM credit_transactions WHERE price_paid > 0"
    );

    const [[{ total_paying_users }]] = await pool.query(
      "SELECT COUNT(DISTINCT user_id) AS total_paying_users FROM credit_transactions WHERE price_paid > 0"
    );

    const [[{ total_packages_taken }]] = await pool.query(
      "SELECT COUNT(*) AS total_packages_taken FROM credit_transactions WHERE transaction_type IN ('purchase', 'bonus') OR price_paid > 0"
    );

    // 2. Fetch users who took packages
    let query = `
      SELECT 
        u.id,
        u.name,
        u.email,
        u.phone,
        u.role,
        u.avatar_url,
        COALESCE(NULLIF(TRIM(u.state), ''), (SELECT p.state FROM properties p WHERE p.owner_id = u.id AND p.state IS NOT NULL AND p.state != '' LIMIT 1), 'Kerala') AS state,
        u.location,
        u.enquiry_credits_left,
        u.listing_slots_left,
        u.subscription_status,
        u.created_at,
        COALESCE(SUM(CASE WHEN ct.price_paid > 0 THEN ct.price_paid ELSE 0 END), 0) AS total_paid,
        COUNT(ct.id) AS total_transactions_count,
        MAX(ct.created_at) AS last_package_date
      FROM users u
      LEFT JOIN credit_transactions ct ON u.id = ct.user_id
      WHERE (
        ct.id IS NOT NULL 
        OR u.subscription_status = 'active'
        OR u.enquiry_credits_left > 0 
        OR u.listing_slots_left > 0
      )
    `;

    const params = [];

    if (state && state !== "All" && state !== "all") {
      query += ` AND (
        LOWER(COALESCE(NULLIF(TRIM(u.state), ''), (SELECT p2.state FROM properties p2 WHERE p2.owner_id = u.id AND p2.state IS NOT NULL AND p2.state != '' LIMIT 1), 'Kerala')) = LOWER(?)
        OR LOWER(u.location) LIKE LOWER(?)
      )`;
      params.push(state, `%${state}%`);
    }

    if (search && search.trim()) {
      query += ` AND (
        u.name LIKE ? OR 
        u.email LIKE ? OR 
        u.phone LIKE ?
      )`;
      const s = `%${search.trim()}%`;
      params.push(s, s, s);
    }

    query += `
      GROUP BY u.id
      ORDER BY total_paid DESC, last_package_date DESC, u.id DESC
    `;

    const [userRows] = await pool.query(query, params);

    // 3. For each user, fetch their package transaction history
    const userIds = userRows.map(u => u.id);
    let allTransactions = [];
    if (userIds.length > 0) {
      const [txRows] = await pool.query(
        `SELECT id, user_id, credit_type, transaction_type, amount_credits, balance_after, price_paid, payment_id, order_id, notes, created_at
         FROM credit_transactions
         WHERE user_id IN (?)
         ORDER BY created_at DESC, id DESC`,
        [userIds]
      );
      allTransactions = txRows;
    }

    const txByUser = {};
    for (const tx of allTransactions) {
      if (!txByUser[tx.user_id]) txByUser[tx.user_id] = [];
      txByUser[tx.user_id].push(tx);
    }

    const roleStarterMap = {
      buyer: "Starter Pack",
      user: "Starter Pack",
      owner: "Owner Starter",
      broker: "Broker Starter",
      agency: "Agency Starter",
    };

    let users = userRows.map(u => {
      const uTx = txByUser[u.id] || [];
      const socialTx = uTx.find(t => t.credit_type === "social_marketing" || /social/i.test(t.notes || ""));
      const purchaseTx = uTx.find(t => t.transaction_type === "purchase" || Number(t.price_paid) > 0);
      const bonusTx = uTx.find(t => t.transaction_type === "bonus");
      
      let planName = "";
      let latestPaymentId = null;
      let latestOrderId = null;

      if ((planType === "social" || planType === "social_media") && socialTx) {
        const match = (socialTx.notes || "").match(/\((.*?)\)/);
        planName = match ? match[1] : (socialTx.notes || "Social Media Publish");
        latestPaymentId = socialTx.payment_id;
        latestOrderId = socialTx.order_id;
      } else if (socialTx && !purchaseTx && !bonusTx) {
        const match = (socialTx.notes || "").match(/\((.*?)\)/);
        planName = match ? match[1] : (socialTx.notes || "Social Media Publish");
        latestPaymentId = socialTx.payment_id;
        latestOrderId = socialTx.order_id;
      } else if (purchaseTx) {
        const match = (purchaseTx.notes || "").match(/\((.*?)\)/);
        planName = match ? match[1] : (purchaseTx.notes || "Paid Package");
        latestPaymentId = purchaseTx.payment_id;
        latestOrderId = purchaseTx.order_id;
      } else if (bonusTx) {
        const match = (bonusTx.notes || "").match(/(?:Activated free\s+)?(.*?)(?:\s+\(|$)/i);
        planName = match && match[1] ? match[1].trim() : (bonusTx.notes || "Starter Pack");
      } else {
        const r = (u.role || "buyer").toLowerCase();
        planName = roleStarterMap[r] || "Starter Pack";
      }

      const totalPaidNum = Number(u.total_paid) || 0;
      const isPaid = totalPaidNum > 0 || !!purchaseTx || !!socialTx;

      return {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: (!u.role || u.role.toLowerCase() === "user") ? "Buyer" : u.role,
        avatar_url: u.avatar_url,
        state: u.state,
        location: u.location,
        enquiry_credits_left: Number(u.enquiry_credits_left || 0),
        listing_slots_left: Number(u.listing_slots_left || 0),
        subscription_status: u.subscription_status || "active",
        total_paid: totalPaidNum,
        is_paid: isPaid,
        plan_name: planName,
        latest_payment_id: latestPaymentId,
        latest_order_id: latestOrderId,
        last_package_date: u.last_package_date || u.created_at,
        created_at: u.created_at,
        transactions: uTx.map(t => ({
          id: t.id,
          credit_type: t.credit_type,
          transaction_type: t.transaction_type,
          amount_credits: t.amount_credits,
          balance_after: t.balance_after,
          price_paid: Number(t.price_paid || 0),
          payment_id: t.payment_id,
          order_id: t.order_id,
          notes: t.notes,
          created_at: t.created_at,
        })),
      };
    });

    if (planType === "paid") {
      users = users.filter(u => u.is_paid);
    } else if (planType === "starter") {
      users = users.filter(u => !u.is_paid);
    } else if (planType === "social" || planType === "social_media") {
      users = users.filter(u => 
        (u.transactions && u.transactions.some(t => t.credit_type === "social_marketing" || /social/i.test(t.notes || ""))) ||
        /social/i.test(u.plan_name || "")
      );
    }

    // Extract available states present among users
    const [stateRows] = await pool.query(
      `SELECT DISTINCT COALESCE(NULLIF(TRIM(u.state), ''), (SELECT p.state FROM properties p WHERE p.owner_id = u.id AND p.state IS NOT NULL AND p.state != '' LIMIT 1), 'Kerala') AS state
       FROM users u
       WHERE u.state IS NOT NULL OR u.id IN (SELECT owner_id FROM properties WHERE state IS NOT NULL)`
    );

    const foundStates = stateRows.map(r => r.state).filter(Boolean);
    const defaultPriorityStates = [
      "Kerala", "Karnataka", "Tamil Nadu", "Maharashtra", 
      "Andhra Pradesh", "Telangana", "Delhi", "Goa", "Gujarat"
    ];
    const allStatesSet = new Set([...foundStates, ...defaultPriorityStates]);
    const availableStates = Array.from(allStatesSet);

    const totalListingSlots = users.reduce((acc, u) => acc + u.listing_slots_left, 0);
    const totalEnquiryTokens = users.reduce((acc, u) => acc + u.enquiry_credits_left, 0);

    res.json({
      users,
      summary: {
        totalAmountPaidAllUsers: Number(total_amount_all_users) || 0,
        totalPayingUsers: Number(total_paying_users) || 0,
        totalPackagesTaken: Number(total_packages_taken) || 0,
        totalListingSlots,
        totalEnquiryTokens,
        filteredUsersCount: users.length,
      },
      availableStates,
    });
  } catch (err) {
    console.error("[ACCOUNT REPORTS ERROR]", err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/sync-live-frontend (Admin Protected)
router.post("/sync-live-frontend", checkAdminSession, async (req, res) => {
  try {
    const { syncFrontendToLive } = await import("../index.js");
    const result = syncFrontendToLive();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/push-notifications/status
router.get("/push-notifications/status", checkAdminSession, async (req, res) => {
  try {
    await ensureFirebaseAdminInitialized();
    const details = getFirebaseAdminDetails();
    let totalTokens = 0;
    let totalSent = 0;
    try {
      const [countRows] = await pool.query("SELECT COUNT(*) AS totalTokens FROM user_fcm_tokens");
      totalTokens = countRows?.[0]?.totalTokens || 0;
    } catch (_e) {}
    try {
      const [sentRows] = await pool.query("SELECT COUNT(*) AS totalSent FROM push_notifications WHERE status = 'sent'");
      totalSent = sentRows?.[0]?.totalSent || 0;
    } catch (_e) {}

    res.json({
      ...details,
      registeredTokens: totalTokens,
      totalNotificationsSent: totalSent
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/push-notifications/service-account
router.post("/push-notifications/service-account", checkAdminSession, async (req, res) => {
  try {
    const { serviceAccountJson } = req.body;
    if (!serviceAccountJson) {
      return res.status(400).json({ error: "Service account JSON is required." });
    }
    const result = await setFirebaseServiceAccount(serviceAccountJson);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || "Failed to configure service account." });
  }
});

// GET /api/admin/push-notifications/logs
router.get("/push-notifications/logs", checkAdminSession, async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT * FROM push_notifications ORDER BY created_at DESC LIMIT 100"
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/push-notifications/logs/:id
router.delete("/push-notifications/logs/:id", checkAdminSession, async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query("DELETE FROM push_notifications WHERE id = ?", [id]);
    res.json({ success: true, message: `Notification log #${id} deleted.` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/push-notifications/logs (Clear all logs)
router.delete("/push-notifications/logs", checkAdminSession, async (req, res) => {
  try {
    await pool.query("DELETE FROM push_notifications");
    res.json({ success: true, message: "All notification logs cleared." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/push-notifications/send
router.post("/push-notifications/send", checkAdminSession, async (req, res) => {
  try {
    const { title, body, imageUrl, clickAction, targetType, targetTopic, district } = req.body;

    if (!title || !body) {
      return res.status(400).json({ error: "Title and body are required." });
    }

    let finalTopic = "all_users";
    if (targetType === "district" && district) {
      finalTopic = districtToTopic(district);
    } else if (targetType === "topic" && targetTopic) {
      finalTopic = targetTopic.trim();
    } else if (targetType === "all") {
      finalTopic = "all_users";
    }

    const result = await sendNotificationToTopic({
      topic: finalTopic,
      title,
      body,
      imageUrl: imageUrl || null,
      clickAction: clickAction || "https://airaproperties.in",
      data: {
        title,
        body,
        targetTopic: finalTopic,
        url: clickAction || "https://airaproperties.in"
      },
      actions: [
        { action: "view", title: "View Property" },
        { action: "dismiss", title: "Dismiss" }
      ]
    });

    res.json({
      success: result.success,
      messageId: result.messageId,
      error: result.error,
      topic: finalTopic
    });
  } catch (err) {
    console.error("[ADMIN PUSH SEND ERROR]", err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/push-notifications/register-admin-token
router.post("/push-notifications/register-admin-token", checkAdminSession, async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ error: "FCM token is required." });
    }

    await pool.query(
      `INSERT INTO user_fcm_tokens (token, is_admin, role, last_seen_at)
       VALUES (?, 1, 'admin', NOW())
       ON DUPLICATE KEY UPDATE 
         is_admin = 1,
         role = 'admin',
         last_seen_at = NOW()`,
      [token]
    );

    // Subscribe admin token to dedicated topic
    const { subscribeTokenToTopic } = await import("../utils/firebaseAdmin.js");
    subscribeTokenToTopic(token, "admin_alerts").catch(() => {});

    res.json({ success: true, message: "Admin device token successfully registered for instant alerts." });
  } catch (err) {
    console.error("[REGISTER ADMIN TOKEN ERROR]", err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/push-notifications/test-admin-alert
router.post("/push-notifications/test-admin-alert", checkAdminSession, async (req, res) => {
  try {
    const result = await sendAdminPushNotification({
      title: "🔔 Admin Instant Alert Test",
      body: "Admin Push Notification verified! You will receive push notifications when users register, start a payment, or purchase a subscription or Marketing Package.",
      clickAction: "https://airaproperties.in/admin"
    });
    res.json(result);
  } catch (err) {
    console.error("[TEST ADMIN ALERT ERROR]", err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
