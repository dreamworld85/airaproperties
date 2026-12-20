import { Router } from "express";
import { pool } from "../db.js";
import { isAdminRequest } from "../middleware/adminAuth.js";
import { requireAuth, optionalAuth } from "../middleware/auth.js";
import { upload, optimizeImages } from "../middleware/upload.js";
import { checkUserAccess } from "../utils/access.js";
import { deleteUploadedFile } from "../utils/fileHelper.js";
import { sendPropertySubmissionNotification } from "../utils/firebaseAdmin.js";
import fs from "fs/promises";
import path from "path";

const router = Router();

export function normalizeFurnishing(val) {
  if (!val) return "Unfurnished";
  const s = String(val).toLowerCase().trim();
  if (s === "full" || s === "fully furnished" || s === "furnished") return "Fully Furnished";
  if (s === "semi" || s === "semi-furnished") return "Semi-Furnished";
  if (s === "none" || s === "unfurnished") return "Unfurnished";
  return val;
}

export function parseRoomCount(val) {
  if (val === null || val === undefined || val === "") return 0;
  if (typeof val === "number") return Math.max(0, Math.round(val));
  const digits = String(val).replace(/[^0-9]/g, "");
  return digits ? parseInt(digits, 10) : 0;
}

function toPublicProperty(row, media = [], isSaved = false) {
  // Determine standard listing role from current live user_role if it exists, otherwise fall back to row.listing_role
  let liveRole = row.user_role || row.listing_role;
  if (liveRole) {
    const lower = liveRole.toLowerCase();
    liveRole = lower === "broker" ? "Broker" : (lower === "agency" ? "Agency" : "Owner");
  } else {
    liveRole = "Owner";
  }

  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    propertyType: row.property_type,
    purpose: row.purpose,
    price: Number(row.price),
    areaSqft: row.area_sqft,
    areaUnit: row.area_unit || null,
    landArea: row.land_area || null,
    buildingArea: row.building_area || null,
    address: row.address,
    state: row.state || "Kerala",
    district: row.district,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    furnishing: row.furnishing,
    facing: row.facing,
    landType: row.land_type || null,
    propertyAge: row.property_age,
    description: row.description,
    listingRole: liveRole,
    status: row.status,
    views: row.views,
    images: media.filter((m) => m.media_type === "image").map((m) => m.url),
    videos: media.filter((m) => m.media_type === "video").map((m) => m.url),
    youtubeUrl: row.youtube_url,
    createdAt: row.created_at,
    isSaved,
    contactNumber: row.contact_number || row.user_phone || null,
    whatsappNumber: row.whatsapp_number || row.user_whatsapp || null,
    ownerName: row.owner_name || row.uploader_name || null,
    ownerPhone: row.user_phone || row.contact_number || null,
    ownerWhatsapp: row.user_whatsapp || row.whatsapp_number || null,
    userPhone: row.user_phone || row.contact_number || null,
    userWhatsapp: row.user_whatsapp || row.whatsapp_number || null,
    ownerAvatarUrl: row.owner_avatar_url || null,
    brokerName: row.broker_name,
    agencyName: row.agency_name,
    agencyLogoUrl: row.agency_logo_url,
    useAdminContact: row.use_admin_contact === 1,
    isFeatured: row.is_featured === 1,
    isBrokerPersonalProperty: row.is_broker_personal_property === 1,
    isPriceNegotiable: row.is_price_negotiable === 1,
    latitude: row.latitude,
    longitude: row.longitude,
  };
}

async function fetchMediaByPropertyIds(ids) {
  if (ids.length === 0) return {};
  const [rows] = await pool.query(
    `SELECT * FROM property_media WHERE property_id IN (?) ORDER BY sort_order ASC`,
    [ids]
  );
  const byProperty = {};
  for (const row of rows) {
    (byProperty[row.property_id] ||= []).push(row);
  }
  return byProperty;
}

// GET /api/properties?district=Wayanad&propertyType=House&status=Active&ownerId=3&search=John
// Public browse — only returns Active listings unless overridden.
// Performs JOIN with users table to fetch live user role dynamically.
router.get("/", optionalAuth, async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    const { state, district, propertyType, purpose, status, ownerId, search } = req.query;
    const clauses = [];
    const params = [];

    // Older listings marked Sold before the status column allowed 'Sold' were stored with an
    // empty status (''); they are treated as Sold everywhere on the public site.
    if (status === "All") {
      // no status filter
    } else if (status === "Sold") {
      clauses.push("(p.status = 'Sold' OR p.status = '')");
    } else if (status && status !== "Active") {
      clauses.push("p.status = ?");
      params.push(status);
    } else {
      // Default public browse includes both Active and Sold listings
      clauses.push("p.status IN ('Active', 'Sold', '')");
    }

    const searchDigits = search ? String(search).trim().replace(/\D/g, "") : "";
    const isPhoneSearch = searchDigits.length >= 6;

    if (state && !isPhoneSearch) { clauses.push("p.state = ?"); params.push(state); }
    if (district && !isPhoneSearch) { clauses.push("p.district = ?"); params.push(district); }
    if (propertyType && !isPhoneSearch) {
      const rawTypes = (Array.isArray(propertyType) ? propertyType : String(propertyType).split(","))
        .map(t => t.trim())
        .filter(Boolean);
      
      const types = [];
      for (const t of rawTypes) {
        if (t === "Land") {
          types.push("Plot / Land", "Land");
        } else if (t === "House") {
          types.push("Independent House / Villa", "Builder Floor", "House");
        } else if (t === "Villa") {
          types.push("Independent House / Villa", "Farmhouse", "Villa");
        } else if (t === "Apartment") {
          types.push("Apartment", "1 RK / Studio Apartment", "Serviced Apartment");
        } else if (t === "Commercial Space") {
          types.push("Office Space", "Retail Shop", "Warehouse", "Co-working Space", "Commercial Space");
        } else {
          types.push(t);
        }
      }

      if (types.length > 0) {
        clauses.push(`p.property_type IN (${types.map(() => "?").join(",")})`);
        params.push(...types);
      }
    }
    if (purpose && !isPhoneSearch) { clauses.push("p.purpose = ?"); params.push(purpose); }
    if (ownerId) { clauses.push("p.owner_id = ?"); params.push(ownerId); }
    
    if (search) {
      const searchTrimmed = String(search).trim();
      const searchWild = `%${searchTrimmed}%`;

      let phoneClause = "";
      const phoneParams = [];

      if (isPhoneSearch) {
        const last10Digits = searchDigits.length > 10 ? searchDigits.slice(-10) : searchDigits;
        const digitWild = `%${last10Digits}%`;
        const fullDigitWild = `%${searchDigits}%`;

        phoneClause = ` OR u.phone LIKE ? OR u.whatsapp_number LIKE ? OR p.contact_number LIKE ? OR p.whatsapp_number LIKE ?
          OR REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(u.phone, ''), ' ', ''), '-', ''), '+91', ''), '+', '') LIKE ?
          OR REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(u.phone, ''), ' ', ''), '-', ''), '+91', ''), '+', '') LIKE ?
          OR REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(u.whatsapp_number, ''), ' ', ''), '-', ''), '+91', ''), '+', '') LIKE ?
          OR REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(u.whatsapp_number, ''), ' ', ''), '-', ''), '+91', ''), '+', '') LIKE ?
          OR REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(p.contact_number, ''), ' ', ''), '-', ''), '+91', ''), '+', '') LIKE ?
          OR REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(p.contact_number, ''), ' ', ''), '-', ''), '+91', ''), '+', '') LIKE ?
          OR REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(p.whatsapp_number, ''), ' ', ''), '-', ''), '+91', ''), '+', '') LIKE ?
          OR REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(p.whatsapp_number, ''), ' ', ''), '-', ''), '+91', ''), '+', '') LIKE ?
          OR p.owner_id IN (
            SELECT id FROM users 
            WHERE phone LIKE ? OR whatsapp_number LIKE ?
               OR phone LIKE ? OR whatsapp_number LIKE ?
               OR REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(phone, ''), ' ', ''), '-', ''), '+91', ''), '+', '') LIKE ?
               OR REPLACE(REPLACE(REPLACE(REPLACE(COALESCE(whatsapp_number, ''), ' ', ''), '-', ''), '+91', ''), '+', '') LIKE ?
          )`;

        phoneParams.push(
          digitWild, digitWild, digitWild, digitWild,
          digitWild, fullDigitWild,
          digitWild, fullDigitWild,
          digitWild, fullDigitWild,
          digitWild, fullDigitWild,
          digitWild, digitWild,
          fullDigitWild, fullDigitWild,
          digitWild, digitWild
        );
      }

      clauses.push(
        `(p.title LIKE ? OR p.address LIKE ? OR p.district LIKE ? OR p.state LIKE ? OR p.description LIKE ? OR u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR u.whatsapp_number LIKE ? OR p.contact_number LIKE ? OR p.whatsapp_number LIKE ?${phoneClause})`
      );
      params.push(
        searchWild, searchWild, searchWild, searchWild, searchWild,
        searchWild, searchWild, searchWild, searchWild, searchWild, searchWild,
        ...phoneParams
      );
    }

    const [rows] = await pool.query(
      `SELECT p.*, 
              u.role AS user_role, 
              u.name AS uploader_name, 
              u.phone AS user_phone, 
              u.whatsapp_number AS user_whatsapp 
       FROM properties p
       JOIN users u ON u.id = p.owner_id
       WHERE ${clauses.join(" AND ")} ORDER BY p.created_at DESC LIMIT 50`,
      params
    );
    const mediaByProperty = await fetchMediaByPropertyIds(rows.map((r) => r.id));

    let savedIds = new Set();
    if (req.userId) {
      const [savedRows] = await pool.query(
        "SELECT property_id FROM saved_properties WHERE user_id = ?",
        [req.userId]
      );
      savedIds = new Set(savedRows.map((r) => r.property_id));
    }

    let ratingsMap = {};
    if (rows.length > 0) {
      const [ratingRows] = await pool.query(
        `SELECT property_id, COALESCE(AVG(rating), 0) AS avgRating, COUNT(*) AS ratingCount 
         FROM property_reviews 
         WHERE property_id IN (${rows.map(r => r.id).join(",")}) 
         GROUP BY property_id`
      );
      ratingRows.forEach(row => {
        ratingsMap[row.property_id] = {
          avgRating: Number(row.avgRating) || 0,
          ratingCount: Number(row.ratingCount) || 0
        };
      });
    }

    let isFreeGranted = false;
    let unlockedPropertyIds = new Set();
    if (req.userId) {
      const accessCheck = await checkUserAccess(req.userId);
      isFreeGranted = accessCheck.isFreeGranted;

      const [clicks] = await pool.query(
        "SELECT property_id FROM contact_clicks WHERE user_id = ?",
        [req.userId]
      );
      unlockedPropertyIds = new Set(clicks.map(c => c.property_id));
    }

    const [[adminContactRow]] = await pool.query("SELECT `value` FROM settings WHERE `key` = 'admin_contact_number'");
    const adminContactNumber = adminContactRow ? adminContactRow.value : "+91 94460 12345";

    res.json(rows.map((r) => {
      const stats = ratingsMap[r.id] || { avgRating: 0, ratingCount: 0 };
      const isUnlocked = unlockedPropertyIds.has(r.id);
      const hasContactAccess = isFreeGranted || r.owner_id === req.userId || isUnlocked;
      const publicProp = toPublicProperty(r, mediaByProperty[r.id] || [], savedIds.has(r.id));
      if (r.use_admin_contact === 1) {
        publicProp.contactNumber = adminContactNumber;
        publicProp.whatsappNumber = adminContactNumber;
      } else {
        if (!hasContactAccess) {
          publicProp.contactNumber = "+91 XXXXX XXXXX";
          publicProp.whatsappNumber = "+91 XXXXX XXXXX";
        }
      }
      return {
        ...publicProp,
        avgRating: stats.avgRating,
        ratingCount: stats.ratingCount,
      };
    }));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch properties" });
  }
});

// GET /api/properties/featured-status — get featured details & eligibility
router.get("/featured-status", requireAuth, async (req, res) => {
  try {
    // 1. Get user subscription status
    const [[userRow]] = await pool.query(
      "SELECT role, subscription_status FROM users WHERE id = ?",
      [req.userId]
    );
    const isSubscribed = userRow ? userRow.subscription_status === "active" : false;

    // 2. Count current featured properties
    const [[countRow]] = await pool.query(
      "SELECT COUNT(*) AS count FROM properties WHERE owner_id = ? AND is_featured = 1",
      [req.userId]
    );
    const featuredCount = countRow ? countRow.count : 0;

    // 3. Fetch settings for featured price and text
    const [[priceRow]] = await pool.query("SELECT `value` FROM settings WHERE `key` = 'featured_price'");
    const [[textRow]] = await pool.query("SELECT `value` FROM settings WHERE `key` = 'featured_text'");
    
    const featuredPrice = priceRow ? Number(priceRow.value) : 299;
    const featuredText = textRow ? textRow.value : "Pin your listing to the top of home feed and search results to get up to 10x more leads.";

    const isEligibleForFree = isSubscribed && (featuredCount < 4);

    res.json({
      isSubscribed,
      featuredCount,
      freeFeaturedLimit: 4,
      featuredPrice,
      featuredText,
      isEligibleForFree
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch featured status" });
  }
});

// GET /api/properties/mine — the logged-in user's own listings, any status
router.get("/mine", requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, u.role AS user_role FROM properties p
       JOIN users u ON u.id = p.owner_id
       WHERE p.owner_id = ? ORDER BY p.created_at DESC`,
      [req.userId]
    );
    const mediaByProperty = await fetchMediaByPropertyIds(rows.map((r) => r.id));

    const [savedRows] = await pool.query(
      "SELECT property_id FROM saved_properties WHERE user_id = ?",
      [req.userId]
    );
    const savedIds = new Set(savedRows.map((r) => r.property_id));

    let ratingsMap = {};
    if (rows.length > 0) {
      const [ratingRows] = await pool.query(
        `SELECT property_id, COALESCE(AVG(rating), 0) AS avgRating, COUNT(*) AS ratingCount 
         FROM property_reviews 
         WHERE property_id IN (${rows.map(r => r.id).join(",")}) 
         GROUP BY property_id`
      );
      ratingRows.forEach(row => {
        ratingsMap[row.property_id] = {
          avgRating: Number(row.avgRating) || 0,
          ratingCount: Number(row.ratingCount) || 0
        };
      });
    }

    res.json(rows.map((r) => {
      const stats = ratingsMap[r.id] || { avgRating: 0, ratingCount: 0 };
      return {
        ...toPublicProperty(r, mediaByProperty[r.id] || [], savedIds.has(r.id)),
        avgRating: stats.avgRating,
        ratingCount: stats.ratingCount,
      };
    }));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch your properties" });
  }
});

// GET /api/properties/:id
router.get("/:id", optionalAuth, async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    const [rows] = await pool.query(
      `SELECT p.*, u.name AS owner_name, u.phone AS owner_phone, u.avatar_url AS owner_avatar_url, u.role AS user_role,
              u.agency_address, u.agency_district
       FROM properties p JOIN users u ON u.id = p.owner_id
       WHERE p.id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: "Property not found" });

    const isAdmin = isAdminRequest(req);
    const visitorId = req.userId || null;
    const isOwnerViewing = visitorId && visitorId === rows[0].owner_id;

    // "rejected then not show to frontent that property any user"
    // Hide non-active (Rejected, Pending, Inactive) listings from any user who is not the uploader or admin.
    // Active and Sold listings are viewable on frontend.
    if (rows[0].status === "") rows[0].status = "Sold"; // legacy sold listings (see list route)
    if (rows[0].status !== "Active" && rows[0].status !== "Sold" && !isOwnerViewing && !isAdmin) {
      return res.status(404).json({ error: "Property is currently not available or under review." });
    }

    if (!isOwnerViewing) {
      const ipAddress = req.ip || req.headers["x-forwarded-for"] || "";
      const userAgent = req.headers["user-agent"] || "";

      const cooldownQuery = visitorId
        ? `SELECT id FROM property_views 
           WHERE property_id = ? AND visitor_id = ? 
           AND viewed_at > NOW() - INTERVAL 10 SECOND`
        : `SELECT id FROM property_views 
           WHERE property_id = ? AND ip_address = ? AND user_agent = ? 
           AND viewed_at > NOW() - INTERVAL 10 SECOND`;

      const cooldownParams = visitorId 
        ? [req.params.id, visitorId]
        : [req.params.id, ipAddress, userAgent];

      try {
        const [existingViews] = await pool.query(cooldownQuery, cooldownParams);
        if (existingViews.length === 0) {
          await pool.query(
            "INSERT INTO property_views (property_id, visitor_id, ip_address, user_agent) VALUES (?, ?, ?, ?)",
            [req.params.id, visitorId, ipAddress, userAgent]
          );
          await pool.query("UPDATE properties SET views = views + 1 WHERE id = ?", [req.params.id]);
          rows[0].views += 1;
        }
      } catch (err) {
        console.error("View tracking error:", err);
      }
    }

    const [[saveCountRow]] = await pool.query(
      "SELECT COUNT(*) AS saveCount FROM saved_properties WHERE property_id = ?",
      [req.params.id]
    );
    const [[enquiryCountRow]] = await pool.query(
      "SELECT COUNT(*) AS enquiryCount FROM enquiries WHERE property_id = ?",
      [req.params.id]
    );
    const [[ratingRow]] = await pool.query(
      "SELECT COALESCE(AVG(rating), 0) AS avgRating, COUNT(*) AS ratingCount FROM property_reviews WHERE property_id = ?",
      [req.params.id]
    );
    let isSaved = false;
    if (req.userId) {
      const [savedRows] = await pool.query(
        "SELECT 1 FROM saved_properties WHERE user_id = ? AND property_id = ?",
        [req.userId, req.params.id]
      );
      isSaved = savedRows.length > 0;
    }

    let contactAccess = isAdmin;
    if (!contactAccess && req.userId) {
      if (req.userId === rows[0].owner_id) {
        contactAccess = true;
      } else {
        const accessCheck = await checkUserAccess(req.userId);
        if (accessCheck.isFreeGranted) {
          contactAccess = true;
        } else {
          const [unlocked] = await pool.query(
            "SELECT 1 FROM contact_clicks WHERE user_id = ? AND property_id = ?",
            [req.userId, rows[0].id]
          );
          if (unlocked.length > 0) {
            contactAccess = true;
          }
        }
      }
    }

    const mediaByProperty = await fetchMediaByPropertyIds([rows[0].id]);
    const publicProp = toPublicProperty(rows[0], mediaByProperty[rows[0].id] || []);

    const [[adminContactRow]] = await pool.query("SELECT `value` FROM settings WHERE `key` = 'admin_contact_number'");
    const adminContactNumber = adminContactRow ? adminContactRow.value : "+91 94460 12345";

    if (rows[0].use_admin_contact === 1) {
      publicProp.contactNumber = adminContactNumber;
      publicProp.whatsappNumber = adminContactNumber;
      rows[0].owner_phone = adminContactNumber;
    } else {
      if (!contactAccess) {
        publicProp.contactNumber = "+91 XXXXX XXXXX";
        publicProp.whatsappNumber = "+91 XXXXX XXXXX";
        rows[0].owner_phone = "+91 XXXXX XXXXX";
      }
    }

    // Mask details if user is not logged in at all (Guest Preview)
    let isMasked = false;
    if (!req.userId) {
      isMasked = true;
      publicProp.address = "Exact location hidden. Log in to view.";
      publicProp.brokerName = null;
      publicProp.agencyName = null;
      rows[0].owner_name = "Owner details hidden";
    }

    res.json({
      ...publicProp,
      ownerName: rows[0].owner_name,
      ownerPhone: rows[0].owner_phone,
      saveCount: saveCountRow.saveCount,
      enquiryCount: enquiryCountRow.enquiryCount,
      isSaved,
      avgRating: Number(ratingRow.avgRating) || 0,
      ratingCount: Number(ratingRow.ratingCount) || 0,
      contactAccess,
      isMasked,
      agencyAddress: rows[0].agency_address || null,
      agencyDistrict: rows[0].agency_district || null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch property" });
  }
});

// POST /api/properties/:id/save — toggle save for the logged-in user
router.post("/:id/save", requireAuth, async (req, res) => {
  try {
    const [existing] = await pool.query(
      "SELECT 1 FROM saved_properties WHERE user_id = ? AND property_id = ?",
      [req.userId, req.params.id]
    );
    if (existing.length > 0) {
      await pool.query(
        "DELETE FROM saved_properties WHERE user_id = ? AND property_id = ?",
        [req.userId, req.params.id]
      );
      return res.json({ saved: false });
    }
    await pool.query(
      "INSERT INTO saved_properties (user_id, property_id) VALUES (?, ?)",
      [req.userId, req.params.id]
    );

    // Fetch property details to notify the owner
    const [[prop]] = await pool.query(
      "SELECT owner_id, title FROM properties WHERE id = ?",
      [req.params.id]
    );
    
    if (prop && prop.owner_id !== req.userId) {
      // Get the liker's profile name
      const [[liker]] = await pool.query(
        "SELECT name FROM users WHERE id = ?",
        [req.userId]
      );
      const name = liker ? liker.name : "Someone";
      
      await pool.query(
        `INSERT INTO notifications (user_id, sender_id, type, message, property_id) 
         VALUES (?, ?, 'like', ?, ?)`,
        [prop.owner_id, req.userId, `${name} liked your property "${prop.title}"`, req.params.id]
      );
    }

    res.json({ saved: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update saved properties" });
  }
});

// POST /api/properties/:id/feature — Make property featured (promoted)
router.post("/:id/feature", requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query("SELECT owner_id, title FROM properties WHERE id = ?", [id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: "Property not found." });
    }
    if (rows[0].owner_id !== req.userId) {
      return res.status(403).json({ error: "You do not own this property listing." });
    }

    await pool.query("UPDATE properties SET is_featured = 1 WHERE id = ?", [id]);

    // Log activity
    const logAction = `Property listing "${rows[0].title}" (ID: #${id}) promoted to Featured tier.`;
    await pool.query("INSERT INTO activity_logs (user_id, action, category) VALUES (?, ?, 'Properties')", [req.userId, logAction]);

    res.json({ success: true, message: "Property promoted to Featured status successfully!" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to feature property." });
  }
});

router.get("/saved/mine", requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, u.role AS user_role FROM saved_properties sp
       JOIN properties p ON p.id = sp.property_id
       JOIN users u ON u.id = p.owner_id
       WHERE sp.user_id = ? ORDER BY sp.created_at DESC`,
      [req.userId]
    );
    const mediaByProperty = await fetchMediaByPropertyIds(rows.map((r) => r.id));

    let contactAccess = false;
    let unlockedPropertyIds = new Set();
    if (req.userId) {
      const accessCheck = await checkUserAccess(req.userId);
      contactAccess = accessCheck.hasAccess;

      const [clicks] = await pool.query(
        "SELECT property_id FROM contact_clicks WHERE user_id = ?",
        [req.userId]
      );
      unlockedPropertyIds = new Set(clicks.map(c => c.property_id));
    }

    res.json(rows.map((r) => {
      const publicProp = toPublicProperty(r, mediaByProperty[r.id] || [], true);
      const isUnlocked = unlockedPropertyIds.has(r.id);
      if (!contactAccess && r.owner_id !== req.userId && !isUnlocked) {
        publicProp.contactNumber = "+91 XXXXX XXXXX";
        publicProp.whatsappNumber = "+91 XXXXX XXXXX";
      }
      return publicProp;
    }));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch saved properties" });
  }
});

// POST /api/properties/:id/enquiries  { message, name, phone, email } — visitor contacts the owner
router.post("/:id/enquiries", requireAuth, async (req, res) => {
  try {
    const { message, name, phone, email } = req.body;

    // Fetch user profile as fallback
    const [[currentUser]] = await pool.query("SELECT name, phone, email FROM users WHERE id = ?", [req.userId]);

    const enquiryName = (name && String(name).trim()) || currentUser?.name || "Visitor";
    const enquiryPhone = (phone && String(phone).trim()) || currentUser?.phone || null;
    const enquiryEmail = (email && String(email).trim()) || currentUser?.email || null;

    // If user's profile phone is empty but provided in form, update it
    if (phone && (!currentUser?.phone || currentUser.phone.trim() === "")) {
      await pool.query("UPDATE users SET phone = ? WHERE id = ?", [phone.trim(), req.userId]).catch(() => {});
    }

    await pool.query(
      "INSERT INTO enquiries (property_id, visitor_id, name, phone, email, message) VALUES (?, ?, ?, ?, ?, ?)",
      [req.params.id, req.userId, enquiryName, enquiryPhone, enquiryEmail, message || null]
    );

    res.status(201).json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to send enquiry" });
  }
});

// POST /api/properties/:id/schedule  { date } — visitor schedules a visit
router.post("/:id/schedule", requireAuth, async (req, res) => {
  try {
    const { date } = req.body;
    if (!date) {
      return res.status(400).json({ error: "Schedule date is required." });
    }

    // Get the property owner
    const [propRows] = await pool.query("SELECT title, owner_id FROM properties WHERE id = ?", [req.params.id]);
    if (propRows.length === 0) {
      return res.status(404).json({ error: "Property not found." });
    }
    const prop = propRows[0];

    // Get the visitor's name
    const [[visitor]] = await pool.query("SELECT name FROM users WHERE id = ?", [req.userId]);
    const visitorName = visitor ? visitor.name : "Someone";

    // Notify the property owner/broker/agency
    if (prop.owner_id && prop.owner_id !== req.userId) {
      await pool.query(
        `INSERT INTO notifications (user_id, sender_id, type, message, property_id, title, link)
         VALUES (?, ?, 'schedule', ?, ?, ?, ?)`,
        [
          prop.owner_id, 
          req.userId, 
          `${visitorName} scheduled a visit for your property "${prop.title}" on ${date}`, 
          req.params.id,
          "Visit Scheduled",
          `/my-properties/${req.params.id}`
        ]
      );
    }

    res.json({ success: true, message: "Visit scheduled successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to schedule visit" });
  }
});

// POST /api/properties — create a new listing (multipart/form-data)
// Fields match the Add Property wizard's steps 1–4.
router.post("/", requireAuth, upload.any(), optimizeImages, async (req, res) => {
  let user;
  try {
    const [userRows] = await pool.query(
      "SELECT role, agency_logo_url, is_free_subscription_granted, listing_slots_left FROM users WHERE id = ?",
      [req.userId]
    );
    if (userRows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    user = userRows[0];
    const isFreeGranted = user.is_free_subscription_granted === 1;
    const listingSlotsLeft = user.listing_slots_left !== null && user.listing_slots_left !== undefined
      ? Number(user.listing_slots_left)
      : 2;

    if (!isFreeGranted && listingSlotsLeft <= 0) {
      return res.status(403).json({
        error: "You have 0 active listing slots remaining. Please purchase a Listing Slot pack to publish new properties.",
        requiresListingSlots: true,
        listingSlotsLeft: 0,
      });
    }
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Listing slot validation check failed" });
  }

  const conn = await pool.getConnection();
  try {
    const {
      title, propertyType, purpose, price, areaSqft, address, state, district,
      bedrooms, bathrooms, furnishing, facing, propertyAge, description, listingRole,
      contactNumber, whatsappNumber, ownerName, brokerName, agencyName, youtubeUrl,
      isBrokerPersonalProperty, isPriceNegotiable, latitude, longitude,
    } = req.body;

    const missing = [];
    if (!propertyType) missing.push("Property Type");
    if (!purpose) missing.push("Purpose");
    if (!price || Number(price) <= 0) missing.push("Price");
    if (!areaSqft || Number(areaSqft) <= 0) missing.push("Area");
    if (!address) missing.push("Address");
    if (!district) missing.push("District");

    if (missing.length > 0) {
      return res.status(400).json({ error: `Missing required property fields: ${missing.join(", ")}` });
    }

    await conn.beginTransaction();

    let finalRole = user.role;
    if (user.role === "user") {
      const allowedRoles = ["owner", "broker", "agency"];
      const requestedRole = (listingRole || "").toLowerCase();
      finalRole = allowedRoles.includes(requestedRole) ? requestedRole : "owner";

      // Query settings to get the dynamic trial days limit for this locked role
      const settingKey = finalRole === "agency" ? "default_trial_days_agency" : (finalRole === "broker" ? "default_trial_days_broker" : "default_trial_days");
      const [[daysRow]] = await conn.query("SELECT `value` FROM settings WHERE `key` = ?", [settingKey]);
      const defaultDays = daysRow ? parseInt(daysRow.value, 10) : (finalRole === "agency" ? 3 : 5);

      // Update the user's role and trial expiry in real-time inside the users table!
      await conn.query(
        "UPDATE users SET role = ?, trial_ends_at = DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? DAY) WHERE id = ?",
        [finalRole, defaultDays, req.userId]
      );
    }

    const files = req.files || [];
    const logoFile = files.find((f) => f.fieldname === "agencyLogo");
    const mediaFiles = files.filter((f) => f.fieldname === "media");
    const agencyLogoUrl = logoFile ? `/uploads/${logoFile.filename}` : (user.agency_logo_url || null);

    // Synchronize Agency profile details (name and logo) to the users table
    if (finalRole === "agency") {
      const updateFields = [];
      const updateVals = [];
      if (agencyName) {
        updateFields.push("name = ?");
        updateVals.push(agencyName);
      }
      if (logoFile && agencyLogoUrl) {
        updateFields.push("agency_logo_url = ?", "avatar_url = ?");
        updateVals.push(agencyLogoUrl, agencyLogoUrl);
      } else if (agencyLogoUrl) {
        updateFields.push("agency_logo_url = ?");
        updateVals.push(agencyLogoUrl);
      }
      if (updateFields.length > 0) {
        updateVals.push(req.userId);
        await conn.query(
          `UPDATE users SET ${updateFields.join(", ")} WHERE id = ?`,
          updateVals
        );
      }
    }

    const initialStatus = 'Pending';
    const finalIsBrokerPersonalProperty = (finalRole === "broker" && (isBrokerPersonalProperty === "true" || isBrokerPersonalProperty === true || isBrokerPersonalProperty === 1)) ? 1 : 0;
    const finalIsPriceNegotiable = (isPriceNegotiable === "true" || isPriceNegotiable === true || isPriceNegotiable === 1) ? 1 : 0;

    const [propCols] = await conn.query("SHOW COLUMNS FROM properties");
    const existingColNames = propCols.map(c => c.Field);
    const hasAreaUnit = existingColNames.includes("area_unit");
    const hasLandArea = existingColNames.includes("land_area");
    const hasBuildingArea = existingColNames.includes("building_area");
    const hasLandType = existingColNames.includes("land_type");
    const areaUnitVal = req.body.areaUnit || (propertyType === "Land" || propertyType === "Plot / Land" ? "Cents" : "sq.ft.");
    const landAreaVal = req.body.landArea || req.body.land_area || null;
    const buildingAreaVal = req.body.buildingArea || req.body.building_area || null;
    const landTypeVal = req.body.landType || req.body.land_type || null;

    let insertQuery = `INSERT INTO properties
        (owner_id, title, property_type, purpose, price, area_sqft, address, state, district,
         bedrooms, bathrooms, furnishing, facing, property_age, description, listing_role,
         contact_number, whatsapp_number, owner_name, broker_name, agency_name, agency_logo_url, youtube_url, status, is_broker_personal_property, is_price_negotiable, latitude, longitude${hasAreaUnit ? ", area_unit" : ""}${hasLandArea ? ", land_area" : ""}${hasBuildingArea ? ", building_area" : ""}${hasLandType ? ", land_type" : ""})
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?${hasAreaUnit ? ", ?" : ""}${hasLandArea ? ", ?" : ""}${hasBuildingArea ? ", ?" : ""}${hasLandType ? ", ?" : ""})`;

    const cleanBedrooms = parseRoomCount(bedrooms);
    const cleanBathrooms = parseRoomCount(bathrooms);
    const cleanFurnishing = normalizeFurnishing(furnishing);

    const insertParams = [
      req.userId,
      title || `${propertyType} in ${district}`,
      propertyType, purpose, price, areaSqft, address, state || "Kerala", district,
      cleanBedrooms, cleanBathrooms, cleanFurnishing, facing || null,
      propertyAge || null, description || null, finalRole,
      contactNumber || null, whatsappNumber || null,
      ownerName || null, brokerName || null, agencyName || null, agencyLogoUrl,
      youtubeUrl || null,
      initialStatus,
      finalIsBrokerPersonalProperty,
      finalIsPriceNegotiable,
      latitude ? Number(latitude) : null,
      longitude ? Number(longitude) : null,
    ];
    if (hasAreaUnit) {
      insertParams.push(areaUnitVal);
    }
    if (hasLandArea) {
      insertParams.push(landAreaVal);
    }
    if (hasBuildingArea) {
      insertParams.push(buildingAreaVal);
    }
    if (hasLandType) {
      insertParams.push(landTypeVal);
    }

    const [result] = await conn.query(insertQuery, insertParams);

    const propertyId = result.insertId;

    // Deduct 1 listing slot and log transaction
    const isFreeGranted = user.is_free_subscription_granted === 1;
    if (!isFreeGranted) {
      await conn.query(
        "UPDATE users SET listing_slots_left = GREATEST(0, listing_slots_left - 1) WHERE id = ?",
        [req.userId]
      );
      const newSlots = Math.max(0, Number(user.listing_slots_left !== undefined ? user.listing_slots_left : 2) - 1);
      await conn.query(
        `INSERT INTO credit_transactions 
         (user_id, credit_type, transaction_type, amount_credits, balance_after, property_id, notes) 
         VALUES (?, 'listing_slot', 'usage', -1, ?, ?, ?)`,
        [req.userId, newSlots, propertyId, `Slot consumed for new property listing #${propertyId}`]
      );
    }
    for (let i = 0; i < mediaFiles.length; i++) {
      const file = mediaFiles[i];
      const mediaType = file.mimetype.startsWith("video") ? "video" : "image";
      await conn.query(
        "INSERT INTO property_media (property_id, media_type, url, sort_order) VALUES (?, ?, ?, ?)",
        [propertyId, mediaType, `/uploads/${file.filename}`, i]
      );
    }

    await conn.commit();

    // Trigger Firebase Push Notification for this property's district topic
    try {
      const firstImageFile = files.find(f => f.mimetype && f.mimetype.startsWith("image"));
      const firstImageUrl = firstImageFile ? `/uploads/${firstImageFile.filename}` : null;
      sendPropertySubmissionNotification({
        id: propertyId,
        title: title,
        price: price,
        district: district,
        address: address,
        property_type: propertyType,
        purpose: purpose,
      }, firstImageUrl).catch(err => {
        console.warn("[FIREBASE] Background push trigger error:", err?.message || err);
      });
    } catch (pushErr) {
      console.warn("[FIREBASE] Failed preparing property push notification:", pushErr);
    }

    // Fetch updated user details to synchronize role locked state immediately
    const [updatedUserRows] = await pool.query("SELECT * FROM users WHERE id = ?", [req.userId]);
    const accessCheck = await checkUserAccess(req.userId);
    const [countRows] = await pool.query("SELECT COUNT(*) AS count FROM properties WHERE owner_id = ?", [req.userId]);
    const updatedUser = {
      id: updatedUserRows[0].id,
      name: updatedUserRows[0].name,
      email: updatedUserRows[0].email,
      phone: updatedUserRows[0].phone,
      location: updatedUserRows[0].location,
      avatarUrl: updatedUserRows[0].avatar_url,
      trialEndsAt: updatedUserRows[0].trial_ends_at,
      subscriptionStatus: updatedUserRows[0].subscription_status,
      razorpaySubscriptionId: updatedUserRows[0].razorpay_subscription_id,
      role: updatedUserRows[0].role,
      hasTrial: accessCheck.hasTrial,
      remainingDays: accessCheck.remainingDays,
      isSubscribed: accessCheck.isSubscribed,
      inquiryCount: accessCheck.inquiryCount,
      propertiesCount: countRows[0].count,
      enquiryCreditsLeft: updatedUserRows[0].enquiry_credits_left !== null && updatedUserRows[0].enquiry_credits_left !== undefined ? Number(updatedUserRows[0].enquiry_credits_left) : 3,
      listingSlotsLeft: updatedUserRows[0].listing_slots_left !== null && updatedUserRows[0].listing_slots_left !== undefined ? Number(updatedUserRows[0].listing_slots_left) : 2,
    };

    res.status(201).json({
      id: propertyId,
      status: initialStatus,
      isOverLimit: false,
      listingSlotsLeft: updatedUser.listingSlotsLeft,
      user: updatedUser
    });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: "Failed to create property" });
  } finally {
    conn.release();
  }
});

// PATCH /api/properties/:id/status  { status: "Active" | "Inactive" | "Draft" }
// Owner can only toggle Active/Inactive/Draft — Pending -> Active is admin-only (see admin routes).
// PATCH /api/properties/:id/status  { status: "Active" | "Inactive" | "Draft", useAdminContact?: boolean }
// Owner can only toggle Active/Inactive/Draft — Pending -> Active is admin-only (see admin routes).
router.patch("/:id/status", requireAuth, async (req, res) => {
  try {
    const { status, useAdminContact } = req.body;
    const allowed = ["Active", "Inactive", "Draft", "Sold", "Pending"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: `Status must be one of ${allowed.join(", ")}` });
    }

    const [rows] = await pool.query("SELECT owner_id, status FROM properties WHERE id = ?", [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: "Property not found" });
    if (rows[0].owner_id !== req.userId) return res.status(403).json({ error: "Not your property" });

    const currentStatus = rows[0].status;
    const accessCheck = await checkUserAccess(req.userId);

    // If activating property from an inactive/draft/sold state:
    // Properties in 'Pending' already had their listing slot consumed upon creation, so do not charge another slot!
    if (status === "Active" && currentStatus !== "Active" && currentStatus !== "Pending") {
      if (!accessCheck.isFreeGranted && accessCheck.listingSlotsLeft <= 0) {
        return res.status(403).json({
          error: "No active listing slots available. Please purchase a Listing Slot pack to activate this property.",
          requiresListingSlots: true,
          listingSlotsLeft: 0,
        });
      }

      if (!accessCheck.isFreeGranted) {
        await pool.query(
          "UPDATE users SET listing_slots_left = GREATEST(0, listing_slots_left - 1) WHERE id = ?",
          [req.userId]
        );
        const newSlots = Math.max(0, accessCheck.listingSlotsLeft - 1);
        await pool.query(
          `INSERT INTO credit_transactions 
           (user_id, credit_type, transaction_type, amount_credits, balance_after, property_id, notes) 
           VALUES (?, 'listing_slot', 'usage', -1, ?, ?, ?)`,
          [req.userId, newSlots, req.params.id, `Slot consumed: activated property #${req.params.id}`]
        );
      }
    }

    // If changing from Active or Pending to Inactive or Sold: credit back 1 slot!
    if ((currentStatus === "Active" || currentStatus === "Pending") && (status === "Inactive" || status === "Sold")) {
      if (!accessCheck.isFreeGranted) {
        await pool.query(
          "UPDATE users SET listing_slots_left = listing_slots_left + 1 WHERE id = ?",
          [req.userId]
        );
        const newSlots = accessCheck.listingSlotsLeft + 1;
        await pool.query(
          `INSERT INTO credit_transactions 
           (user_id, credit_type, transaction_type, amount_credits, balance_after, property_id, notes) 
           VALUES (?, 'listing_slot', 'refund', 1, ?, ?, ?)`,
          [req.userId, newSlots, req.params.id, `Slot returned: marked property #${req.params.id} as ${status}`]
        );
      }
    }

    await pool.query(
      "UPDATE properties SET status = ?, updated_at = NOW() WHERE id = ?",
      [status, req.params.id]
    );

    res.json({ id: Number(req.params.id), status });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update status" });
  }
});

// POST /api/properties/:id/restore-contact — restore property contact details to owner's details
router.post("/:id/restore-contact", requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT owner_id FROM properties WHERE id = ?", [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: "Property not found" });
    if (rows[0].owner_id !== req.userId) return res.status(403).json({ error: "Not your property" });

    const accessCheck = await checkUserAccess(req.userId);
    if (!accessCheck.hasAccess) {
      return res.status(403).json({ error: "You need an active subscription or trial to display your own contact details." });
    }

    await pool.query("UPDATE properties SET use_admin_contact = 0 WHERE id = ?", [req.params.id]);
    res.json({ success: true, message: "Property contact info successfully restored to your own details." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to restore contact details" });
  }
});

// POST /api/properties/:id/report — report this property listing
router.post("/:id/report", requireAuth, async (req, res) => {
  try {
    const { reason, description } = req.body;
    if (!reason) {
      return res.status(400).json({ error: "Reason is required" });
    }

    const fullReason = description ? `${reason} - ${description}` : reason;

    // Check if the property exists
    const [propRows] = await pool.query("SELECT 1 FROM properties WHERE id = ?", [req.params.id]);
    if (propRows.length === 0) {
      return res.status(404).json({ error: "Property not found" });
    }

    await pool.query(
      "INSERT INTO reported_listings (property_id, reporter_id, reason, status) VALUES (?, ?, ?, 'Pending')",
      [req.params.id, req.userId, fullReason.substring(0, 255)]
    );

    res.json({ message: "Property reported successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to report property" });
  }
});

// PUT /api/properties/:id - Edit property details and add new media files
router.put("/:id", requireAuth, upload.any(), optimizeImages, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const {
      title, propertyType, purpose, price, areaSqft, address, state, district,
      bedrooms, bathrooms, furnishing, facing, propertyAge, description, listingRole,
      contactNumber, whatsappNumber, ownerName, brokerName, agencyName, youtubeUrl,
      isBrokerPersonalProperty, isPriceNegotiable, latitude, longitude,
    } = req.body;

    await conn.beginTransaction();

    const [rows] = await conn.query("SELECT owner_id, status, agency_logo_url FROM properties WHERE id = ?", [req.params.id]);
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: "Property not found" });
    }
    if (rows[0].owner_id !== req.userId) {
      await conn.rollback();
      return res.status(403).json({ error: "Unauthorized - not your listing" });
    }

    const files = req.files || [];
    const logoFile = files.find((f) => f.fieldname === "agencyLogo");
    const mediaFiles = files.filter((f) => f.fieldname === "media");
    const agencyLogoUrl = logoFile ? `/uploads/${logoFile.filename}` : rows[0].agency_logo_url;

    const finalIsBrokerPersonalProperty = (String(listingRole || "").toLowerCase() === "broker" && (isBrokerPersonalProperty === "true" || isBrokerPersonalProperty === true || isBrokerPersonalProperty === 1)) ? 1 : 0;
    const finalIsPriceNegotiable = (isPriceNegotiable === "true" || isPriceNegotiable === true || isPriceNegotiable === 1) ? 1 : 0;

    const [propCols] = await conn.query("SHOW COLUMNS FROM properties");
    const existingColNames = propCols.map(c => c.Field);
    const hasAreaUnit = existingColNames.includes("area_unit");
    const hasLandArea = existingColNames.includes("land_area");
    const hasBuildingArea = existingColNames.includes("building_area");
    const hasLandType = existingColNames.includes("land_type");
    const areaUnitVal = req.body.areaUnit || (propertyType === "Land" || propertyType === "Plot / Land" ? "Cents" : "sq.ft.");
    const landAreaVal = req.body.landArea !== undefined ? req.body.landArea : req.body.land_area;
    const buildingAreaVal = req.body.buildingArea !== undefined ? req.body.buildingArea : req.body.building_area;
    const landTypeVal = req.body.landType !== undefined ? req.body.landType : req.body.land_type;

    // Status: if explicitly provided (e.g. "Active"), use it; if property was Pending or Draft, promote it to Active on update
    const statusVal = req.body.status || (rows[0].status === "Pending" || rows[0].status === "Draft" ? "Active" : rows[0].status);

    const cleanBedrooms = parseRoomCount(bedrooms);
    const cleanBathrooms = parseRoomCount(bathrooms);
    const cleanFurnishing = normalizeFurnishing(furnishing);

    let updateQuery = `UPDATE properties SET
        title = ?, property_type = ?, purpose = ?, price = ?, area_sqft = ?, address = ?, state = ?, district = ?,
        bedrooms = ?, bathrooms = ?, furnishing = ?, facing = ?, property_age = ?, description = ?, listing_role = ?,
        contact_number = ?, whatsapp_number = ?, owner_name = ?, broker_name = ?, agency_name = ?, agency_logo_url = ?, youtube_url = ?, is_broker_personal_property = ?, is_price_negotiable = ?,
        latitude = ?, longitude = ?, status = ?, updated_at = NOW()${hasAreaUnit ? ", area_unit = ?" : ""}${hasLandArea ? ", land_area = ?" : ""}${hasBuildingArea ? ", building_area = ?" : ""}${hasLandType ? ", land_type = ?" : ""}
       WHERE id = ?`;

    const updateParams = [
      title || `${propertyType} in ${district}`,
      propertyType, purpose, price, areaSqft, address, state || "Kerala", district,
      cleanBedrooms, cleanBathrooms, cleanFurnishing, facing || null,
      propertyAge || null, description || null, listingRole,
      contactNumber || null, whatsappNumber || null,
      ownerName || null, brokerName || null, agencyName || null, agencyLogoUrl,
      youtubeUrl || null,
      finalIsBrokerPersonalProperty,
      finalIsPriceNegotiable,
      latitude ? Number(latitude) : null,
      longitude ? Number(longitude) : null,
      statusVal,
    ];
    if (hasAreaUnit) {
      updateParams.push(areaUnitVal);
    }
    if (hasLandArea) {
      updateParams.push(landAreaVal ? landAreaVal : null);
    }
    if (hasBuildingArea) {
      updateParams.push(buildingAreaVal ? buildingAreaVal : null);
    }
    if (hasLandType) {
      updateParams.push(landTypeVal ? landTypeVal : null);
    }
    updateParams.push(req.params.id);

    await conn.query(updateQuery, updateParams);

    // Normalize URLs so both full host URLs (https://api.../uploads/x.jpg) and relative (/uploads/x.jpg) match DB
    function normalizeUploadPath(raw) {
      if (!raw || typeof raw !== "string") return "";
      let p = raw.trim();
      try {
        if (p.startsWith("http://") || p.startsWith("https://")) {
          p = new URL(p).pathname;
        }
      } catch (e) {
        p = p.replace(/^https?:\/\/[^\/]+/, "");
      }
      if (!p.startsWith("/")) p = "/" + p;
      return p;
    }

    // Handle keptMediaUrls: if provided by frontend, remove any existing media not in this list
    let keptUrls = [];
    if (req.body.keptMediaUrls || req.body.kept_media_urls) {
      const rawKept = req.body.keptMediaUrls || req.body.kept_media_urls;
      try {
        keptUrls = typeof rawKept === "string" ? JSON.parse(rawKept) : rawKept;
      } catch (e) {
        keptUrls = Array.isArray(rawKept) ? rawKept : [rawKept];
      }
    }
    if (Array.isArray(keptUrls) && keptUrls.length > 0) {
      const cleanKept = keptUrls.map(normalizeUploadPath).filter(Boolean);
      const keptSet = new Set([...cleanKept, ...cleanKept.map(u => u.replace(/^\//, ""))]);
      
      const [existingMedia] = await conn.query("SELECT id, url FROM property_media WHERE property_id = ?", [req.params.id]);
      for (const m of existingMedia) {
        const norm = normalizeUploadPath(m.url);
        if (!keptSet.has(norm) && !keptSet.has(m.url)) {
          if (m.url) await deleteUploadedFile(m.url);
          await conn.query("DELETE FROM property_media WHERE id = ?", [m.id]);
        }
      }
    }

    // Handle deleted media URLs
    let deletedUrls = [];
    if (req.body.deletedMediaUrls || req.body.deleted_media_urls) {
      const raw = req.body.deletedMediaUrls || req.body.deleted_media_urls;
      try {
        deletedUrls = typeof raw === "string" ? JSON.parse(raw) : raw;
      } catch (e) {
        deletedUrls = Array.isArray(raw) ? raw : [raw];
      }
    }
    if (Array.isArray(deletedUrls)) {
      deletedUrls = deletedUrls.filter((u) => typeof u === "string" && u.trim().length > 0);
    }
    if (Array.isArray(deletedUrls) && deletedUrls.length > 0) {
      const cleanDeleted = deletedUrls.map(normalizeUploadPath).filter(Boolean);
      const allDeletedVariants = [...cleanDeleted, ...cleanDeleted.map(u => u.replace(/^\//, ""))];
      const [mediaToDelete] = await conn.query(
        "SELECT id, url FROM property_media WHERE (url IN (?) OR REPLACE(url, '/uploads/', 'uploads/') IN (?)) AND property_id = ?",
        [allDeletedVariants, allDeletedVariants, req.params.id]
      );
      for (const m of mediaToDelete) {
        if (m.url) await deleteUploadedFile(m.url);
      }
      await conn.query(
        "DELETE FROM property_media WHERE (url IN (?) OR REPLACE(url, '/uploads/', 'uploads/') IN (?)) AND property_id = ?",
        [allDeletedVariants, allDeletedVariants, req.params.id]
      );
    }

    // If new media files are uploaded, insert them (appending to existing ones)
    if (mediaFiles.length > 0) {
      // Find current max sort_order
      const [[maxSortRow]] = await conn.query(
        "SELECT COALESCE(MAX(sort_order), -1) AS maxSort FROM property_media WHERE property_id = ?",
        [req.params.id]
      );
      let startIdx = maxSortRow.maxSort + 1;
      for (let i = 0; i < mediaFiles.length; i++) {
        const file = mediaFiles[i];
        const mediaType = file.mimetype.startsWith("video") ? "video" : "image";
        await conn.query(
          "INSERT INTO property_media (property_id, media_type, url, sort_order) VALUES (?, ?, ?, ?)",
          [req.params.id, mediaType, `/uploads/${file.filename}`, startIdx + i]
        );
      }
    }

    await conn.commit();
    res.json({ success: true, id: Number(req.params.id), status: statusVal, message: "Property updated successfully" });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: "Failed to update property" });
  } finally {
    conn.release();
  }
});

// DELETE /api/properties/:id
router.delete("/:id", requireAuth, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    // 1. Fetch property to check ownership and status
    const [rows] = await conn.query("SELECT owner_id, status, agency_logo_url FROM properties WHERE id = ?", [req.params.id]);
    if (rows.length === 0) {
      conn.release();
      return res.status(404).json({ error: "Property not found" });
    }

    // Check if requester is owner or admin
    const [userRows] = await conn.query("SELECT role FROM users WHERE id = ?", [req.userId]);
    const isAdmin = userRows.length > 0 && userRows[0].role === "admin";
    if (rows[0].owner_id !== req.userId && !isAdmin) {
      conn.release();
      return res.status(403).json({ error: "Not your property" });
    }
    const wasOccupyingSlot = rows[0].status === "Active" || rows[0].status === "Pending";
    const propertyOwnerId = rows[0].owner_id;
    const agencyLogoUrl = rows[0].agency_logo_url;

    // 2. Fetch all media file paths associated with this property BEFORE deleting DB record
    const [mediaRows] = await conn.query("SELECT url, media_type FROM property_media WHERE property_id = ?", [req.params.id]);

    await conn.beginTransaction();

    // 3. Clean up child records defensively to avoid foreign-key lockouts
    await conn.query("DELETE FROM contact_clicks WHERE property_id = ?", [req.params.id]);
    await conn.query("DELETE FROM enquiries WHERE property_id = ?", [req.params.id]);
    await conn.query("DELETE FROM notifications WHERE property_id = ?", [req.params.id]);
    await conn.query("DELETE FROM property_reviews WHERE property_id = ?", [req.params.id]);
    await conn.query("DELETE FROM property_views WHERE property_id = ?", [req.params.id]);
    await conn.query("DELETE FROM reported_listings WHERE property_id = ?", [req.params.id]);
    await conn.query("DELETE FROM saved_properties WHERE property_id = ?", [req.params.id]);
    await conn.query("DELETE FROM property_media WHERE property_id = ?", [req.params.id]);

    // 4. Delete the property record
    await conn.query("DELETE FROM properties WHERE id = ?", [req.params.id]);

    // 5. If property was active or pending, credit back 1 listing slot to the owner!
    if (wasOccupyingSlot) {
      const accessCheck = await checkUserAccess(propertyOwnerId);
      if (!accessCheck.isFreeGranted) {
        await conn.query(
          "UPDATE users SET listing_slots_left = listing_slots_left + 1 WHERE id = ?",
          [propertyOwnerId]
        );
        const newSlots = accessCheck.listingSlotsLeft + 1;
        await conn.query(
          `INSERT INTO credit_transactions 
           (user_id, credit_type, transaction_type, amount_credits, balance_after, property_id, notes) 
           VALUES (?, 'listing_slot', 'refund', 1, ?, ?, ?)`,
          [propertyOwnerId, newSlots, req.params.id, `Slot returned: active property #${req.params.id} deleted`]
        );
      }
    }

    await conn.commit();
    conn.release();

    // 6. Physical file cleanup from uploads folders (images, videos, logo)
    console.log(`[DELETE PROPERTY] Found ${mediaRows.length} media items to delete for property #${req.params.id}.`);

    for (const media of mediaRows) {
      if (media.url) {
        try {
          await deleteUploadedFile(media.url);
        } catch (fileErr) {
          console.error(`Failed to delete media file ${media.url}:`, fileErr);
        }
      }
    }

    if (agencyLogoUrl) {
      try {
        const [usersWithLogo] = await pool.query(
          "SELECT id FROM users WHERE agency_logo_url = ? OR avatar_url = ?",
          [agencyLogoUrl, agencyLogoUrl]
        );
        const [otherPropsWithLogo] = await pool.query(
          "SELECT id FROM properties WHERE agency_logo_url = ? AND id != ?",
          [agencyLogoUrl, req.params.id]
        );
        if (usersWithLogo.length === 0 && otherPropsWithLogo.length === 0) {
          await deleteUploadedFile(agencyLogoUrl);
        }
      } catch (logoErr) {
        console.error("Failed to check/delete agency logo:", logoErr);
      }
    }

    res.status(204).end();
  } catch (err) {
    await conn.rollback();
    conn.release();
    console.error("Failed to delete property:", err);
    res.status(500).json({ error: "Failed to delete property" });
  }
});

// GET /api/properties/:id/viewers — Retrieve detailed list of property viewers (owner only)
router.get("/:id/viewers", requireAuth, async (req, res) => {
  try {
    const propertyId = req.params.id;

    // 1. Verify property ownership
    const [properties] = await pool.query(
      "SELECT owner_id FROM properties WHERE id = ?",
      [propertyId]
    );

    if (properties.length === 0) {
      return res.status(404).json({ error: "Property not found" });
    }

    if (properties[0].owner_id !== req.userId) {
      return res.status(403).json({ error: "Unauthorized: You do not own this property" });
    }

    // 2. Fetch viewers
    const [viewers] = await pool.query(
      `SELECT pv.id, pv.viewed_at, pv.visitor_id,
              u.name AS visitor_name, u.email AS visitor_email, u.phone AS visitor_phone, u.avatar_url AS visitor_avatar
       FROM property_views pv
       LEFT JOIN users u ON u.id = pv.visitor_id
       WHERE pv.property_id = ?
       ORDER BY pv.viewed_at DESC
       LIMIT 100`,
      [propertyId]
    );

    const accessCheck = await checkUserAccess(req.userId);
    if (!accessCheck.hasAccess) {
      viewers.forEach((v) => {
        if (v.visitor_phone) v.visitor_phone = "+91 XXXXX XXXXX";
        if (v.visitor_email) v.visitor_email = "locked@keralarealty.com";
      });
    }

    res.json(viewers);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch property viewers" });
  }
});

// GET /api/properties/:id/reviews — retrieve all reviews for a property
router.get("/:id/reviews", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT pr.id, pr.rating, pr.comment, pr.created_at, u.name as reviewer_name
       FROM property_reviews pr
       JOIN users u ON pr.user_id = u.id
       WHERE pr.property_id = ?
       ORDER BY pr.created_at DESC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch reviews" });
  }
});

// POST /api/properties/:id/reviews — submit a new review
router.post("/:id/reviews", requireAuth, async (req, res) => {
  try {
    const { rating, comment } = req.body;
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: "Rating must be between 1 and 5" });
    }

    // Check if the property exists and get owner details
    const [propRows] = await pool.query("SELECT owner_id, title FROM properties WHERE id = ?", [req.params.id]);
    if (propRows.length === 0) {
      return res.status(404).json({ error: "Property not found" });
    }
    const prop = propRows[0];

    // Prevent duplicate reviews from the same user for this property
    const [existing] = await pool.query(
      "SELECT id FROM property_reviews WHERE property_id = ? AND user_id = ?",
      [req.params.id, req.userId]
    );
    if (existing.length > 0) {
      return res.status(400).json({ error: "You have already reviewed this property." });
    }

    await pool.query(
      "INSERT INTO property_reviews (property_id, user_id, rating, comment) VALUES (?, ?, ?, ?)",
      [req.params.id, req.userId, rating, comment]
    );

    // Get the reviewer's name
    const [[reviewer]] = await pool.query("SELECT name FROM users WHERE id = ?", [req.userId]);
    const reviewerName = reviewer ? reviewer.name : "Someone";

    // Notify the property owner/broker/agency
    if (prop.owner_id && prop.owner_id !== req.userId) {
      await pool.query(
        `INSERT INTO notifications (user_id, sender_id, type, message, property_id, title, link)
         VALUES (?, ?, 'review', ?, ?, ?, ?)`,
        [
          prop.owner_id, 
          req.userId, 
          `${reviewerName} submitted a new review for your property "${prop.title}"`, 
          req.params.id,
          "New Property Review",
          `/my-properties/${req.params.id}`
        ]
      );
    }

    res.json({ message: "Review submitted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to submit review" });
  }
});

// POST /api/properties/:id/click-inquiry
router.post("/:id/click-inquiry", requireAuth, async (req, res) => {
  try {
    const propertyId = Number(req.params.id);
    const accessCheck = await checkUserAccess(req.userId);

    // Helper to fetch unmasked contact details
    const getSellerContacts = async () => {
      const [[sellerRow]] = await pool.query(
        `SELECT p.contact_number, p.whatsapp_number, p.use_admin_contact, u.phone AS owner_phone 
         FROM properties p JOIN users u ON u.id = p.owner_id WHERE p.id = ?`,
        [propertyId]
      );
      const [[adminContactRow]] = await pool.query("SELECT `value` FROM settings WHERE `key` = 'admin_contact_number'");
      const adminContactNumber = adminContactRow ? adminContactRow.value : "+91 94460 12345";

      let contactNumber = sellerRow ? (sellerRow.contact_number || sellerRow.owner_phone) : "";
      let whatsappNumber = sellerRow ? (sellerRow.whatsapp_number || sellerRow.owner_phone) : "";
      if (sellerRow && sellerRow.use_admin_contact === 1) {
        contactNumber = adminContactNumber;
        whatsappNumber = adminContactNumber;
      }
      return { contactNumber, whatsappNumber };
    };

    // 1. Check if user is property owner or admin
    const [propRows] = await pool.query("SELECT owner_id FROM properties WHERE id = ?", [propertyId]);
    if (propRows.length > 0 && propRows[0].owner_id === req.userId) {
      const contacts = await getSellerContacts();
      return res.json({
        success: true,
        message: "Own property contact",
        alreadyUnlocked: true,
        enquiryCreditsLeft: accessCheck.enquiryCreditsLeft,
        contact: contacts.contactNumber,
        whatsapp: contacts.whatsappNumber,
        contactNumber: contacts.contactNumber,
        whatsappNumber: contacts.whatsappNumber
      });
    }

    // 2. If they already clicked this property, it's a free re-access. Just succeed!
    const [existing] = await pool.query(
      "SELECT id FROM contact_clicks WHERE user_id = ? AND property_id = ?",
      [req.userId, propertyId]
    );

    if (existing.length > 0) {
      const contacts = await getSellerContacts();
      return res.json({
        success: true,
        message: "Contact already unlocked previously",
        alreadyUnlocked: true,
        enquiryCreditsLeft: accessCheck.enquiryCreditsLeft,
        contact: contacts.contactNumber,
        whatsapp: contacts.whatsappNumber,
        contactNumber: contacts.contactNumber,
        whatsappNumber: contacts.whatsappNumber
      });
    }

    // 3. New unlock! Check if they have enquiry credits (or free subscription grant)
    if (!accessCheck.isFreeGranted && accessCheck.enquiryCreditsLeft <= 0) {
      return res.status(403).json({
        error: "You have 0 enquiry tokens remaining. Please top up your enquiry tokens to view contact details.",
        requiresTopUp: true,
        enquiryCreditsLeft: 0,
      });
    }

    let newCredits = accessCheck.enquiryCreditsLeft;

    // 4. Deduct 1 enquiry credit if not free granted
    if (!accessCheck.isFreeGranted) {
      await pool.query(
        "UPDATE users SET enquiry_credits_left = GREATEST(0, enquiry_credits_left - 1) WHERE id = ?",
        [req.userId]
      );
      newCredits = Math.max(0, accessCheck.enquiryCreditsLeft - 1);

      // Log credit transaction
      await pool.query(
        `INSERT INTO credit_transactions 
         (user_id, credit_type, transaction_type, amount_credits, balance_after, property_id, notes) 
         VALUES (?, 'enquiry', 'usage', -1, ?, ?, ?)`,
        [req.userId, newCredits, propertyId, `Unlocked contact details for property #${propertyId}`]
      );
    }

    // 5. Record the unlock in contact_clicks so subsequent access is free
    await pool.query(
      "INSERT IGNORE INTO contact_clicks (user_id, property_id) VALUES (?, ?)",
      [req.userId, propertyId]
    );

    if (req.body && req.body.interaction_type) {
      const iType = (req.body.interaction_type || "Call").toLowerCase() === "whatsapp" ? "WhatsApp" : "Call";
      await pool.query(
        "INSERT INTO property_leads (property_id, user_id, interaction_type) VALUES (?, ?, ?)",
        [propertyId, req.userId, iType]
      ).catch((err) => console.error("Error logging lead in click-inquiry:", err));
    }

    const contacts = await getSellerContacts();

    res.json({
      success: true,
      message: "Contact unlocked successfully! 1 token deducted.",
      enquiryCreditsLeft: newCredits,
      alreadyUnlocked: true,
      contact: contacts.contactNumber,
      whatsapp: contacts.whatsappNumber,
      contactNumber: contacts.contactNumber,
      whatsappNumber: contacts.whatsappNumber
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to unlock contact" });
  }
});

// POST /api/properties/:id/lead-interaction
router.post("/:id/lead-interaction", optionalAuth, async (req, res) => {
  try {
    const propertyId = Number(req.params.id);
    const interactionType = ((req.body && (req.body.interaction_type || req.body.type)) || "Call").toLowerCase() === "whatsapp" ? "WhatsApp" : "Call";
    const userId = req.userId || null;

    await pool.query(
      "INSERT INTO property_leads (property_id, user_id, interaction_type) VALUES (?, ?, ?)",
      [propertyId, userId, interactionType]
    );

    res.json({ success: true, message: "Interaction logged successfully" });
  } catch (err) {
    console.error("Error logging property lead interaction:", err);
    res.status(500).json({ error: "Failed to log interaction" });
  }
});

export default router;
