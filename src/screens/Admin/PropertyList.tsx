import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search,
  Plus,
  Tag,
  LayoutGrid,
  List,
  MapPin,
  Calendar,
  Phone,
  MoreVertical,
  Eye,
  Edit,
  Trash2,
  Share2,
  Building2,
  BedDouble,
  Bath,
  Maximize2,
  Check,
  Copy,
  X,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Download,
  Image as ImageIcon,
  Sparkles,
  Send,
  Youtube,
  UploadCloud,
  ShoppingBag,
  Store,
  RefreshCw,
  Users,
  Compass,
  Layers,
  ShieldCheck,
  Clock,
  User,
  Mail,
  Sliders,
  CheckSquare,
  Square
} from "lucide-react";
import { adminApi, AdminProperty, AdminPropertyLead } from "@/lib/adminApi";
import { mediaUrl, api, ApiPropertyType, getApiUrl } from "@/lib/api";

const statusOptions = [
  { label: "All Statuses", value: "All" },
  { label: "For Sale", value: "For Sale" },
  { label: "For Rent", value: "For Rent" },
  { label: "Pending", value: "Pending" },
  { label: "Active", value: "Active" },
  { label: "Sold", value: "Sold" },
  { label: "Rejected", value: "Rejected" },
];

const propertyTypes = [
  "House",
  "Villa",
  "Apartment",
  "Independent House / Villa",
  "Plot / Land",
  "Land",
  "Commercial Space",
  "Builder Floor",
  "Farmhouse"
];

const KERALA_DISTRICTS = [
  "Thiruvananthapuram",
  "Kollam",
  "Pathanamthitta",
  "Alappuzha",
  "Kottayam",
  "Idukki",
  "Ernakulam",
  "Thrissur",
  "Palakkad",
  "Malappuram",
  "Kozhikode",
  "Wayanad",
  "Kannur",
  "Kasaragod"
];

const FACING_OPTIONS = [
  "Road Facing",
  "East",
  "West",
  "North",
  "South",
  "North-East",
  "North-West",
  "South-East",
  "South-West"
];

const FURNISHING_OPTIONS = [
  "Unfurnished",
  "Semi-Furnished",
  "Fully Furnished"
];

const LAND_TYPE_OPTIONS = ["Land", "Paddy", "Both"];

const AREA_UNIT_OPTIONS = ["Cents", "sq.ft.", "Acres", "Ground", "Guntha"];

const LISTING_ROLE_OPTIONS = ["Owner", "Broker", "Agency", "Builder"];

const PROPERTY_AGE_OPTIONS = [
  "New",
  "Under Construction",
  "1-2 Years",
  "3-5 Years",
  "5-10 Years",
  "10+ Years"
];

// Helper to convert an image URL into a Blob (handles CORS or canvas fallback)
async function getImageBlob(imageUrl: string): Promise<Blob | null> {
  if (!imageUrl) return null;
  try {
    const res = await fetch(imageUrl, { mode: "cors" });
    if (res.ok) {
      return await res.blob();
    }
  } catch (err) {
    // fallback to canvas
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((blob) => resolve(blob), "image/png");
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = imageUrl;
  });
}

// Copy image to system clipboard so user can press Ctrl+V in WhatsApp Web
async function copyImageToClipboard(imageUrl: string): Promise<boolean> {
  try {
    const blob = await getImageBlob(imageUrl);
    if (!blob) return false;

    let pngBlob = blob;
    if (blob.type !== "image/png") {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
        img.src = URL.createObjectURL(blob);
      });
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const converted = await new Promise<Blob | null>((res) =>
          canvas.toBlob(res, "image/png")
        );
        if (converted) pngBlob = converted;
      }
    }

    if (navigator.clipboard && typeof (window as any).ClipboardItem !== "undefined") {
      const item = new (window as any).ClipboardItem({ "image/png": pngBlob });
      await navigator.clipboard.write([item]);
      return true;
    }
  } catch (err) {
    console.warn("Clipboard image write not permitted:", err);
  }
  return false;
}

export default function PropertyList() {
  const navigate = useNavigate();
  const [properties, setProperties] = useState<AdminProperty[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState("");
  const [phoneSearchTerm, setPhoneSearchTerm] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("All");
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Action Menu & Sharing State
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const [shareProperty, setShareProperty] = useState<AdminProperty | null>(null);
  const [deletePropertyItem, setDeletePropertyItem] = useState<AdminProperty | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [copiedState, setCopiedState] = useState<"text" | "link" | "image" | "download" | null>(null);
  const [sharingWithImage, setSharingWithImage] = useState(false);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [statusUpdatingId, setStatusUpdatingId] = useState<number | null>(null);
  const [isPostingFb, setIsPostingFb] = useState<number | null>(null);
  const [fbPostSuccess, setFbPostSuccess] = useState<{ propertyId: number; postUrl: string } | null>(null);

  // Facebook Marketplace State
  const [isPushingMarketplace, setIsPushingMarketplace] = useState<number | null>(null);
  const [marketplaceModalData, setMarketplaceModalData] = useState<any | null>(null);
  const [marketplaceAutoSync, setMarketplaceAutoSync] = useState(false);
  const [marketplaceFeedUrl, setMarketplaceFeedUrl] = useState("https://api.airaproperties.in/api/feeds/facebook-marketplace.xml");
  const [copiedMarketplaceField, setCopiedMarketplaceField] = useState<string | null>(null);
  const [showFeedGuide, setShowFeedGuide] = useState(false);

  // Edit Property Modal State (Admin editing all details, images, youtube_url, status & specs)
  const [allPropertyTypes, setAllPropertyTypes] = useState<string[]>(propertyTypes);
  const [editPropertyItem, setEditPropertyItem] = useState<AdminProperty | null>(null);
  const [fullPropertyData, setFullPropertyData] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editIsPriceNegotiable, setEditIsPriceNegotiable] = useState(false);
  const [editPropertyType, setEditPropertyType] = useState("House");
  const [editPurpose, setEditPurpose] = useState("For Sale");
  const [editAreaSqft, setEditAreaSqft] = useState("");
  const [editLandArea, setEditLandArea] = useState("");
  const [editAreaUnit, setEditAreaUnit] = useState("Cents");
  const [editBuildingArea, setEditBuildingArea] = useState("");
  const [editLandType, setEditLandType] = useState("");
  const [editBedrooms, setEditBedrooms] = useState("");
  const [editBathrooms, setEditBathrooms] = useState("");
  const [editFurnishing, setEditFurnishing] = useState("");
  const [editFacing, setEditFacing] = useState("Road Facing");
  const [editPropertyAge, setEditPropertyAge] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editDistrict, setEditDistrict] = useState("");
  const [editState, setEditState] = useState("Kerala");
  const [editLatitude, setEditLatitude] = useState("");
  const [editLongitude, setEditLongitude] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editYoutubeUrl, setEditYoutubeUrl] = useState("");
  const [editStatus, setEditStatus] = useState("Active");
  const [editListingRole, setEditListingRole] = useState("Owner");
  const [editOwnerName, setEditOwnerName] = useState("");
  const [editContactNumber, setEditContactNumber] = useState("");
  const [editWhatsappNumber, setEditWhatsappNumber] = useState("");
  const [editUseAdminContact, setEditUseAdminContact] = useState(false);
  const [editIsFeatured, setEditIsFeatured] = useState(false);
  const [existingMedia, setExistingMedia] = useState<{ id: number; url: string; media_type?: string }[]>([]);
  const [deletedMediaIds, setDeletedMediaIds] = useState<number[]>([]);
  const [newImageFiles, setNewImageFiles] = useState<File[]>([]);
  const [newImagePreviews, setNewImagePreviews] = useState<string[]>([]);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isLoadingEditDetails, setIsLoadingEditDetails] = useState(false);

  // Property Leads Modal State
  const [leadsModalProperty, setLeadsModalProperty] = useState<AdminProperty | null>(null);
  const [propertyLeads, setPropertyLeads] = useState<AdminPropertyLead[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(false);

  const openLeadsModal = async (property: AdminProperty) => {
    setLeadsModalProperty(property);
    setLoadingLeads(true);
    try {
      const leads = await adminApi.getPropertyLeads(property.id);
      setPropertyLeads(leads);
    } catch (err) {
      console.error("Failed to load property leads:", err);
      setPropertyLeads([]);
    } finally {
      setLoadingLeads(false);
    }
  };

  const getTodayString = () => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  const getYesterdayString = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  const handleQuickDate = (preset: "today" | "yesterday" | "clear") => {
    if (preset === "clear") {
      setSelectedDate("");
    } else if (preset === "today") {
      setSelectedDate(getTodayString());
    } else if (preset === "yesterday") {
      setSelectedDate(getYesterdayString());
    }
  };

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const data = await adminApi.getProperties({
        search: searchTerm,
        status: selectedStatus,
        date: selectedDate,
        phone: phoneSearchTerm,
      });
      // Sort with user last uploaded property first (newest created_at, then highest id)
      data.sort((a, b) => {
        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
        if (timeB !== timeA) return timeB - timeA;
        return (Number(b.id) || 0) - (Number(a.id) || 0);
      });
      setProperties(data);
    } catch (err: any) {
      console.error("Error fetching properties:", err);
      setError("Failed to load properties. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    adminApi.getFbMarketplaceStatus()
      .then((status) => {
        if (status) {
          setMarketplaceAutoSync(status.autoSync);
          if (status.feedUrlXml) setMarketplaceFeedUrl(status.feedUrlXml);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    api.fetchPropertyTypes()
      .then((data: ApiPropertyType[]) => {
        if (data && data.length > 0) {
          setAllPropertyTypes(Array.from(new Set([...propertyTypes, ...data.map((d: ApiPropertyType) => d.name)])));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
      setCurrentPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm, phoneSearchTerm, selectedDate, selectedStatus]);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside() {
      setIsStatusDropdownOpen(false);
      setActiveMenuId(null);
    }
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, []);

  // Format price in Indian Rupee format
  const formatPrice = (priceVal: number | string) => {
    const num = Number(priceVal) || 0;
    const formatted = Math.round(num).toLocaleString("en-IN");
    if (num >= 10000000) return `₹${formatted} Cr`;
    if (num >= 100000) return `₹${formatted} L`;
    if (num >= 1000) return `₹${formatted} K`;
    return `₹${formatted}`;
  };

  // Format posted date
  const formatPostedDate = (dateStr?: string) => {
    if (!dateStr) return "Recently";
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "Recently";
    }
  };

  // Open Edit Modal for Admin
  async function openEditModal(p: AdminProperty) {
    setActiveMenuId(null);
    setEditPropertyItem(p);
    setFullPropertyData(p);
    setEditTitle(p.title || "");
    setEditPrice(String(p.price || ""));
    setEditIsPriceNegotiable(Boolean((p as any).is_price_negotiable));
    setEditPropertyType(p.property_type || p.propertyType || "House");
    setEditPurpose(p.purpose || "For Sale");
    setEditAreaSqft(String(p.area_sqft || p.areaSqft || ""));
    setEditLandArea((p as any).land_area || (p as any).landArea || "");
    setEditAreaUnit((p as any).area_unit || (p as any).areaUnit || "Cents");
    setEditBuildingArea((p as any).building_area || (p as any).buildingArea || "");
    setEditLandType((p as any).land_type || (p as any).landType || "");
    setEditBedrooms(p.bedrooms !== undefined && p.bedrooms !== null ? String(p.bedrooms) : "");
    setEditBathrooms(p.bathrooms !== undefined && p.bathrooms !== null ? String(p.bathrooms) : "");
    setEditFurnishing(p.furnishing || "");
    setEditFacing(p.facing || "Road Facing");
    setEditPropertyAge((p as any).property_age || (p as any).propertyAge || "");
    setEditAddress(p.address || "");
    setEditDistrict(p.district || "");
    setEditState(p.state || "Kerala");
    setEditLatitude((p as any).latitude ? String((p as any).latitude) : "");
    setEditLongitude((p as any).longitude ? String((p as any).longitude) : "");
    setEditDescription((p as any).description || "");
    setEditYoutubeUrl((p as any).youtube_url || (p as any).youtubeUrl || "");
    setEditStatus(p.status || "Active");
    setEditListingRole(p.listing_role || (p as any).user_role || "Owner");
    setEditOwnerName((p as any).owner_name || (p as any).broker_name || (p as any).agency_name || p.uploader_name || "");
    setEditContactNumber(p.contact_number || p.uploader_phone || "");
    setEditWhatsappNumber(p.whatsapp_number || (p as any).uploader_whatsapp || "");
    setEditUseAdminContact(Boolean((p as any).use_admin_contact));
    setEditIsFeatured(Boolean((p as any).is_featured));
    setDeletedMediaIds([]);
    setNewImageFiles([]);
    setNewImagePreviews([]);

    setIsLoadingEditDetails(true);
    try {
      const full = await adminApi.getProperty(p.id);
      setFullPropertyData(full);
      if (full.media && Array.isArray(full.media)) {
        setExistingMedia(full.media);
      } else if (p.images) {
        setExistingMedia(p.images.map((url, i) => ({ id: i + 1, url })));
      }
      if (full.title) setEditTitle(full.title);
      if (full.price !== undefined) setEditPrice(String(full.price));
      if (full.is_price_negotiable !== undefined) setEditIsPriceNegotiable(Boolean(full.is_price_negotiable));
      if (full.property_type) setEditPropertyType(full.property_type);
      if (full.purpose) setEditPurpose(full.purpose);
      if (full.youtube_url) setEditYoutubeUrl(full.youtube_url);
      if (full.description) setEditDescription(full.description);
      if (full.area_sqft !== undefined) setEditAreaSqft(String(full.area_sqft));
      if (full.status) setEditStatus(full.status);
      if (full.address) setEditAddress(full.address);
      if (full.district) setEditDistrict(full.district);
      if (full.state) setEditState(full.state);
      if (full.bedrooms !== undefined) setEditBedrooms(String(full.bedrooms));
      if (full.bathrooms !== undefined) setEditBathrooms(String(full.bathrooms));
      if (full.furnishing) setEditFurnishing(full.furnishing);
      if (full.facing) setEditFacing(full.facing);
      if (full.property_age) setEditPropertyAge(full.property_age);
      if (full.land_type) setEditLandType(full.land_type);
      if (full.land_area) setEditLandArea(full.land_area);
      if (full.area_unit) setEditAreaUnit(full.area_unit);
      if (full.building_area) setEditBuildingArea(full.building_area);
      if (full.listing_role) setEditListingRole(full.listing_role);
      if (full.owner_name) setEditOwnerName(full.owner_name);
      if (full.contact_number) setEditContactNumber(full.contact_number);
      if (full.whatsapp_number) setEditWhatsappNumber(full.whatsapp_number);
      if (full.use_admin_contact !== undefined) setEditUseAdminContact(Boolean(full.use_admin_contact));
      if (full.latitude) setEditLatitude(String(full.latitude));
      if (full.longitude) setEditLongitude(String(full.longitude));
      if (full.is_featured !== undefined) setEditIsFeatured(Boolean(full.is_featured));
    } catch {
      if (p.images) {
        setExistingMedia(p.images.map((url, i) => ({ id: i + 1, url })));
      }
    } finally {
      setIsLoadingEditDetails(false);
    }
  }

  // Handle media deletions in edit modal
  function handleDeleteExistingMedia(mediaId: number) {
    setDeletedMediaIds((prev) => [...prev, mediaId]);
    setExistingMedia((prev) => prev.filter((m) => m.id !== mediaId));
  }

  // Handle adding new image files in edit modal
  function handleAddNewFiles(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    setNewImageFiles((prev) => [...prev, ...files]);
    const previews = files.map((f) => URL.createObjectURL(f));
    setNewImagePreviews((prev) => [...prev, ...previews]);
  }

  // Remove newly added image file before saving
  function handleRemoveNewFile(idx: number) {
    setNewImageFiles((prev) => prev.filter((_, i) => i !== idx));
    setNewImagePreviews((prev) => prev.filter((_, i) => i !== idx));
  }

  // Save changes from Admin Edit Modal
  async function handleSavePropertyEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editPropertyItem) return;
    setIsSavingEdit(true);
    try {
      const formData = new FormData();
      formData.append("title", editTitle);
      formData.append("price", editPrice);
      formData.append("is_price_negotiable", editIsPriceNegotiable ? "1" : "0");
      formData.append("property_type", editPropertyType);
      formData.append("purpose", editPurpose);
      formData.append("area_sqft", editAreaSqft);
      formData.append("land_area", editLandArea);
      formData.append("area_unit", editAreaUnit);
      formData.append("building_area", editBuildingArea);
      formData.append("land_type", editLandType);
      formData.append("bedrooms", editBedrooms);
      formData.append("bathrooms", editBathrooms);
      formData.append("furnishing", editFurnishing);
      formData.append("facing", editFacing);
      formData.append("property_age", editPropertyAge);
      formData.append("address", editAddress);
      formData.append("district", editDistrict);
      formData.append("state", editState);
      formData.append("latitude", editLatitude);
      formData.append("longitude", editLongitude);
      formData.append("listing_role", editListingRole);
      formData.append("owner_name", editOwnerName);
      formData.append("contact_number", editContactNumber);
      formData.append("whatsapp_number", editWhatsappNumber);
      formData.append("use_admin_contact", editUseAdminContact ? "1" : "0");
      formData.append("is_featured", editIsFeatured ? "1" : "0");
      formData.append("description", editDescription);
      formData.append("youtube_url", editYoutubeUrl);
      formData.append("status", editStatus);
      formData.append("deleted_media_ids", JSON.stringify(deletedMediaIds));

      for (const file of newImageFiles) {
        formData.append("media", file);
      }

      await adminApi.updateProperty(editPropertyItem.id, formData);
      await loadData();
      setEditPropertyItem(null);
      alert("Property listing updated successfully!");
    } catch (err: any) {
      alert(err.message || "Failed to update property.");
    } finally {
      setIsSavingEdit(false);
    }
  }

  // Build social share details
  const getShareDetails = (p: AdminProperty) => {
    const siteUrl = window.location.origin;
    const propertyLink = `${siteUrl}/property/${p.id}`;
    const shareUrl = `${getApiUrl()}/api/share/property/${p.id}`;
    const firstImage = p.images && p.images.length > 0 ? p.images[0] : null;
    const fullImageUrl = firstImage ? mediaUrl(firstImage) : "";
    const pType = p.property_type || p.propertyType || "Property";
    const pPrice = formatPrice(p.price);
    const pLocation = [p.address, p.district, p.state].filter(Boolean).join(", ");
    const uploader = p.uploader_name || p.owner_name || "Owner";
    const userType = p.listing_role || p.user_role || "Owner";
    const contactPhone = p.contact_number || (p as any).contactNumber || p.uploader_phone || p.whatsapp_number || (p as any).whatsappNumber || (p as any).owner_phone || "";
    
    const specsList: string[] = [];
    if (p.bedrooms) specsList.push(`${p.bedrooms} Beds`);
    if (p.bathrooms) specsList.push(`${p.bathrooms} Baths`);
    if (p.area_sqft || p.areaSqft) specsList.push(`${p.area_sqft || p.areaSqft} sq.ft`);
    const specsText = specsList.length > 0 ? `\n📐 Specs: ${specsList.join(" • ")}` : "";
    const photoLine = fullImageUrl ? `\n📸 Photo: ${fullImageUrl}` : "";
    const contactLine = contactPhone ? `\n📞 Contact: ${contactPhone}` : "";

    const messageText = `🏡 *${p.title}*\n` +
      `🏷️ Property Type: ${pType} (${p.purpose || "For Sale"})\n` +
      `📍 Location: ${pLocation}\n` +
      `💰 Price: ${pPrice}${specsText}\n` +
      `👤 Listed by: ${uploader} (${userType})${contactLine}${photoLine}\n\n` +
      `🔗 View Full Listing & Details:\n${propertyLink}`;

    return {
      title: p.title,
      link: propertyLink,
      shareUrl,
      imageUrl: fullImageUrl,
      messageText,
      price: pPrice,
      location: pLocation,
      type: pType,
      purpose: p.purpose || "For Sale",
      uploader,
      userType,
      contactPhone,
    };
  };

  // 1-Click Share with Image (Files Web Share or Auto-Clipboard + WhatsApp)
  const handleShareWithImage = async (p: AdminProperty) => {
    setSharingWithImage(true);
    setShareNotice(null);
    try {
      const { title, messageText, link, imageUrl } = getShareDetails(p);

      if (imageUrl) {
        const blob = await getImageBlob(imageUrl);
        if (blob) {
          const file = new File(
            [blob],
            `property_${p.id}.png`,
            { type: "image/png" }
          );

          if ((navigator as any).canShare && (navigator as any).canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title,
              text: messageText,
              url: link,
            });
            return;
          }

          const copied = await copyImageToClipboard(imageUrl);
          if (copied) {
            setShareNotice("📸 Image copied to clipboard! Paste (Ctrl+V) in your WhatsApp chat.");
          }
        }
      }

      const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(messageText)}`;
      window.open(waUrl, "_blank");
    } catch (err: any) {
      if (err.name !== "AbortError") {
        console.error("Share error:", err);
      }
    } finally {
      setSharingWithImage(false);
    }
  };

  // WhatsApp share
  const handleShareWhatsApp = async (p: AdminProperty) => {
    const { messageText, imageUrl } = getShareDetails(p);
    if (imageUrl) {
      copyImageToClipboard(imageUrl).then((copied) => {
        if (copied) {
          setShareNotice("📸 Image copied to clipboard! Paste (Ctrl+V) directly into WhatsApp chat to send the photo.");
        }
      });
    }
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(messageText)}`;
    window.open(waUrl, "_blank");
  };

  // 1-Click Auto-Post directly to Facebook Page
  const handleAutoPostFacebook = async (p: AdminProperty) => {
    try {
      setIsPostingFb(p.id);
      setShareNotice(null);
      const res = await adminApi.publishToFacebook(p.id);
      setFbPostSuccess({ propertyId: p.id, postUrl: res.postUrl });
      setShareNotice(`🚀 Successfully published "${p.title}" to Facebook Page!`);
    } catch (err: any) {
      alert(`Failed to publish to Facebook: ${err.message}`);
    } finally {
      setIsPostingFb(null);
    }
  };

  // Facebook Marketplace 1-Click Push
  const handlePushFbMarketplace = async (p: AdminProperty) => {
    try {
      setIsPushingMarketplace(p.id);
      setShareNotice(null);
      const res = await adminApi.pushToFbMarketplace(p.id);

      // Copy description to clipboard immediately
      if (navigator.clipboard && res.property?.description) {
        await navigator.clipboard.writeText(res.property.description).catch(() => {});
      }

      // Open Facebook Marketplace create page in a new window
      if (res.marketplaceCreateUrl) {
        window.open(res.marketplaceCreateUrl, "_blank");
      }

      setMarketplaceModalData(res);
      setShareNotice("🚀 Opened Facebook Marketplace! Details copied. Paste directly into Marketplace.");
    } catch (err: any) {
      alert(`Failed to push to Facebook Marketplace: ${err.message}`);
    } finally {
      setIsPushingMarketplace(null);
    }
  };

  // Toggle Automated Marketplace Sync
  const handleToggleMarketplaceAutoSync = async () => {
    try {
      const res = await adminApi.toggleFbMarketplaceAutoSync();
      setMarketplaceAutoSync(res.autoSync);
      setShareNotice(res.message);
    } catch (err: any) {
      alert(`Failed to update auto-sync: ${err.message}`);
    }
  };

  // Helper to copy specific field in Marketplace assistant
  const copyMarketplaceValue = async (field: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMarketplaceField(field);
      setTimeout(() => setCopiedMarketplaceField(null), 2000);
    } catch (err) {
      console.error("Copy error:", err);
    }
  };

  // Download all property images
  const handleDownloadPropertyImages = async (images: string[], title: string) => {
    if (!images || images.length === 0) return;
    try {
      for (let i = 0; i < Math.min(images.length, 5); i++) {
        const link = document.createElement("a");
        link.href = images[i];
        link.download = `${title.replace(/[^a-zA-Z0-9]/g, "_")}_photo_${i + 1}.jpg`;
        link.target = "_blank";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Facebook share with full details & photo
  const handleShareFacebook = async (p: AdminProperty) => {
    const { link, shareUrl, messageText, title, location, type, price, contactPhone, imageUrl, purpose } = getShareDetails(p);

    // Auto-copy details and contact to clipboard so user can effortlessly paste into "What's on your mind"
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(messageText);
      }
      if (imageUrl) {
        await copyImageToClipboard(imageUrl);
      }
      setShareNotice("📋 Property type, location, photo & contact number copied! (Paste into \"What's on your mind\" if Facebook doesn't auto-fill).");
    } catch (e) {
      // Ignore clipboard fail
    }

    const fbQuote = `${title}\n🏷️ ${type} (${purpose}) in ${location}\n💰 Price: ${price}\n📞 Contact: ${contactPhone || "Available on listing"}\n🔗 ${link}`;
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(fbQuote)}`;
    window.open(fbUrl, "_blank", "width=620,height=580");
  };

  // Twitter/X share
  const handleShareTwitter = (p: AdminProperty) => {
    const { title, link, price, location } = getShareDetails(p);
    const tweet = `Check out this property: ${title} in ${location} for ${price}!`;
    const twUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweet)}&url=${encodeURIComponent(link)}`;
    window.open(twUrl, "_blank", "width=600,height=500");
  };

  // Pinterest share
  const handleSharePinterest = (p: AdminProperty) => {
    const { title, link, imageUrl } = getShareDetails(p);
    const pinUrl = `https://pinterest.com/pin/create/button/?url=${encodeURIComponent(link)}&media=${encodeURIComponent(imageUrl)}&description=${encodeURIComponent(title)}`;
    window.open(pinUrl, "_blank", "width=750,height=600");
  };

  // Telegram share
  const handleShareTelegram = (p: AdminProperty) => {
    const { messageText, link } = getShareDetails(p);
    const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(messageText)}`;
    window.open(tgUrl, "_blank");
  };

  // LinkedIn share
  const handleShareLinkedIn = (p: AdminProperty) => {
    const { link } = getShareDetails(p);
    const liUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`;
    window.open(liUrl, "_blank", "width=600,height=500");
  };

  // Copy Image to clipboard
  const handleCopyImage = async (p: AdminProperty) => {
    const { imageUrl } = getShareDetails(p);
    if (!imageUrl) return;
    const success = await copyImageToClipboard(imageUrl);
    if (success) {
      setCopiedState("image");
      setShareNotice("📸 Photo copied to clipboard! You can paste (Ctrl+V) it anywhere.");
      setTimeout(() => setCopiedState(null), 2500);
    } else {
      handleDownloadImage(p);
    }
  };

  // Download property image
  const handleDownloadImage = async (p: AdminProperty) => {
    const { imageUrl, title } = getShareDetails(p);
    if (!imageUrl) return;
    try {
      const res = await fetch(imageUrl);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title.replace(/[^a-zA-Z0-9]/g, "_")}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      setCopiedState("download");
      setTimeout(() => setCopiedState(null), 2500);
    } catch {
      window.open(imageUrl, "_blank");
    }
  };

  // Copy full details to clipboard
  const handleCopyText = (p: AdminProperty) => {
    const { messageText } = getShareDetails(p);
    navigator.clipboard.writeText(messageText);
    setCopiedState("text");
    setTimeout(() => setCopiedState(null), 2500);
  };

  // Copy link only
  const handleCopyLink = (p: AdminProperty) => {
    const { link } = getShareDetails(p);
    navigator.clipboard.writeText(link);
    setCopiedState("link");
    setTimeout(() => setCopiedState(null), 2500);
  };

  // Delete property
  const handleDeleteConfirm = async () => {
    if (!deletePropertyItem) return;
    setIsDeleting(true);
    try {
      await adminApi.deleteProperty(deletePropertyItem.id);
      setProperties((prev) => prev.filter((item) => item.id !== deletePropertyItem.id));
      setDeletePropertyItem(null);
    } catch (err: any) {
      alert("Failed to delete property. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  // Quick status update from 3-dots action menu
  const handleStatusChange = async (id: number, newStatus: string) => {
    setStatusUpdatingId(id);
    try {
      await adminApi.updatePropertyStatus(id, newStatus);
      setProperties((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: newStatus as any } : item))
      );
      if (newStatus === "Rejected") {
        alert("Listing marked as Rejected. It is now hidden from all frontend users and moved into the uploader's pending queue for re-publishing.");
      }
    } catch (err) {
      alert("Failed to update status.");
    } finally {
      setStatusUpdatingId(null);
      setActiveMenuId(null);
    }
  };

  // Pagination calculation
  const totalItems = properties.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
  const currentItems = properties.slice(startIndex, endIndex);

  return (
    <div className="w-full flex flex-col gap-5 font-sans">
      {/* Top Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
            Property List
          </h1>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mt-1">
            <Link to="/admin" className="hover:text-emerald-600 transition-colors">
              Dashboard
            </Link>
            <span>&gt;</span>
            <span className="text-slate-800 font-semibold">Property List</span>
          </div>
        </div>

        <Link
          to="/add-property"
          className="inline-flex items-center justify-center gap-2 bg-[#5cb85c] hover:bg-[#4ea74e] text-white px-5 py-2.5 rounded-full text-xs md:text-sm font-bold shadow-sm transition-all active:scale-[0.98] self-start sm:self-auto cursor-pointer"
        >
          <Plus size={16} strokeWidth={2.5} />
          <span>Add Properties</span>
        </Link>
      </div>

      {/* Control Bar: Search, Phone Search, Date Filter, Status Filter & View Toggle */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3 sm:p-4 shadow-xs flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Left search tools: Main Search & Phone Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 max-w-2xl">
            {/* General Search Input */}
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Search properties (title, district, owner)..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-full pl-4 pr-9 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
              />
              {searchTerm ? (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
                >
                  <X size={14} />
                </button>
              ) : (
                <Search
                  size={15}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
              )}
            </div>

            {/* Dedicated Phone Number Search */}
            <div className="relative sm:w-60">
              <input
                type="text"
                placeholder="Search by phone number..."
                value={phoneSearchTerm}
                onChange={(e) => setPhoneSearchTerm(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-full pl-8 pr-8 py-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
              />
              <Phone
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-600 pointer-events-none"
              />
              {phoneSearchTerm && (
                <button
                  type="button"
                  onClick={() => setPhoneSearchTerm("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Right Tools: Date Picker, Status Dropdown & View Mode */}
          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5">
            {/* Date Filter Picker */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-full px-3 py-1.5 focus-within:border-emerald-500 focus-within:bg-white transition-all">
              <Calendar size={14} className="text-emerald-600 shrink-0" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-xs text-slate-700 font-medium outline-none cursor-pointer"
                title="Filter by upload date"
              />
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => setSelectedDate("")}
                  title="Clear date filter"
                  className="p-0.5 hover:bg-slate-200 rounded-full text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Status Dropdown */}
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setIsStatusDropdownOpen(!isStatusDropdownOpen)}
                className="inline-flex items-center gap-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 px-3.5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer"
              >
                <Tag size={13} className="text-slate-500" />
                <span>{selectedStatus === "All" ? "Status" : selectedStatus}</span>
                <ChevronRight
                  size={13}
                  className={`transition-transform duration-200 ${
                    isStatusDropdownOpen ? "rotate-90" : "rotate-0"
                  }`}
                />
              </button>

              {isStatusDropdownOpen && (
                <div className="absolute right-0 top-full mt-2 w-44 bg-white rounded-2xl border border-slate-100 shadow-xl py-2 z-40 animate-in fade-in zoom-in-95 duration-150">
                  {statusOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setSelectedStatus(opt.value);
                        setIsStatusDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-4 py-2 text-xs font-semibold text-left transition-colors cursor-pointer ${
                        selectedStatus === opt.value
                          ? "text-emerald-600 bg-emerald-50/60 font-bold"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selectedStatus === opt.value && <Check size={14} className="text-emerald-600" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* View Toggles (Grid / List) */}
            <div className="flex items-center gap-1 bg-slate-100/90 border border-slate-200/80 p-1 rounded-full">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                title="Grid View"
                className={`p-1.5 rounded-full transition-all cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-[#5cb85c] text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <LayoutGrid size={15} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                title="List View"
                className={`p-1.5 rounded-full transition-all cursor-pointer ${
                  viewMode === "list"
                    ? "bg-[#5cb85c] text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <List size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* Quick Date Presets & Filter Active Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">Quick Dates:</span>
            <button
              type="button"
              onClick={() => handleQuickDate("today")}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                selectedDate === getTodayString()
                  ? "bg-emerald-600 text-white font-bold shadow-2xs"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700"
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => handleQuickDate("yesterday")}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                selectedDate === getYesterdayString()
                  ? "bg-emerald-600 text-white font-bold shadow-2xs"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700"
              }`}
            >
              Yesterday
            </button>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate("")}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-600 hover:bg-rose-100 transition-all cursor-pointer flex items-center gap-1"
              >
                <span>Clear Date ({selectedDate})</span>
                <X size={11} />
              </button>
            )}
          </div>

          {(searchTerm || phoneSearchTerm || selectedDate || selectedStatus !== "All") && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setPhoneSearchTerm("");
                setSelectedDate("");
                setSelectedStatus("All");
              }}
              className="text-[11px] font-bold text-slate-500 hover:text-rose-600 transition-colors cursor-pointer flex items-center gap-1"
            >
              <RefreshCw size={11} />
              <span>Reset All Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area: Table / Grid */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Loading properties catalog...</p>
        </div>
      ) : error ? (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-center text-rose-700 text-xs font-bold">
          {error}
        </div>
      ) : properties.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 flex flex-col items-center justify-center text-center gap-2">
          <Building2 size={40} className="text-slate-300" />
          <h3 className="text-sm font-bold text-slate-800 mt-2">No Properties Found</h3>
          <p className="text-xs text-slate-500 max-w-sm">
            {searchTerm || phoneSearchTerm || selectedDate || selectedStatus !== "All"
              ? "No property matches your search criteria, phone number, date, or status filter. Try clearing filters."
              : "No property listings are currently present."}
          </p>
        </div>
      ) : viewMode === "list" ? (
        /* TABLE VIEW matching User Screenshot */
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                  <th className="py-4 px-4 sm:px-6">PROPERTY</th>
                  <th className="py-4 px-4">Posted Date</th>
                  <th className="py-4 px-4">TYPE</th>
                  <th className="py-4 px-4">PRICE</th>
                  <th className="py-4 px-4">User Type</th>
                  <th className="py-4 px-4 text-center">LEADS</th>
                  <th className="py-4 px-4 sm:px-6 text-right">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {currentItems.map((p) => {
                  const firstImage = p.images && p.images.length > 0 ? p.images[0] : null;
                  const locationDisplay = [p.address, p.district].filter(Boolean).join(", ") || p.district || "Kerala";
                  const pType = p.property_type || p.propertyType || "Property";
                  const userType = p.listing_role || p.user_role || "Owner";
                  const uploaderName = p.uploader_name || "Owner";
                  const initial = uploaderName ? uploaderName.charAt(0).toUpperCase() : "U";

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* PROPERTY */}
                      <td className="py-3.5 px-4 sm:px-6 min-w-[240px]">
                        <div className="flex items-center gap-3">
                          <Link
                            to={`/property/${p.id}`}
                            className="w-14 h-14 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 block group relative"
                          >
                            {firstImage ? (
                              <img
                                src={mediaUrl(firstImage)}
                                alt={p.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-400">
                                <Building2 size={22} />
                              </div>
                            )}
                          </Link>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-slate-900 text-white font-mono">
                                #{p.id}
                              </span>
                              <Link
                                to={`/property/${p.id}`}
                                className="font-bold text-slate-900 text-xs sm:text-sm hover:text-emerald-600 transition-colors truncate"
                              >
                                {p.title}
                              </Link>
                              {p.is_featured ? (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-amber-500 text-white">
                                  Featured
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-1 truncate">
                              <MapPin size={12} className="shrink-0 text-slate-400" />
                              <span className="truncate">{locationDisplay}</span>
                            </div>
                            {/* Specs micro-badges showing all user uploaded data */}
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-1 font-medium flex-wrap">
                              {p.bedrooms ? (
                                <span className="inline-flex items-center gap-0.5 bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                                  <BedDouble size={11} className="text-slate-500" /> {p.bedrooms} Beds
                                </span>
                              ) : null}
                              {p.bathrooms ? (
                                <span className="inline-flex items-center gap-0.5 bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                                  <Bath size={11} className="text-slate-500" /> {p.bathrooms} Baths
                                </span>
                              ) : null}
                              {p.land_area ? (
                                <span className="inline-flex items-center gap-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded font-semibold">
                                  <Maximize2 size={10} /> Land: {p.land_area} {p.area_unit || "Cents"}
                                </span>
                              ) : (p.area_sqft || p.areaSqft) ? (
                                <span className="inline-flex items-center gap-0.5 bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                                  <Maximize2 size={10} className="text-slate-500" /> {p.area_sqft || p.areaSqft} sqft
                                </span>
                              ) : null}
                              {p.building_area ? (
                                <span className="inline-flex items-center gap-0.5 bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                                  Built: {p.building_area}
                                </span>
                              ) : null}
                              <span className="inline-flex items-center gap-0.5 bg-blue-50 text-blue-800 border border-blue-200 px-1.5 py-0.5 rounded font-medium">
                                <Compass size={10} className="text-blue-600" /> {p.facing || "Road Facing"}
                              </span>
                              {p.land_type ? (
                                <span className="inline-flex items-center gap-0.5 bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded font-medium">
                                  <Layers size={10} className="text-amber-600" /> {p.land_type}
                                </span>
                              ) : null}
                              {p.furnishing ? (
                                <span className="inline-flex items-center gap-0.5 bg-purple-50 text-purple-800 border border-purple-200 px-1.5 py-0.5 rounded font-medium">
                                  <ShieldCheck size={10} className="text-purple-600" /> {p.furnishing}
                                </span>
                              ) : null}
                              {p.youtube_url ? (
                                <span className="inline-flex items-center gap-0.5 bg-rose-50 text-rose-700 border border-rose-200 px-1.5 py-0.5 rounded font-bold text-[9px]">
                                  <Youtube size={10} /> Video
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Posted Date */}
                      <td className="py-3.5 px-4 whitespace-nowrap min-w-[120px]">
                        <div className="flex items-center gap-1.5 text-slate-600 font-medium">
                          <Calendar size={13} className="text-slate-400 shrink-0" />
                          <span>{formatPostedDate(p.created_at)}</span>
                        </div>
                      </td>

                      {/* TYPE */}
                      <td className="py-3.5 px-4 whitespace-nowrap min-w-[130px]">
                        <div className="flex flex-col gap-1 items-start">
                          <span className="font-semibold text-slate-800">{pType}</span>
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              p.purpose === "For Rent"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-sky-50 text-sky-700 border-sky-200"
                            }`}
                          >
                            {p.purpose || "For Sale"}
                          </span>
                        </div>
                      </td>

                      {/* PRICE */}
                      <td className="py-3.5 px-4 whitespace-nowrap min-w-[110px]">
                        <div className="flex flex-col items-start gap-0.5">
                          <span className="font-extrabold text-slate-900 text-xs sm:text-sm">
                            {formatPrice(p.price)}
                          </span>
                          {(p.is_price_negotiable === 1 || p.is_price_negotiable === true || p.is_price_negotiable === "1") && (
                            <span className="inline-block px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Negotiable
                            </span>
                          )}
                        </div>
                      </td>

                      {/* User Type & Phone */}
                      <td className="py-3.5 px-4 min-w-[170px]">
                        <div className="flex items-center gap-2.5">
                          {p.uploader_avatar ? (
                            <img
                              src={p.uploader_avatar}
                              alt={uploaderName}
                              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                              {initial}
                            </div>
                          )}
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-800 block truncate text-xs">
                              {uploaderName}
                            </span>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span
                                className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider ${
                                  userType.toLowerCase() === "broker"
                                    ? "bg-purple-100 text-purple-700"
                                    : userType.toLowerCase() === "agency"
                                    ? "bg-indigo-100 text-indigo-700"
                                    : userType.toLowerCase() === "builder"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-emerald-100 text-emerald-700"
                                }`}
                              >
                                {userType}
                              </span>
                              {(p.uploader_phone || p.contact_number || p.whatsapp_number) && (
                                <a
                                  href={`tel:${p.uploader_phone || p.contact_number || p.whatsapp_number}`}
                                  className="inline-flex items-center gap-0.5 text-[10.5px] font-medium text-slate-500 hover:text-emerald-600 transition-colors"
                                  title="Call user"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Phone size={10} className="text-slate-400" />
                                  <span>{p.uploader_phone || p.contact_number || p.whatsapp_number}</span>
                                </a>
                              )}
                            </div>
                            {p.contact_number && p.contact_number !== p.uploader_phone && (
                              <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                                Call: <span className="font-semibold">{p.contact_number}</span>
                              </div>
                            )}
                            {p.whatsapp_number && (
                              <div className="text-[10px] text-emerald-700 mt-0.5 truncate">
                                WA: <span className="font-semibold">{p.whatsapp_number}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* LEADS */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap min-w-[110px]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openLeadsModal(p);
                          }}
                          title="View user list who contacted the seller via Call or WhatsApp"
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold text-xs transition-all active:scale-95 cursor-pointer shadow-2xs ${
                            (p.leads_count || 0) > 0
                              ? "bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200"
                              : "bg-slate-100 hover:bg-slate-200 text-slate-500 border border-slate-200"
                          }`}
                        >
                          <Users size={13} className={(p.leads_count || 0) > 0 ? "text-blue-600" : "text-slate-400"} />
                          <span>{p.leads_count || 0} Leads</span>
                        </button>
                      </td>

                      {/* ACTION with Direct Edit, Social Media Share & 3-Dots Dropdown */}
                      <td className="py-3.5 px-4 sm:px-6 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5 relative">
                          {/* Direct Edit Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(p);
                            }}
                            title="Edit Property (All uploaded data)"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-full font-bold text-[11px] transition-all active:scale-95 cursor-pointer shadow-2xs"
                          >
                            <Edit size={12} className="text-slate-600" />
                            <span>Edit</span>
                          </button>

                          {/* Dedicated Social Media Share Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShareProperty(p);
                              setShareNotice(null);
                            }}
                            title="Share on WhatsApp & Social Media (includes Photo)"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 rounded-full font-bold text-[11px] transition-all active:scale-95 cursor-pointer shadow-2xs"
                          >
                            <Share2 size={12} className="text-emerald-600" />
                            <span>Share</span>
                          </button>

                          {/* 3-Dots Dropdown Button */}
                          <div className="relative" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() =>
                                setActiveMenuId(activeMenuId === p.id ? null : p.id)
                              }
                              className="p-1.5 hover:bg-slate-100 text-slate-600 rounded-full transition-colors cursor-pointer"
                            >
                              <MoreVertical size={16} />
                            </button>

                            {/* Dropdown Menu */}
                            {activeMenuId === p.id && (
                              <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-2xl border border-slate-100 shadow-xl py-1.5 z-40 text-left animate-in fade-in zoom-in-95 duration-150">
                                <Link
                                  to={`/property/${p.id}`}
                                  target="_blank"
                                  onClick={() => setActiveMenuId(null)}
                                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                                >
                                  <Eye size={14} className="text-slate-500" />
                                  <span>Public View</span>
                                </Link>

                                <Link
                                  to={`/admin/properties/${p.id}`}
                                  onClick={() => setActiveMenuId(null)}
                                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                                >
                                  <Building2 size={14} className="text-slate-500" />
                                  <span>Admin Inspector</span>
                                </Link>

                                <button
                                  type="button"
                                  onClick={() => openEditModal(p)}
                                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer text-left"
                                >
                                  <Edit size={14} className="text-slate-500" />
                                  <span>Edit All Details</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    setShareProperty(p);
                                    setShareNotice(null);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                                >
                                  <Share2 size={14} className="text-emerald-600" />
                                  <span>Share Details</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={isPostingFb === p.id}
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    handleAutoPostFacebook(p);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  <svg className="w-3.5 h-3.5 fill-[#1877F2] shrink-0" viewBox="0 0 24 24">
                                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                                  </svg>
                                  <span>{isPostingFb === p.id ? "Posting to FB..." : "Post to FB Page"}</span>
                                </button>

                                <div className="border-t border-slate-100 my-1"></div>

                                {/* SET STATUS matching screenshot */}
                                <div className="px-4 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                  SET STATUS
                                </div>
                                {["Active", "Pending", "Sold", "Rejected"].map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => handleStatusChange(p.id, st)}
                                    className={`w-full flex items-center justify-between px-4 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                                      p.status === st
                                        ? "text-emerald-700 font-bold bg-emerald-50/50"
                                        : "text-slate-600 hover:bg-slate-50"
                                    }`}
                                  >
                                    <span>{st}</span>
                                    {p.status === st && <Check size={12} className="text-emerald-600" />}
                                  </button>
                                ))}

                                <div className="border-t border-slate-100 my-1"></div>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    setDeletePropertyItem(p);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 size={14} className="text-rose-500" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* GRID VIEW */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {currentItems.map((p) => {
            const firstImage = p.images && p.images.length > 0 ? p.images[0] : null;
            const locationDisplay = [p.address, p.district].filter(Boolean).join(", ") || p.district || "Kerala";
            const pType = p.property_type || p.propertyType || "Property";
            const userType = p.listing_role || p.user_role || "Owner";
            const uploaderName = p.uploader_name || "Owner";
            const initial = uploaderName ? uploaderName.charAt(0).toUpperCase() : "U";

            return (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow flex flex-col overflow-hidden"
              >
                {/* Image & Status Badges */}
                <div className="relative h-44 bg-slate-100 overflow-hidden group">
                  <Link to={`/property/${p.id}`} className="block w-full h-full">
                    {firstImage ? (
                      <img
                        src={mediaUrl(firstImage)}
                        alt={p.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <Building2 size={36} />
                      </div>
                    )}
                  </Link>

                  {/* Badges on image */}
                  <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 items-center">
                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-black bg-slate-900 text-white font-mono shadow-xs">
                      #{p.id}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/95 text-slate-800 shadow-xs backdrop-blur-xs">
                      {pType}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shadow-xs ${
                        p.purpose === "For Rent"
                          ? "bg-amber-500 text-white"
                          : "bg-sky-600 text-white"
                      }`}
                    >
                      {p.purpose || "For Sale"}
                    </span>
                    {p.is_featured ? (
                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-500 text-white shadow-xs">
                        Featured
                      </span>
                    ) : null}
                  </div>

                  <span
                    className={`absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold shadow-xs ${
                      p.status === "Active"
                        ? "bg-emerald-600 text-white"
                        : p.status === "Pending"
                        ? "bg-amber-500 text-white"
                        : p.status === "Sold"
                        ? "bg-blue-600 text-white"
                        : "bg-rose-600 text-white"
                    }`}
                  >
                    {p.status}
                  </span>
                </div>

                {/* Content */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="text-base font-black text-slate-900">
                        {formatPrice(p.price)}
                      </div>
                      {(p.is_price_negotiable === 1 || p.is_price_negotiable === true || p.is_price_negotiable === "1") && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Negotiable
                        </span>
                      )}
                    </div>
                    <Link
                      to={`/property/${p.id}`}
                      className="font-bold text-xs sm:text-sm text-slate-800 hover:text-emerald-600 transition-colors line-clamp-1 mt-0.5"
                    >
                      {p.title}
                    </Link>
                    <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-1">
                      <MapPin size={12} className="shrink-0 text-slate-400" />
                      <span className="truncate">{locationDisplay}</span>
                    </div>

                    {/* Specs micro-badges */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-600 mt-2.5 pt-2.5 border-t border-slate-100 font-medium">
                      {p.bedrooms ? (
                        <span className="inline-flex items-center gap-0.5 bg-slate-100 px-1.5 py-0.5 rounded">
                          <BedDouble size={11} className="text-slate-500" /> {p.bedrooms}
                        </span>
                      ) : null}
                      {p.bathrooms ? (
                        <span className="inline-flex items-center gap-0.5 bg-slate-100 px-1.5 py-0.5 rounded">
                          <Bath size={11} className="text-slate-500" /> {p.bathrooms}
                        </span>
                      ) : null}
                      {p.land_area ? (
                        <span className="inline-flex items-center gap-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded font-semibold">
                          <Maximize2 size={10} /> {p.land_area} {p.area_unit || "Cents"}
                        </span>
                      ) : (p.area_sqft || p.areaSqft) ? (
                        <span className="inline-flex items-center gap-0.5 bg-slate-100 px-1.5 py-0.5 rounded">
                          <Maximize2 size={10} className="text-slate-500" /> {p.area_sqft || p.areaSqft} sqft
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-0.5 bg-blue-50 text-blue-800 border border-blue-200 px-1.5 py-0.5 rounded">
                        <Compass size={10} className="text-blue-600" /> {p.facing || "Road Facing"}
                      </span>
                      {p.land_type ? (
                        <span className="inline-flex items-center gap-0.5 bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded">
                          <Layers size={10} className="text-amber-600" /> {p.land_type}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Footer with Uploader & Actions */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-2 min-w-0">
                      {p.uploader_avatar ? (
                        <img
                          src={p.uploader_avatar}
                          alt={uploaderName}
                          className="w-6 h-6 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-[10px] shrink-0">
                          {initial}
                        </div>
                      )}
                      <div className="min-w-0 flex flex-col">
                        <span className="text-[11px] font-semibold text-slate-700 truncate">
                          {uploaderName}
                        </span>
                        {(p.uploader_phone || p.contact_number || p.whatsapp_number) && (
                          <a
                            href={`tel:${p.uploader_phone || p.contact_number || p.whatsapp_number}`}
                            className="inline-flex items-center gap-0.5 text-[9.5px] font-medium text-slate-500 hover:text-emerald-600 transition-colors truncate"
                            title="Call user"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Phone size={9} className="text-slate-400 shrink-0" />
                            <span className="truncate">{p.uploader_phone || p.contact_number || p.whatsapp_number}</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openLeadsModal(p)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                          (p.leads_count || 0) > 0
                            ? "bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200"
                            : "bg-slate-100 hover:bg-slate-200 text-slate-500"
                        }`}
                        title={`View ${p.leads_count || 0} leads`}
                      >
                        <Users size={12} className={(p.leads_count || 0) > 0 ? "text-blue-600" : "text-slate-400"} />
                        <span>{p.leads_count || 0} Leads</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-full transition-colors cursor-pointer"
                        title="Edit Property (Images, YouTube URL, Status)"
                      >
                        <Edit size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShareProperty(p);
                          setShareNotice(null);
                        }}
                        className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-full transition-colors cursor-pointer"
                        title="Share on WhatsApp & Social Media (includes Photo)"
                      >
                        <Share2 size={14} />
                      </button>

                      <button
                        type="button"
                        disabled={isPostingFb === p.id}
                        onClick={() => handleAutoPostFacebook(p)}
                        className="p-1.5 bg-blue-50 hover:bg-blue-100 text-[#1877F2] rounded-full transition-colors cursor-pointer disabled:opacity-50"
                        title="Post directly to Facebook Page"
                      >
                        <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletePropertyItem(p)}
                        className="p-1.5 hover:bg-rose-50 text-rose-600 rounded-full transition-colors cursor-pointer"
                        title="Delete Property"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Footer */}
      {properties.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3 sm:p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <div>
            Showing <span className="font-bold text-slate-900">{startIndex + 1}-{endIndex}</span> of{" "}
            <span className="font-bold text-slate-900">{totalItems.toLocaleString("en-IN")}</span> properties
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((page) => {
                if (totalPages <= 5) return true;
                return (
                  page === 1 ||
                  page === totalPages ||
                  Math.abs(page - currentPage) <= 1
                );
              })
              .map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition-all cursor-pointer ${
                    currentPage === page
                      ? "bg-[#5cb85c] text-white shadow-xs"
                      : "border border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {page}
                </button>
              ))}

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ADMIN EDIT PROPERTY MODAL (Edit All Uploaded Data, Images, YouTube URL, Status & Specs) */}
      {editPropertyItem && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
          onClick={() => setEditPropertyItem(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-4xl w-full p-5 sm:p-6 shadow-2xl flex flex-col gap-5 max-h-[94vh] overflow-y-auto animate-in zoom-in-95 duration-200 border border-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shadow-xs">
                  <Edit size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-base text-slate-900 leading-snug">
                      Edit Property Listing
                    </h3>
                    <span className="text-[11px] font-black px-2 py-0.5 rounded-md bg-slate-900 text-white font-mono">
                      #{editPropertyItem.id}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Edit all uploaded property data, user contact details, specifications, media, and status
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditPropertyItem(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Uploader Information Snapshot Card */}
            <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                {editPropertyItem.uploader_avatar ? (
                  <img
                    src={editPropertyItem.uploader_avatar}
                    alt={editPropertyItem.uploader_name}
                    className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
                    {(editPropertyItem.uploader_name || "U").charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 text-sm">
                      {editPropertyItem.uploader_name || "User"}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                      {editPropertyItem.user_role || editPropertyItem.listing_role || "User"}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      User ID: #{editPropertyItem.owner_id || editPropertyItem.ownerId || "N/A"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1 flex-wrap">
                    {editPropertyItem.uploader_phone && (
                      <span className="flex items-center gap-1 font-medium">
                        <Phone size={11} className="text-slate-400" />
                        {editPropertyItem.uploader_phone}
                      </span>
                    )}
                    {editPropertyItem.uploader_email && (
                      <span className="flex items-center gap-1 font-medium">
                        <Mail size={11} className="text-slate-400" />
                        {editPropertyItem.uploader_email}
                      </span>
                    )}
                    <span className="flex items-center gap-1 text-slate-400">
                      <Calendar size={11} />
                      Uploaded: {formatPostedDate(editPropertyItem.created_at)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                <Link
                  to={`/property/${editPropertyItem.id}`}
                  target="_blank"
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center gap-1 transition-all"
                >
                  <Eye size={12} />
                  <span>Public View</span>
                  <ExternalLink size={10} className="text-slate-400" />
                </Link>
                <Link
                  to={`/admin/properties/${editPropertyItem.id}`}
                  target="_blank"
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center gap-1 transition-all"
                >
                  <Building2 size={12} />
                  <span>Inspector</span>
                  <ExternalLink size={10} className="text-slate-400" />
                </Link>
              </div>
            </div>

            {isLoadingEditDetails ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2">
                <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                <span className="text-xs text-slate-500">Loading full listing details...</span>
              </div>
            ) : (
              <form onSubmit={handleSavePropertyEdit} className="flex flex-col gap-5">
                {/* 1. STATUS & CONTROLS */}
                <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80 flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Sliders size={13} className="text-emerald-600" />
                      <span>Listing Status & Visibility</span>
                    </label>
                    <div className="flex items-center gap-4 text-xs font-semibold text-slate-700">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editIsFeatured}
                          onChange={(e) => setEditIsFeatured(e.target.checked)}
                          className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                        />
                        <span>Featured Property</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editUseAdminContact}
                          onChange={(e) => setEditUseAdminContact(e.target.checked)}
                          className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                        />
                        <span>Use Admin Contact (Route Leads to Admin)</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {["Active", "Pending", "Sold", "Rejected"].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setEditStatus(st)}
                        className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                          editStatus === st
                            ? st === "Active"
                              ? "bg-emerald-600 border-emerald-600 text-white shadow-xs"
                              : st === "Rejected"
                              ? "bg-rose-600 border-rose-600 text-white shadow-xs"
                              : st === "Pending"
                              ? "bg-amber-500 border-amber-500 text-white shadow-xs"
                              : "bg-blue-600 border-blue-600 text-white shadow-xs"
                            : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  {editStatus === "Rejected" && (
                    <div className="bg-rose-50 border border-rose-200 text-rose-700 p-2.5 rounded-xl text-[11px] font-medium leading-relaxed">
                      ⚠️ <strong>Note:</strong> When set to <strong>Rejected</strong>, this property will be completely hidden from all frontend users. The uploader must click "Publish Again" from their dashboard before it can be reviewed and published live.
                    </div>
                  )}
                </div>

                {/* 2. PROPERTY IMAGES MANAGEMENT (View, Delete & Add) */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <ImageIcon size={14} className="text-emerald-600" />
                      <span>Property Images ({existingMedia.length + newImageFiles.length})</span>
                    </label>
                    <label className="cursor-pointer inline-flex items-center gap-1 px-3 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold transition-all shadow-2xs">
                      <Plus size={13} />
                      <span>Add Photos</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        className="hidden"
                        onChange={handleAddNewFiles}
                      />
                    </label>
                  </div>

                  {/* Images Grid with Delete Buttons */}
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 max-h-56 overflow-y-auto p-2 bg-slate-50 rounded-2xl border border-slate-200/80">
                    {existingMedia.map((media) => (
                      <div
                        key={media.id}
                        className="relative group rounded-xl overflow-hidden aspect-square border border-slate-200 bg-slate-200 shadow-2xs"
                      >
                        <img
                          src={mediaUrl(media.url)}
                          alt="Property item"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteExistingMedia(media.id)}
                          title="Delete image"
                          className="absolute top-1 right-1 p-1 bg-rose-600/90 hover:bg-rose-700 text-white rounded-lg opacity-90 group-hover:opacity-100 transition-all cursor-pointer shadow-xs"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}

                    {/* New Uploads Preview */}
                    {newImagePreviews.map((previewUrl, idx) => (
                      <div
                        key={idx}
                        className="relative group rounded-xl overflow-hidden aspect-square border-2 border-dashed border-emerald-400 bg-emerald-50 shadow-2xs"
                      >
                        <img
                          src={previewUrl}
                          alt="New upload"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1 left-1 bg-emerald-700 text-white text-[8px] font-bold px-1 rounded">
                          NEW
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveNewFile(idx)}
                          className="absolute top-1 right-1 p-1 bg-rose-600/90 hover:bg-rose-700 text-white rounded-lg transition-all cursor-pointer shadow-xs"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))}

                    {existingMedia.length === 0 && newImageFiles.length === 0 && (
                      <div className="col-span-full py-8 text-center text-slate-400 text-xs font-medium">
                        No images attached to this listing. Click "Add Photos" above to upload photos.
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. YOUTUBE VIDEO URL */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Youtube size={15} className="text-rose-600" />
                      <span>YouTube Video URL</span>
                    </span>
                    {editYoutubeUrl && (
                      <a
                        href={editYoutubeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-rose-600 font-bold hover:underline flex items-center gap-1"
                      >
                        <ExternalLink size={10} /> Test Video
                      </a>
                    )}
                  </label>
                  <input
                    type="url"
                    placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                    value={editYoutubeUrl}
                    onChange={(e) => setEditYoutubeUrl(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-all font-mono"
                  />
                </div>

                {/* 4. BASIC DETAILS (Title, Price, Negotiable, Type, Purpose) */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-slate-100">
                  <div className="sm:col-span-8 flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                      Property Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="sm:col-span-4 flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Price (₹) *
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer text-[10px] font-bold text-emerald-700">
                        <input
                          type="checkbox"
                          checked={editIsPriceNegotiable}
                          onChange={(e) => setEditIsPriceNegotiable(e.target.checked)}
                          className="w-3.5 h-3.5 text-emerald-600 rounded border-slate-300"
                        />
                        <span>Negotiable</span>
                      </label>
                    </div>
                    <input
                      type="number"
                      required
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500 font-bold"
                    />
                  </div>

                  <div className="sm:col-span-6 flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                      Property Type *
                    </label>
                    <select
                      value={editPropertyType}
                      onChange={(e) => setEditPropertyType(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                    >
                      {allPropertyTypes.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-6 flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                      Purpose *
                    </label>
                    <select
                      value={editPurpose}
                      onChange={(e) => setEditPurpose(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                    >
                      <option value="For Sale">For Sale</option>
                      <option value="For Rent">For Rent</option>
                    </select>
                  </div>
                </div>

                {/* 5. PROPERTY SPECIFICATIONS (Facing, Furnishing, Age, Bedrooms, Bathrooms) */}
                <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80 flex flex-col gap-3">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Compass size={14} className="text-emerald-600" />
                    <span>Property Specifications</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Facing
                      </label>
                      <select
                        value={editFacing}
                        onChange={(e) => setEditFacing(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                      >
                        {FACING_OPTIONS.map((f) => (
                          <option key={f} value={f}>{f}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Furnishing
                      </label>
                      <select
                        value={editFurnishing}
                        onChange={(e) => setEditFurnishing(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                      >
                        <option value="">Not Specified</option>
                        {FURNISHING_OPTIONS.map((fn) => (
                          <option key={fn} value={fn}>{fn}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Property Age
                      </label>
                      <select
                        value={editPropertyAge}
                        onChange={(e) => setEditPropertyAge(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                      >
                        <option value="">Not Specified</option>
                        {PROPERTY_AGE_OPTIONS.map((age) => (
                          <option key={age} value={age}>{age}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Bedrooms
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="e.g. 3"
                        value={editBedrooms}
                        onChange={(e) => setEditBedrooms(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Bathrooms
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="e.g. 2"
                        value={editBathrooms}
                        onChange={(e) => setEditBathrooms(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>

                {/* 6. LAND & BUILT-UP AREA DETAILS */}
                <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80 flex flex-col gap-3">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers size={14} className="text-emerald-600" />
                    <span>Area & Land Details</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Land Type (for Land/Farm)
                      </label>
                      <select
                        value={editLandType}
                        onChange={(e) => setEditLandType(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                      >
                        <option value="">None / N/A</option>
                        {LAND_TYPE_OPTIONS.map((lt) => (
                          <option key={lt} value={lt}>{lt}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Land Area
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 10"
                        value={editLandArea}
                        onChange={(e) => setEditLandArea(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Area Unit
                      </label>
                      <select
                        value={editAreaUnit}
                        onChange={(e) => setEditAreaUnit(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                      >
                        {AREA_UNIT_OPTIONS.map((u) => (
                          <option key={u} value={u}>{u}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Building Area
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 1800 sqft"
                        value={editBuildingArea}
                        onChange={(e) => setEditBuildingArea(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Total Area (Sq.ft)
                      </label>
                      <input
                        type="number"
                        placeholder="e.g. 1800"
                        value={editAreaSqft}
                        onChange={(e) => setEditAreaSqft(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>

                {/* 7. LOCATION & COORDINATES */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-slate-100">
                  <div className="sm:col-span-6 flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                      Address / Locality *
                    </label>
                    <input
                      type="text"
                      required
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="sm:col-span-3 flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                      District *
                    </label>
                    <select
                      value={editDistrict}
                      onChange={(e) => setEditDistrict(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                    >
                      <option value="">Select District</option>
                      {KERALA_DISTRICTS.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3 flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                      State
                    </label>
                    <input
                      type="text"
                      value={editState}
                      onChange={(e) => setEditState(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="sm:col-span-6 flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Latitude (GPS Coordinates)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 10.8505"
                      value={editLatitude}
                      onChange={(e) => setEditLatitude(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>

                  <div className="sm:col-span-6 flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Longitude (GPS Coordinates)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 76.2711"
                      value={editLongitude}
                      onChange={(e) => setEditLongitude(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>
                </div>

                {/* 8. CONTACT & LISTING OWNERSHIP */}
                <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80 flex flex-col gap-3">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <User size={14} className="text-emerald-600" />
                    <span>Contact Person & Display Ownership</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Listing Role
                      </label>
                      <select
                        value={editListingRole}
                        onChange={(e) => setEditListingRole(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                      >
                        {LISTING_ROLE_OPTIONS.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Display Contact Name
                      </label>
                      <input
                        type="text"
                        placeholder="Owner / Broker Name"
                        value={editOwnerName}
                        onChange={(e) => setEditOwnerName(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        Contact Phone Number
                      </label>
                      <input
                        type="text"
                        placeholder="Phone Number"
                        value={editContactNumber}
                        onChange={(e) => setEditContactNumber(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-slate-600">
                        WhatsApp Number
                      </label>
                      <input
                        type="text"
                        placeholder="WhatsApp Number"
                        value={editWhatsappNumber}
                        onChange={(e) => setEditWhatsappNumber(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500 text-emerald-800 font-semibold"
                      />
                    </div>
                  </div>
                </div>

                {/* 9. DESCRIPTION */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Property Description
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Enter comprehensive description about this property listing..."
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500 resize-none leading-relaxed"
                  />
                </div>

                {/* Modal Footer */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditPropertyItem(null)}
                    disabled={isSavingEdit}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingEdit}
                    className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {isSavingEdit ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Saving Changes...</span>
                      </>
                    ) : (
                      <span>Save All Changes</span>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* SOCIAL MEDIA & WHATSAPP SHARE MODAL WITH IMAGE ATTACHMENT */}
      {shareProperty && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
          onClick={() => setShareProperty(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl flex flex-col gap-4 max-h-[94vh] overflow-y-auto animate-in zoom-in-95 duration-200 border border-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center shadow-xs">
                  <Share2 size={20} />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 leading-snug">
                    Share Property with Photo
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Includes high-res property photo, specifications, price & direct listing link
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShareProperty(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Notification alert / banner if present */}
            {shareNotice && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2.5 rounded-2xl text-xs font-semibold flex items-center gap-2 animate-in fade-in duration-200">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span className="flex-1">{shareNotice}</span>
                <button
                  type="button"
                  onClick={() => setShareNotice(null)}
                  className="text-emerald-600 hover:text-emerald-900"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Property Card Snapshot with Photo & Direct Image Actions */}
            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200/80 flex flex-col sm:flex-row gap-3 items-start sm:items-center">
              <div className="relative w-full sm:w-24 h-24 rounded-xl overflow-hidden bg-slate-200 shrink-0 border border-slate-200">
                {shareProperty.images && shareProperty.images[0] ? (
                  <img
                    src={mediaUrl(shareProperty.images[0])}
                    alt={shareProperty.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <Building2 size={28} />
                  </div>
                )}
                <span className="absolute bottom-1 right-1 bg-black/70 text-white text-[9px] font-bold px-1.5 py-0.5 rounded backdrop-blur-xs flex items-center gap-0.5">
                  <ImageIcon size={9} /> Photo
                </span>
              </div>

              <div className="min-w-0 flex-1 flex flex-col justify-between w-full">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/90 px-2 py-0.5 rounded-full">
                    {shareProperty.purpose || "For Sale"}
                  </span>
                  <span className="text-[10px] font-bold text-slate-600">
                    {shareProperty.property_type || shareProperty.propertyType || "Property"}
                  </span>
                </div>

                <h4 className="font-bold text-xs text-slate-900 truncate mt-1">
                  {shareProperty.title}
                </h4>

                <div className="text-sm font-black text-slate-900 mt-0.5">
                  {formatPrice(shareProperty.price)}
                </div>

                <div className="text-[10px] text-slate-500 truncate flex items-center gap-1 mt-0.5">
                  <MapPin size={10} className="shrink-0" />
                  <span>{[shareProperty.address, shareProperty.district].filter(Boolean).join(", ")}</span>
                </div>

                {/* Quick Image Tools */}
                <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => handleCopyImage(shareProperty)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 hover:text-emerald-700 bg-white px-2 py-1 rounded-lg border border-slate-200 hover:border-emerald-300 transition-all cursor-pointer shadow-2xs"
                  >
                    {copiedState === "image" ? (
                      <>
                        <Check size={12} className="text-emerald-600" />
                        <span className="text-emerald-700">Photo Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={12} className="text-slate-500" />
                        <span>Copy Photo</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadImage(shareProperty)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 hover:text-emerald-700 bg-white px-2 py-1 rounded-lg border border-slate-200 hover:border-emerald-300 transition-all cursor-pointer shadow-2xs"
                  >
                    {copiedState === "download" ? (
                      <>
                        <Check size={12} className="text-emerald-600" />
                        <span className="text-emerald-700">Downloaded!</span>
                      </>
                    ) : (
                      <>
                        <Download size={12} className="text-slate-500" />
                        <span>Download Photo</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* FEATURED: ALL-IN-ONE SHARE (WITH IMAGE) */}
            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 p-3.5 rounded-2xl text-white shadow-md flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <Sparkles size={15} className="text-amber-300" />
                  <span>Share Photo & Listing Together</span>
                </div>
                <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-bold">
                  Recommended
                </span>
              </div>
              <p className="text-[11px] text-white/90 leading-snug">
                Shares the property image file directly to WhatsApp, Telegram, or device apps with complete pre-filled details.
              </p>
              <button
                type="button"
                disabled={sharingWithImage}
                onClick={() => handleShareWithImage(shareProperty)}
                className="w-full mt-1 bg-white hover:bg-emerald-50 text-emerald-800 font-extrabold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.99] cursor-pointer disabled:opacity-70"
              >
                {sharingWithImage ? (
                  <>
                    <div className="w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                    <span>Preparing Image & Details...</span>
                  </>
                ) : (
                  <>
                    <Send size={15} className="text-emerald-700" />
                    <span>Send Image & Details Now</span>
                  </>
                )}
              </button>
            </div>

            {/* 1-CLICK DIRECT AUTO-POST TO FACEBOOK PAGE */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/90 rounded-2xl p-3.5 shadow-xs">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#1877F2] text-white flex items-center justify-center shadow-xs shrink-0">
                    <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                    </svg>
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-bold text-slate-900">Auto-Post to Facebook Page</h4>
                      <span className="text-[9px] bg-blue-600 text-white font-bold px-1.5 py-0.2 rounded-full uppercase tracking-wider">Automated</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-tight mt-0.5">
                      Posts photo, property type, location & contact directly to @AiraProperties without login
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isPostingFb === shareProperty.id}
                  onClick={() => handleAutoPostFacebook(shareProperty)}
                  className="px-3.5 py-2 bg-[#1877F2] hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-all active:scale-98 cursor-pointer disabled:opacity-60 shrink-0"
                >
                  {isPostingFb === shareProperty.id ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Posting...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={13} className="text-amber-300" />
                      <span>Post to FB Page</span>
                    </>
                  )}
                </button>
              </div>
              {fbPostSuccess && fbPostSuccess.propertyId === shareProperty.id && (
                <div className="mt-2.5 p-2 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs text-emerald-800">
                  <span className="font-semibold flex items-center gap-1">
                    <CheckCircle2 size={14} className="text-emerald-600" />
                    Posted to Facebook Page!
                  </span>
                  <a
                    href={fbPostSuccess.postUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold underline text-blue-700 hover:text-blue-900 inline-flex items-center gap-0.5"
                  >
                    View on Facebook ↗
                  </a>
                </div>
              )}
            </div>

            {/* FACEBOOK MARKETPLACE 1-CLICK PUSH & AUTOMATION */}
            <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 border border-teal-200/90 rounded-2xl p-3.5 shadow-xs flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
                    <Store size={20} className="text-white" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-bold text-slate-900">Push FB Marketplace</h4>
                      <span className="text-[9px] bg-teal-600 text-white font-bold px-1.5 py-0.2 rounded-full uppercase tracking-wider">Marketplace</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-tight mt-0.5">
                      Pre-fills {shareProperty.purpose === "For Rent" ? "Rental" : "Sale"} details, photos & opens FB Marketplace create page
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isPushingMarketplace === shareProperty.id}
                  onClick={() => handlePushFbMarketplace(shareProperty)}
                  className="px-3.5 py-2 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-all active:scale-98 cursor-pointer disabled:opacity-60 shrink-0"
                >
                  {isPushingMarketplace === shareProperty.id ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Preparing...</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag size={13} className="text-teal-100" />
                      <span>Push FB Marketplace</span>
                    </>
                  )}
                </button>
              </div>

              {/* Automated Marketplace Feed & Sync Toggle */}
              <div className="pt-2.5 border-t border-teal-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleMarketplaceAutoSync}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${marketplaceAutoSync ? "bg-emerald-600" : "bg-slate-300"}`}
                    role="switch"
                    aria-checked={marketplaceAutoSync}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${marketplaceAutoSync ? "translate-x-4" : "translate-x-0"}`}
                    />
                  </button>
                  <div>
                    <span className="font-bold text-slate-800 text-[11px]">
                      Automated Marketplace:{" "}
                      <span className={marketplaceAutoSync ? "text-emerald-700" : "text-slate-500"}>
                        {marketplaceAutoSync ? "Active (Auto-Syncs All Listings)" : "Disabled"}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyMarketplaceValue("feedUrl", marketplaceFeedUrl)}
                    className="px-2 py-1 bg-white hover:bg-slate-50 border border-teal-200 rounded-lg text-[10px] font-bold text-slate-700 flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95"
                  >
                    {copiedMarketplaceField === "feedUrl" ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                    <span>{copiedMarketplaceField === "feedUrl" ? "Copied Feed URL!" : "Copy Catalog Feed URL"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFeedGuide(!showFeedGuide)}
                    className="text-[10px] text-teal-800 hover:underline font-bold px-1"
                  >
                    {showFeedGuide ? "Hide Setup" : "Setup Guide"}
                  </button>
                </div>
              </div>

              {/* Expandable Setup Guide */}
              {showFeedGuide && (
                <div className="mt-1 p-2.5 bg-white/80 border border-teal-100 rounded-xl text-[11px] text-slate-700 space-y-1">
                  <p className="font-bold text-slate-900">How to automate Facebook Marketplace 24/7:</p>
                  <ol className="list-decimal pl-4 space-y-0.5 text-[10px] text-slate-600">
                    <li>Open <b>Meta Commerce Manager</b> (<a href="https://business.facebook.com/commerce" target="_blank" rel="noreferrer" className="text-blue-600 underline">business.facebook.com</a>).</li>
                    <li>Under your Real Estate Catalog, go to <b>Data Sources → Add Items → Data Feed</b>.</li>
                    <li>Select <b>Scheduled Feed</b> and paste this URL: <code className="bg-slate-100 px-1 rounded text-teal-800 select-all font-mono">{marketplaceFeedUrl}</code></li>
                    <li>Meta will automatically scan and upload every property to Facebook Marketplace!</li>
                  </ol>
                </div>
              )}
            </div>

            {/* 1-Click Social Media Channels */}
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Or Share To Specific Platform
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {/* WHATSAPP */}
                <button
                  type="button"
                  onClick={() => handleShareWhatsApp(shareProperty)}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#25D366] hover:bg-[#20ba59] text-white text-xs font-bold shadow-xs transition-all active:scale-98 cursor-pointer"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
                  </svg>
                  <span>WhatsApp</span>
                </button>

                {/* FACEBOOK */}
                <button
                  type="button"
                  onClick={() => handleShareFacebook(shareProperty)}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] text-white text-xs font-bold shadow-xs transition-all active:scale-98 cursor-pointer"
                >
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                  </svg>
                  <span>Facebook</span>
                </button>

                {/* TWITTER / X */}
                <button
                  type="button"
                  onClick={() => handleShareTwitter(shareProperty)}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#0f1419] hover:bg-black text-white text-xs font-bold shadow-xs transition-all active:scale-98 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                  </svg>
                  <span>X (Twitter)</span>
                </button>

                {/* PINTEREST */}
                <button
                  type="button"
                  onClick={() => handleSharePinterest(shareProperty)}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#E60023] hover:bg-[#c9001f] text-white text-xs font-bold shadow-xs transition-all active:scale-98 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M12 0a12 12 0 0 0-4.37 23.18c-.06-.98-.12-2.48.02-3.55l1.04-4.42s-.26-.52-.26-1.3c0-1.22.7-2.13 1.58-2.13.75 0 1.11.56 1.11 1.23 0 .75-.48 1.88-.73 2.92-.21.87.43 1.58 1.28 1.58 1.54 0 2.72-1.62 2.72-3.96 0-2.07-1.49-3.52-3.61-3.52-2.46 0-3.9 1.85-3.9 3.75 0 .74.29 1.54.64 1.97.07.09.08.17.06.26l-.24 1c-.04.16-.14.2-.32.12-1.18-.55-1.92-2.28-1.92-3.67 0-2.98 2.17-5.72 6.25-5.72 3.28 0 5.83 2.34 5.83 5.46 0 3.26-2.05 5.88-4.9 5.88-.96 0-1.86-.5-2.17-1.09l-.59 2.25c-.21.82-.79 1.84-1.17 2.47A11.97 11.97 0 0 0 12 24c6.63 0 12-5.37 12-12S18.63 0 12 0z"/>
                  </svg>
                  <span>Pinterest</span>
                </button>

                {/* TELEGRAM */}
                <button
                  type="button"
                  onClick={() => handleShareTelegram(shareProperty)}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#229ED9] hover:bg-[#1d87b9] text-white text-xs font-bold shadow-xs transition-all active:scale-98 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M12 0c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.14.18-.357.295-.6.295-.002 0-.003 0-.005 0l.213-3.054 5.56-5.022c.24-.213-.054-.334-.373-.121l-6.869 4.326-2.96-.924c-.643-.204-.657-.643.136-.953l11.57-4.458c.538-.196 1.006.128.832.941z"/>
                  </svg>
                  <span>Telegram</span>
                </button>

                {/* LINKEDIN */}
                <button
                  type="button"
                  onClick={() => handleShareLinkedIn(shareProperty)}
                  className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#0A66C2] hover:bg-[#084e96] text-white text-xs font-bold shadow-xs transition-all active:scale-98 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
                  </svg>
                  <span>LinkedIn</span>
                </button>
              </div>
            </div>

            {/* Formatted Message Preview */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Details & Photo Preview
                </span>
                <span className="text-[10px] text-slate-400">
                  Ready to send
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-[11px] text-slate-700 font-mono whitespace-pre-line leading-relaxed max-h-36 overflow-y-auto">
                {getShareDetails(shareProperty).messageText}
              </div>
            </div>

            {/* Action Buttons: Copy Text & Copy Link */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleCopyText(shareProperty)}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold transition-all active:scale-98 cursor-pointer"
              >
                {copiedState === "text" ? (
                  <>
                    <Check size={14} className="text-emerald-600" />
                    <span className="text-emerald-700">Details Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy size={14} className="text-slate-500" />
                    <span>Copy Text Details</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleCopyLink(shareProperty)}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold transition-all active:scale-98 cursor-pointer"
              >
                {copiedState === "link" ? (
                  <>
                    <Check size={14} className="text-emerald-600" />
                    <span className="text-emerald-700">Link Copied!</span>
                  </>
                ) : (
                  <>
                    <ExternalLink size={14} className="text-slate-500" />
                    <span>Copy Link Only</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Facebook Marketplace Quick-Fill Assistant Modal */}
      {marketplaceModalData && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="px-5 py-3.5 bg-gradient-to-r from-teal-600 to-emerald-600 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Store size={20} className="text-white" />
                <div>
                  <h3 className="font-bold text-sm">FB Marketplace Listing Assistant</h3>
                  <p className="text-[10px] text-teal-100">Click any field to copy & paste into Facebook Marketplace</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMarketplaceModalData(null)}
                className="p-1 hover:bg-white/20 rounded-lg text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto space-y-3.5 text-xs text-slate-800">
              <div className="p-2.5 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between">
                <div className="min-w-0 pr-2">
                  <p className="font-bold text-teal-900 text-xs truncate">{marketplaceModalData.property.title}</p>
                  <p className="text-[10px] text-teal-700">{marketplaceModalData.property.formattedPrice} • {marketplaceModalData.property.propertyType} ({marketplaceModalData.property.isRent ? "For Rent" : "For Sale"})</p>
                </div>
                <a
                  href={marketplaceModalData.marketplaceCreateUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-[11px] rounded-lg shrink-0 flex items-center gap-1 shadow-xs"
                >
                  <span>Go to FB Tab</span>
                  <ExternalLink size={12} />
                </a>
              </div>

              {/* Photos Download */}
              {marketplaceModalData.property.images && marketplaceModalData.property.images.length > 0 && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ImageIcon size={18} className="text-teal-600" />
                    <div>
                      <p className="font-bold text-xs">{marketplaceModalData.property.images.length} Photos Ready</p>
                      <p className="text-[10px] text-slate-500">Download photos to drag & drop into Facebook</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadPropertyImages(marketplaceModalData.property.images, marketplaceModalData.property.title)}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg font-bold text-slate-700 flex items-center gap-1 text-[11px] shadow-2xs cursor-pointer active:scale-95"
                  >
                    <Download size={13} />
                    <span>Download Photos</span>
                  </button>
                </div>
              )}

              {/* Quick-Copy Fields */}
              <div className="space-y-2">
                <p className="font-bold text-[11px] text-slate-500 uppercase tracking-wider">Quick Copy Fields</p>

                {/* Title */}
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="min-w-0 pr-2">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Title</span>
                    <span className="font-semibold text-slate-800 truncate block">{marketplaceModalData.property.title}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyMarketplaceValue("title", marketplaceModalData.property.title)}
                    className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-700 font-bold flex items-center gap-1 text-[11px] shrink-0"
                  >
                    {copiedMarketplaceField === "title" ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    <span>{copiedMarketplaceField === "title" ? "Copied" : "Copy"}</span>
                  </button>
                </div>

                {/* Price */}
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="min-w-0 pr-2">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Price</span>
                    <span className="font-semibold text-slate-800">{marketplaceModalData.property.price}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyMarketplaceValue("price", String(marketplaceModalData.property.price))}
                    className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-700 font-bold flex items-center gap-1 text-[11px] shrink-0"
                  >
                    {copiedMarketplaceField === "price" ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    <span>{copiedMarketplaceField === "price" ? "Copied" : "Copy"}</span>
                  </button>
                </div>

                {/* Location */}
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="min-w-0 pr-2">
                    <span className="text-[10px] font-bold text-slate-400 block uppercase">Location / City</span>
                    <span className="font-semibold text-slate-800 truncate block">{marketplaceModalData.property.district || marketplaceModalData.property.location}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyMarketplaceValue("location", marketplaceModalData.property.district || marketplaceModalData.property.location)}
                    className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-700 font-bold flex items-center gap-1 text-[11px] shrink-0"
                  >
                    {copiedMarketplaceField === "location" ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    <span>{copiedMarketplaceField === "location" ? "Copied" : "Copy"}</span>
                  </button>
                </div>

                {/* Full Description */}
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Full Description</span>
                    <button
                      type="button"
                      onClick={() => copyMarketplaceValue("description", marketplaceModalData.property.description)}
                      className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-slate-700 font-bold flex items-center gap-1 text-[11px]"
                    >
                      {copiedMarketplaceField === "description" ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                      <span>{copiedMarketplaceField === "description" ? "Copied All!" : "Copy Description"}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-600 line-clamp-3 bg-white p-2 rounded border border-slate-200/60 font-mono">
                    {marketplaceModalData.property.description}
                  </p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setMarketplaceModalData(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-xl cursor-pointer active:scale-95"
              >
                Close Assistant
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deletePropertyItem && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setDeletePropertyItem(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl flex flex-col gap-4 text-center animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle size={24} />
            </div>

            <div>
              <h3 className="font-extrabold text-base text-slate-900">
                Delete Property?
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Are you sure you want to permanently delete{" "}
                <span className="font-bold text-slate-800">"{deletePropertyItem.title}"</span>?
                This action cannot be undone.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletePropertyItem(null)}
                disabled={isDeleting}
                className="py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={isDeleting}
                className="py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? "Deleting..." : "Yes, Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PROPERTY LEADS MODAL WITH PROMINENT RED CLOSE BUTTON */}
      {leadsModalProperty && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setLeadsModalProperty(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden relative animate-in zoom-in-95 duration-200 flex flex-col max-h-[88vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 relative">
              <div className="pr-12">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-blue-100 text-blue-800 border border-blue-200">
                    #{leadsModalProperty.id}
                  </span>
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Property Leads & Inquiries
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-1 truncate max-w-md sm:max-w-lg">
                  {leadsModalProperty.title}
                </h3>
              </div>

              {/* Red Close Button as explicitly requested by user */}
              <button
                type="button"
                onClick={() => setLeadsModalProperty(null)}
                className="absolute top-5 right-5 w-9 h-9 rounded-full bg-red-500 hover:bg-red-600 active:scale-95 text-white flex items-center justify-center shadow-md transition-all cursor-pointer"
                title="Close"
              >
                <X size={18} className="stroke-[2.5]" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {loadingLeads ? (
                <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500">
                  <RefreshCw size={24} className="animate-spin text-blue-600" />
                  <span className="text-xs font-medium">Loading leads data...</span>
                </div>
              ) : propertyLeads.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-center text-slate-400">
                  <Users size={40} className="stroke-[1.5] text-slate-300 mb-1" />
                  <p className="text-sm font-bold text-slate-700">No leads recorded yet</p>
                  <p className="text-xs text-slate-400 max-w-sm">
                    When visitors click the Call or WhatsApp contact buttons for this property, their details will appear here.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between pb-2 text-xs font-bold text-slate-500 border-b border-slate-100">
                    <span>Total Contact Interactions ({propertyLeads.length})</span>
                    <span>Logged In / Guest Visitors</span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {propertyLeads.map((lead) => (
                      <div key={lead.id} className="py-3.5 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                          {lead.avatar_url ? (
                            <img
                              src={lead.avatar_url}
                              alt={lead.name || "User"}
                              className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-800 font-bold text-xs flex items-center justify-center shrink-0">
                              {(lead.name || "U").charAt(0).toUpperCase()}
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                {lead.name || "Guest / Anonymous"}
                              </span>
                              <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                {lead.user_id ? `User ID: #${lead.user_id}` : "Visitor"}
                              </span>
                              {lead.user_role && (
                                <span className="text-[9px] uppercase tracking-wider font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">
                                  {lead.user_role}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500 flex-wrap">
                              {lead.phone && (
                                <a
                                  href={`tel:${lead.phone}`}
                                  className="inline-flex items-center gap-1 font-medium hover:text-emerald-600 transition-colors"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Phone size={11} className="text-slate-400" />
                                  <span>{lead.phone}</span>
                                </a>
                              )}
                              {lead.email && (
                                <span className="text-slate-500 truncate max-w-[200px]">
                                  {lead.email}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Interaction Badge & Timestamp */}
                        <div className="text-right shrink-0 flex flex-col items-end gap-1">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold shadow-2xs ${
                              lead.interaction_type === "WhatsApp"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-sky-50 text-sky-700 border border-sky-200"
                            }`}
                          >
                            {lead.interaction_type === "WhatsApp" ? (
                              <img src="/images/whatsapp.svg" alt="WA" className="w-3.5 h-3.5 object-contain" />
                            ) : (
                              <Phone size={12} className="text-sky-600" />
                            )}
                            <span>{lead.interaction_type}</span>
                          </span>

                          <span className="text-[10px] text-slate-400 font-medium">
                            {new Date(lead.created_at).toLocaleString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                              hour12: true,
                            })}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Logged interactions from public property page</span>
              <button
                type="button"
                onClick={() => setLeadsModalProperty(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl font-bold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
