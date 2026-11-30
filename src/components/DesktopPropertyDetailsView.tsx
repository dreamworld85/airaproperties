import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { 
  Heart, 
  Share2, 
  Printer, 
  MapPin, 
  BedDouble, 
  Bath, 
  Maximize, 
  Building, 
  Calendar, 
  ShieldCheck, 
  Phone, 
  Mail, 
  Image as ImageIcon,
  Check,
  Send,
  ChevronLeft,
  ChevronRight,
  X,
  Play,
  Coins,
  Zap,
  Copy,
  Lock,
  Unlock,
  MessageSquare,
  User,
  Trees,
  Compass,
  Tag,
  Layers,
  CheckCircle2,
  Link2
} from "lucide-react";
import { ApiPropertyDetail, mediaUrl, api, isLandProperty, getLandAreaDetails, formatArea, parseYouTubeVideo } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";
import DesktopHeader from "./DesktopHeader";
import DesktopFooter from "./DesktopFooter";
import SubscriptionPaywallModal from "./SubscriptionPaywallModal";
import PropertyDetailPhoto from "./PropertyDetailPhoto";

const FALLBACK_IMAGE = "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&q=80";

function formatPrice(price: number): string {
  const num = Number(price);
  if (!num || isNaN(num)) return "₹0";
  const formatted = Math.round(num).toLocaleString("en-IN");
  if (num >= 10000000) return `₹${formatted} Cr`;
  if (num >= 100000) return `₹${formatted} L`;
  if (num >= 1000) return `₹${formatted} K`;
  return `₹${formatted}`;
}

export type MediaItem = {
  type: "image" | "video" | "youtube";
  url: string;
  thumbnailUrl?: string;
  embedUrl?: string;
  videoId?: string;
  title?: string;
};

interface DesktopPropertyDetailsViewProps {
  property: ApiPropertyDetail;
  onToggleSave?: () => void;
  saving?: boolean;
  onPropertyUpdate?: (updated: ApiPropertyDetail) => void;
}

export default function DesktopPropertyDetailsView({
  property,
  onToggleSave,
  saving = false,
  onPropertyUpdate
}: DesktopPropertyDetailsViewProps) {
  const navigate = useNavigate();
  const { user, login, token } = useAuth();
  const [localProperty, setLocalProperty] = useState<ApiPropertyDetail>(property);
  const [isDescExpanded, setIsDescExpanded] = useState(false);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [showGalleryModal, setShowGalleryModal] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [showAdminLeadsModal, setShowAdminLeadsModal] = useState(false);
  const [adminContactNumber, setAdminContactNumber] = useState("+91 7012021221");

  useEffect(() => {
    api.fetchSetting("admin_contact_number").then((res) => {
      if (res?.value) setAdminContactNumber(res.value);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    setLocalProperty(property);
  }, [property]);

  const isLand = isLandProperty(property.propertyType);
  const landArea = getLandAreaDetails(property.areaSqft, property.price, property.areaUnit || (property as any).area_unit);

  const formattedPropertyId = (() => {
    if (!property.id) return "P991131";
    const idStr = String(property.id);
    return idStr.startsWith("P") ? idStr : `P${idStr}`;
  })();

  const formattedUserRole = property.listingRole || "Owner";

  const formattedPostedDate = (() => {
    if (!property.createdAt) return "13/Oct/2026";
    try {
      const d = new Date(property.createdAt);
      if (isNaN(d.getTime())) return "13/Oct/2026";
      const day = String(d.getDate()).padStart(2, "0");
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const month = monthNames[d.getMonth()];
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    } catch {
      return "13/Oct/2026";
    }
  })();

  const formattedViews = property.views !== undefined && property.views !== null ? property.views : 43;

  // Inquiry Form state
  const [contactName, setContactName] = useState(user?.name || "");
  const [contactPhone, setContactPhone] = useState(user?.phone || "");
  const [contactEmail, setContactEmail] = useState(user?.email || "");
  const [contactMessage, setContactMessage] = useState(`Hi, I am interested in ${property.title}. Please contact me with more details.`);
  const [inquirySent, setInquirySent] = useState(false);
  const [inquiryLoading, setInquiryLoading] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);

  // Build unified media items array (images + uploaded videos + YouTube) with deduplication
  const imageItems: MediaItem[] = [];
  const seenUrls = new Set<string>();

  if (property.images && property.images.length > 0) {
    property.images.forEach((img: string) => {
      if (img) {
        const resolved = img.startsWith("/uploads/") ? mediaUrl(img) : img;
        if (!seenUrls.has(resolved)) {
          seenUrls.add(resolved);
          imageItems.push({
            type: "image",
            url: resolved,
          });
        }
      }
    });
  }

  const rawYt = property.youtubeUrl || (property as any).youtube_url;
  const ytParsed = parseYouTubeVideo(rawYt);
  const ytItem: MediaItem | null = ytParsed
    ? {
        type: "youtube",
        url: rawYt,
        thumbnailUrl: ytParsed.thumbnailUrl,
        embedUrl: ytParsed.embedUrl,
        videoId: ytParsed.videoId,
        title: "YouTube Video Tour",
      }
    : null;

  const videoItems: MediaItem[] = [];
  if (property.videos && property.videos.length > 0) {
    property.videos.forEach((vid: string) => {
      if (vid) {
        const resolved = vid.startsWith("/uploads/") ? mediaUrl(vid) : vid;
        if (!seenUrls.has(resolved)) {
          seenUrls.add(resolved);
          videoItems.push({
            type: "video",
            url: resolved,
            title: "Video Tour",
          });
        }
      }
    });
  }

  // Unified allMedia:
  // If images exist: slot 0 is the hero image.
  // Then YouTube video and uploaded videos are placed prominently at slots 1, 2...
  // followed by remaining images!
  const allMedia: MediaItem[] = [];
  if (imageItems.length > 0) {
    allMedia.push(imageItems[0]);
    if (ytItem) allMedia.push(ytItem);
    videoItems.forEach((v) => allMedia.push(v));
    imageItems.slice(1).forEach((img) => allMedia.push(img));
  } else {
    if (ytItem) allMedia.push(ytItem);
    videoItems.forEach((v) => allMedia.push(v));
  }

  if (allMedia.length === 0) {
    allMedia.push({ type: "image", url: FALLBACK_IMAGE });
  }

  const totalMedia = allMedia.length;
  const hasVideoOrYt = allMedia.some((m) => m.type === "video" || m.type === "youtube");

  // Construct 5 display items to match the 5-card layout in the screenshot
  const displaySlots: { item: MediaItem; targetIdx: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const targetIdx = i < totalMedia ? i : i % totalMedia;
    displaySlots.push({
      item: allMedia[targetIdx],
      targetIdx,
    });
  }

  // Keyboard navigation for Lightbox
  useEffect(() => {
    if (!showGalleryModal) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowGalleryModal(false);
      } else if (e.key === "ArrowLeft") {
        setActivePhotoIdx((prev) => (prev > 0 ? prev - 1 : totalMedia - 1));
      } else if (e.key === "ArrowRight") {
        setActivePhotoIdx((prev) => (prev < totalMedia - 1 ? prev + 1 : 0));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showGalleryModal, totalMedia]);

  // Initialize OpenStreetMap (Leaflet) for Property Location
  useEffect(() => {
    let timer: NodeJS.Timeout;
    const initMap = () => {
      const lat = property.latitude ? parseFloat(String(property.latitude)) : 10.850516;
      const lng = property.longitude ? parseFloat(String(property.longitude)) : 76.271080;

      if (window.L && mapContainerRef.current) {
        if (mapRef.current && typeof mapRef.current.remove === "function") {
          mapRef.current.remove();
          mapRef.current = null;
        }

        const map = window.L.map(mapContainerRef.current).setView([lat, lng], 13);
        window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap"
        }).addTo(map);
        mapRef.current = map;

        const customIcon = window.L.divIcon({
          className: "custom-leaflet-detail-marker",
          html: `<div style="background:#1B5E4F; color:#ffffff; padding:6px 12px; border-radius:20px; font-weight:500; font-size:13px; border:2px solid #ffffff; box-shadow:0 4px 6px -1px rgba(0,0,0,0.3); white-space:nowrap;">📍 ${property.title}</div>`,
          iconSize: null,
        });

        window.L.marker([lat, lng], { icon: customIcon }).addTo(map);
      } else {
        timer = setTimeout(initMap, 300);
      }
    };
    initMap();
    return () => clearTimeout(timer);
  }, [property]);

  const hasAccess = Boolean(localProperty.contactAccess);
  const userTokens = user?.enquiryCreditsLeft ?? 0;
  const isOwner = Boolean(user && user.id === localProperty.ownerId);
  const sellerRole = localProperty.listingRole || property.listingRole || "Owner";

  const priceFormatted = formatPrice(localProperty.price);
  const locationFormatted = [localProperty.address, localProperty.district, localProperty.state].filter(Boolean).join(", ");
  const waText = `Hi, I am interested in "${localProperty.title}" (ID: #${localProperty.id}) listed on Aira Properties.\nPrice: ${priceFormatted}\nLocation: ${locationFormatted}\n\nPlease share more details.`;
  const waEncoded = encodeURIComponent(waText);

  const handleContactAction = async (type: "Call" | "WhatsApp" | "Unlock") => {
    if (!token) {
      localStorage.setItem("pending_deep_link", `/property/${localProperty.id}`);
      navigate("/login");
      return;
    }

    if (hasAccess || isOwner) {
      if (type === "Call") {
        api.logLeadInteraction(localProperty.id, "Call");
        const phone = localProperty.contactNumber || localProperty.ownerPhone;
        window.open(`tel:${phone}`, "_self");
      } else if (type === "WhatsApp") {
        api.logLeadInteraction(localProperty.id, "WhatsApp");
        const rawDigits = (localProperty.whatsappNumber || localProperty.contactNumber || localProperty.ownerPhone || "").replace(/\D/g, "");
        const waPhone = rawDigits.startsWith("91") ? rawDigits : (rawDigits.length === 10 ? `91${rawDigits}` : rawDigits);
        window.open(`https://wa.me/${waPhone}?text=${waEncoded}`, "_blank");
      }
      return;
    }

    if (userTokens <= 0) {
      setShowPaywall(true);
      return;
    }

    try {
      setUnlocking(true);
      if (type === "Call" || type === "WhatsApp") {
        api.logLeadInteraction(localProperty.id, type);
      }
      const res = await api.recordClickInquiry(localProperty.id, type);
      const fresh = await api.fetchProperty(localProperty.id);
      setLocalProperty(fresh);
      if (onPropertyUpdate) onPropertyUpdate(fresh);

      if (res && res.enquiryCreditsLeft !== undefined && user) {
        login(localStorage.getItem("kr_token") || "", {
          ...user,
          enquiryCreditsLeft: res.enquiryCreditsLeft,
        });
      }

      const activePhone = fresh.contactNumber || fresh.ownerPhone || res.contactNumber || res.contact;
      const rawWa = (fresh.whatsappNumber || fresh.contactNumber || fresh.ownerPhone || res.whatsappNumber || res.whatsapp || "").replace(/\D/g, "");
      const waPhone = rawWa.startsWith("91") ? rawWa : (rawWa.length === 10 ? `91${rawWa}` : rawWa);

      if (type === "Call" && activePhone) {
        window.open(`tel:${activePhone}`, "_self");
      } else if (type === "WhatsApp" && waPhone) {
        window.open(`https://wa.me/${waPhone}?text=${waEncoded}`, "_blank");
      }
    } catch (err: any) {
      if (err?.requiresTopUp || err?.message?.includes("0 enquiry tokens")) {
        setShowPaywall(true);
      } else {
        alert(err.message || "Failed to unlock contact details.");
      }
    } finally {
      setUnlocking(false);
    }
  };

  const handleCopyNumber = () => {
    const num = localProperty.contactNumber || localProperty.ownerPhone || "";
    if (num && !num.includes("XXXXX")) {
      navigator.clipboard.writeText(num);
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 2000);
    }
  };

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      localStorage.setItem("pending_deep_link", `/property/${localProperty.id}`);
      navigate("/login");
      return;
    }
    setInquiryLoading(true);
    try {
      await api.sendEnquiry(localProperty.id, {
        message: contactMessage,
        name: contactName,
        phone: contactPhone,
        email: contactEmail,
      });
      setInquirySent(true);
    } catch (err: any) {
      alert(err.message || "Failed to submit enquiry.");
    } finally {
      setInquiryLoading(false);
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({ title: property.title, url: window.location.href });
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert("Link copied to clipboard!");
    }
  };

  const renderMediaCard = (
    item: MediaItem,
    targetIdx: number,
    isMain: boolean,
    keySuffix: string
  ) => {
    return (
      <div
        key={`gallery-card-${keySuffix}`}
        onClick={() => {
          setActivePhotoIdx(targetIdx);
          setShowGalleryModal(true);
        }}
        className={`relative h-full w-full min-h-0 min-w-0 group cursor-pointer overflow-hidden ${
          isMain ? "rounded-3xl" : "rounded-2xl"
        } bg-slate-900 border border-slate-200/50 shadow-xs select-none`}
      >
        {/* 1. YouTube Video Card */}
        {item.type === "youtube" ? (
          <div className="relative w-full h-full overflow-hidden">
            <img
              src={item.thumbnailUrl || FALLBACK_IMAGE}
              alt="YouTube Video Tour"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 brightness-95"
            />
            {/* Dark gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/30 group-hover:from-black/85 transition-colors" />

            {/* Centered Red YouTube Play Button */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-red-600 group-hover:bg-red-700 text-white flex items-center justify-center shadow-2xl transition-all duration-300 group-hover:scale-110 group-active:scale-95">
                <svg className="w-6 h-6 sm:w-7 sm:h-7 fill-white ml-0.5" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
            </div>

            {/* Top YouTube Badge */}
            <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-600 text-white text-[10px] font-bold shadow-md z-10">
              <svg className="w-3.5 h-3.5 fill-white" viewBox="0 0 24 24">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
              </svg>
              <span>YouTube Video</span>
            </div>
          </div>
        ) : item.type === "video" ? (
          /* 2. Uploaded Video Card */
          <div className="relative w-full h-full overflow-hidden bg-black">
            <video
              src={item.url}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 brightness-95"
              muted
              playsInline
              preload="metadata"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/30 group-hover:from-black/85 transition-colors" />

            {/* Centered Play Button */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/95 group-hover:bg-white text-gray-900 flex items-center justify-center shadow-2xl transition-all duration-300 group-hover:scale-110 group-active:scale-95">
                <Play className="w-6 h-6 fill-gray-900 text-gray-900 ml-0.5" />
              </div>
            </div>

            {/* Video Tour Badge */}
            <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-xs text-white text-[10px] font-bold shadow-md z-10">
              <Play className="w-3 h-3 fill-white" />
              <span>Video Tour</span>
            </div>
          </div>
        ) : (
          /* 3. Image Card */
          <PropertyDetailPhoto
            src={item.url}
            alt={`${property.title} - photo`}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        )}

        {/* View All Photos Button (Bottom-left of Main Card, exactly like attached screen) */}
        {isMain && (property.status === "Sold" || (property.status as string) === "") && (
          <div className="absolute top-4 left-4 z-20">
            <span className="px-3 py-1 bg-red-600 text-white font-bold text-xs uppercase rounded-md shadow-md select-none tracking-wider">
              Sold Out
            </span>
          </div>
        )}
        {isMain && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActivePhotoIdx(0);
              setShowGalleryModal(true);
            }}
            className="absolute bottom-4 left-4 flex items-center gap-2 px-4 py-2.5 bg-[#1877F2] hover:bg-[#1565c0] text-white font-bold text-xs rounded-xl shadow-lg transition-all cursor-pointer z-20 hover:scale-105 active:scale-95"
          >
            <ImageIcon className="w-4 h-4" />
            <span>
              {hasVideoOrYt ? `View All Photos & Videos (${totalMedia})` : `View All Photos (${totalMedia})`}
            </span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] w-full flex flex-col font-sans">
      {/* Top Header */}
      <DesktopHeader />

      {/* Main Content Container matching Image 2 */}
      <main className="max-w-7xl mx-auto w-full px-6 py-8 flex flex-col gap-3">
        {/* Title Bar Section */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[1.4rem] font-semibold text-gray-900 tracking-tight font-display">
              {property.title}
              </h1>
              {(property.status === "Sold" || (property.status as string) === "") && (
                <span className="px-2.5 py-0.5 bg-red-600 text-white font-bold text-xs rounded-md shadow-xs select-none">
                  Sold Out
                </span>
              )}

            {/* Sub-bar Specs & Address */}
            <div className="flex flex-wrap items-center gap-6 text-sm text-gray-600 font-medium mt-3">
              <div className="flex items-center gap-4 bg-white px-3.5 py-1.5 rounded-full border border-gray-200 text-xs shadow-2xs">
                {isLand ? (
                  <>
                    <span className="flex items-center gap-1.5 font-semibold text-emerald-800">
                      <Trees className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      Land: {landArea.fullDisplay}
                    </span>
                    <span className="flex items-center gap-1.5 text-gray-600">
                      <Tag className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      {property.purpose || "For Sale"}
                    </span>
                    {landArea.pricePerCent !== "N/A" && (
                      <span className="flex items-center gap-1.5 text-gray-600">
                        <Layers className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                        {landArea.pricePerCent}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    {property.bedrooms !== undefined && (
                      <span className="flex items-center gap-1">
                        <BedDouble className="w-3.5 h-3.5 text-gray-400" />
                        Beds: {property.bedrooms}
                      </span>
                    )}
                    {property.bathrooms !== undefined && (
                      <span className="flex items-center gap-1">
                        <Bath className="w-3.5 h-3.5 text-gray-400" />
                        Baths: {property.bathrooms}
                      </span>
                    )}
                    {(property.areaSqft || property.buildingArea || property.landArea) && (
                      <span className="flex items-center gap-1">
                        <Maximize className="w-3.5 h-3.5 text-gray-400" />
                        Area: {property.buildingArea || landArea.primary}{property.landArea ? ` • Land: ${property.landArea}` : ""}
                      </span>
                    )}
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-gray-500">
                <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{property.address}, {property.district}</span>
              </div>
            </div>
          </div>

          {/* Right Action Icons & Price */}
          <div className="flex flex-col items-end gap-3">
            <div className="text-3xl font-extrabold text-gray-900 font-heading">
              {formatPrice(property.price)}
              <span className="text-xs text-gray-500 font-normal ml-1">
                {property.purpose === "For Rent" ? "/month" : ""}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onToggleSave}
                disabled={saving}
                className={`p-2.5 rounded-full border transition ${
                  property.isSaved
                    ? "bg-rose-50 border-rose-200 text-rose-600"
                    : "bg-white border-gray-200 text-gray-600 hover:border-gray-300"
                }`}
                title="Save Property"
              >
                <Heart className={`w-4 h-4 ${property.isSaved ? "fill-current" : ""}`} />
              </button>

              <button
                onClick={handleShare}
                className="p-2.5 rounded-full bg-white border border-gray-200 text-gray-600 hover:border-gray-300 transition"
                title="Share Property"
              >
                <Share2 className="w-4 h-4" />
              </button>

              <button
                onClick={() => window.print()}
                className="p-2.5 rounded-full bg-white border border-gray-200 text-gray-600 hover:border-gray-300 transition"
                title="Print Listing"
              >
                <Printer className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Photo Gallery Hero Grid (matching attached layout: 1 Main on left + 4 in 2x2 grid on right) */}
        <div className="relative w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 h-[460px] min-h-[460px] max-h-[460px] select-none">
            {/* Left: 1 Large Hero Card (7 columns, full height) */}
            <div className="lg:col-span-7 h-full min-h-0">
              {renderMediaCard(displaySlots[0].item, displaySlots[0].targetIdx, true, "main-0")}
            </div>

            {/* Right: 4 Cards in 2x2 Grid (5 columns) */}
            <div className="lg:col-span-5 grid grid-cols-2 grid-rows-[repeat(2,minmax(0,1fr))] gap-3.5 h-full min-h-0">
              {displaySlots.slice(1, 5).map((slot, i) =>
                renderMediaCard(slot.item, slot.targetIdx, false, `grid-${i + 1}`)
              )}
            </div>
          </div>
        </div>

        {/* Quick Property Meta Info (Property ID, User, Posted on, Views) matching design */}
        <div className="flex items-center divide-x divide-gray-200 py-1 select-none">
          <div className="pr-6 sm:pr-8">
            <div className="text-[12px] uppercase text-black font-semibold tracking-wider">Property ID</div>
            <div className="text-[12px] font-medium text-[#307f30] mt-0.5">{formattedPropertyId}</div>
          </div>
          <div className="px-6 sm:px-8">
            <div className="text-[12px] uppercase text-black font-semibold tracking-wider">User</div>
            <div className="text-[12px] font-medium text-[#307f30] mt-0.5">{formattedUserRole}</div>
          </div>
          <div className="px-6 sm:px-8">
            <div className="text-[12px] uppercase text-black font-semibold tracking-wider">Posted on</div>
            <div className="text-[12px] font-medium text-[#307f30] mt-0.5">{formattedPostedDate}</div>
          </div>
          <div className="pl-6 sm:pl-8">
            <div className="text-[12px] uppercase text-black font-semibold tracking-wider">Views</div>
            <div className="text-[12px] font-medium text-[#307f30] mt-0.5">{formattedViews}</div>
          </div>
        </div>

        {/* Main Body Split Section matching Image 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Main Content Column (8 Columns wide) */}
          <div className="lg:col-span-8 flex flex-col gap-8">
            {/* Description Card */}
            <div className="bg-white rounded-3xl p-8 border border-gray-200/80 shadow-xs">
              <h2 className="text-xl font-bold text-gray-900 mb-4 font-display">Description</h2>
              <div className="text-sm text-gray-600 leading-relaxed space-y-3">
                <p className={isDescExpanded ? "" : "line-clamp-4"}>
                  {property.description || "Located in a prime location in Kerala, this property offers excellent access to local transportation, shopping hubs, and educational institutions. Featuring modern architecture, ample natural lighting, and premium building materials throughout."}
                </p>
                <button
                  onClick={() => setIsDescExpanded(!isDescExpanded)}
                  className="text-blue-600 font-bold text-xs hover:underline mt-2 inline-block"
                >
                  {isDescExpanded ? "View Less" : "View More"}
                </button>
              </div>
            </div>

            {/* Overview Grid Card (8 Icon items matching Image 2) */}
            <div className="bg-white rounded-2xl p-4 border border-gray-200/80 shadow-xs">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-3.5 font-display">Overview</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {isLand ? (
                  <>
                    {/* 1. ID */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-emerald-600 shadow-xs">
                        <Building className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">ID</span>
                        <span className="text-xs font-extrabold text-gray-900">#{property.id}</span>
                      </div>
                    </div>

                    {/* 2. Property Type */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-emerald-600 shadow-xs">
                        <Trees className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">Type</span>
                        <span className="text-xs font-extrabold text-gray-900 truncate block">{property.propertyType}</span>
                      </div>
                    </div>

                    {/* 3. Total Land Area */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-emerald-600 shadow-xs">
                        <Maximize className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">{isLand ? "Land Area" : "Carpet Area"}</span>
                        <span className="text-xs font-extrabold text-emerald-600">{landArea.primary}</span>
                      </div>
                    </div>

                    {/* 4. Total Price */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-emerald-600 shadow-xs">
                        <Layers className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">TOTAL PRICE</span>
                        <span className="text-xs font-extrabold text-gray-900 truncate block">₹ {Math.round(property.price)}</span>
                      </div>
                    </div>

                    {/* 5. Rate */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-emerald-600 shadow-xs">
                        <Tag className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">{landArea.rateLabel}</span>
                        <span className="text-xs font-extrabold text-gray-900 truncate block">{landArea.rateValue}</span>
                      </div>
                    </div>

                    {/* 6. Purpose */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-emerald-600 shadow-xs">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">Purpose</span>
                        <span className="text-xs font-extrabold text-gray-900">{property.purpose || "For Sale"}</span>
                      </div>
                    </div>

                    {/* 7. Facing / Road Access */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-emerald-600 shadow-xs">
                        <Compass className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">Facing</span>
                        <span className="text-xs font-extrabold text-gray-900">{property.facing || "Road Facing"}</span>
                      </div>
                    </div>

                    {/* Land Type */}
                    {property.landType && (
                      <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                        <div className="p-2 rounded-lg bg-white shrink-0 text-emerald-600 shadow-xs">
                          <Layers className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">Land Type</span>
                          <span className="text-xs font-extrabold text-gray-900">{property.landType}</span>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {/* 1. ID */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-blue-600 shadow-xs">
                        <Building className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">ID</span>
                        <span className="text-xs font-extrabold text-gray-900">#{property.id}</span>
                      </div>
                    </div>

                    {/* 2. Type */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-blue-600 shadow-xs">
                        <Building className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">Type</span>
                        <span className="text-xs font-extrabold text-gray-900">{property.propertyType}</span>
                      </div>
                    </div>

                    {/* 3. Built-up / Building Area */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-blue-600 shadow-xs">
                        <Maximize className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">{property.buildingArea ? "Building Area" : "Super Built-up"}</span>
                        <span className="text-xs font-extrabold text-gray-900">{property.buildingArea || landArea.primary}</span>
                      </div>
                    </div>

                    {/* 4. Land Area */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-blue-600 shadow-xs">
                        <Maximize className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">Land Area</span>
                        <span className="text-xs font-extrabold text-gray-900">{property.landArea || landArea.primary}</span>
                      </div>
                    </div>

                    {/* 5. Bathrooms */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-blue-600 shadow-xs">
                        <Bath className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">Bathrooms</span>
                        <span className="text-xs font-extrabold text-gray-900">{property.bathrooms || 0} Rooms</span>
                      </div>
                    </div>

                    {/* 6. Bedrooms */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-blue-600 shadow-xs">
                        <BedDouble className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">Bedrooms</span>
                        <span className="text-xs font-extrabold text-gray-900">{property.bedrooms || 0} Rooms</span>
                      </div>
                    </div>

                    {/* 7. Property Age */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-blue-600 shadow-xs">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">Property Age</span>
                        <span className="text-xs font-extrabold text-gray-900">{property.propertyAge || "New"}</span>
                      </div>
                    </div>

                    {/* 8. Garages / Furnishing */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-blue-600 shadow-xs">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">Furnishing</span>
                        <span className="text-xs font-extrabold text-gray-900">{property.furnishing || "Unfurnished"}</span>
                      </div>
                    </div>

                    {/* 9. Facing */}
                    <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                      <div className="p-2 rounded-lg bg-white shrink-0 text-blue-600 shadow-xs">
                        <Compass className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">Facing</span>
                        <span className="text-xs font-extrabold text-gray-900">{property.facing || "Road Facing"}</span>
                      </div>
                    </div>

                    {/* 10. Land Type (if present) */}
                    {property.landType && (
                      <div className="flex items-center gap-2.5 p-2 rounded-xl bg-gray-50 border border-gray-100">
                        <div className="p-2 rounded-lg bg-white shrink-0 text-blue-600 shadow-xs">
                          <Layers className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold block">Land Type</span>
                          <span className="text-xs font-extrabold text-gray-900">{property.landType}</span>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Embedded Location Map Section */}
            <div className="bg-white rounded-3xl p-8 border border-gray-200/80 shadow-xs flex flex-col gap-4">
              <h2 className="text-xl font-bold text-gray-900 font-display">Location</h2>
              <div ref={mapContainerRef} className="w-full h-80 rounded-2xl bg-gray-100 border border-gray-200 overflow-hidden"></div>
            </div>
          </div>

          {/* Right Sticky Contact Seller Column (4 Columns wide matching Image 2) */}
          <div className="lg:col-span-4 sticky top-20">
            <div className="bg-white rounded-3xl p-8 border border-gray-200/80 shadow-lg flex flex-col gap-6">
              <h2 className="text-xl font-bold text-gray-900 font-display">Contact Sellers</h2>

              {/* Seller Avatar & Information */}
              <div 
                onClick={() => {
                  if (property.ownerId) {
                    navigate(`/agency/${property.ownerId}`);
                  }
                }}
                className="flex items-center gap-4 p-4 rounded-2xl bg-gray-50 hover:bg-gray-100/80 border border-gray-100 cursor-pointer transition-colors group select-none"
              >
                {property.ownerAvatarUrl || property.agencyLogoUrl ? (
                  <img
                    src={mediaUrl(property.ownerAvatarUrl || property.agencyLogoUrl!)}
                    alt="Seller Avatar"
                    className="w-14 h-14 rounded-full object-cover border-2 border-white shadow-sm group-hover:scale-105 transition-transform shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-xl flex items-center justify-center border-2 border-white shadow-sm group-hover:scale-105 transition-transform shrink-0">
                    {property.ownerName ? property.ownerName.charAt(0).toUpperCase() : "S"}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="font-medium text-base text-gray-900 group-hover:text-[#34a853] transition-colors truncate">
                    {property.ownerName || property.agencyName || property.brokerName || "Seller"}
                  </h3>
                  <p className="text-[11px] font-semibold text-blue-600 hover:underline mt-0.5">
                    View profile & all listings →
                  </p>
                </div>
              </div>

              {/* Direct Seller Contact Options (Phone & WhatsApp with Tokens) matching user mockup */}
              <div className="bg-[#FAF8F3] rounded-2xl p-5 border border-gray-200/80 flex flex-col gap-3.5 shadow-xs">
                {/* Header */}
                <span className="text-xs font-black uppercase tracking-wider text-gray-800 font-display flex items-center gap-1.5">
                  <Phone size={13} className="text-[#1B5E4F]" />
                  <span>SELLER CONTACT OPTIONS</span>
                </span>

                {/* Tokens or Unlocked Badge */}
                <div>
                  {hasAccess || isOwner ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-md shadow-2xs">
                      <Check size={13} className="stroke-[3]" />
                      <span>Unlocked</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-800 bg-white border border-gray-200 px-3 py-1 rounded-md shadow-2xs">
                      <Coins size={13} className="text-gray-700" />
                      <span>{userTokens > 0 ? `${userTokens} Tokens Available` : "0 Tokens Available"}</span>
                    </span>
                  )}
                </div>

                {/* Case 1: Unlocked / Owner -> Show real Phone and WhatsApp */}
                {hasAccess || isOwner ? (
                  <div className="flex flex-col gap-3">
                    {/* Property Leads Button */}
                    <button
                      type="button"
                      onClick={() => setShowAdminLeadsModal(true)}
                      className="w-full py-3 px-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium text-xs sm:text-sm rounded-none shadow-xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Link2 size={16} className="shrink-0" />
                      <span>Property Leads</span>
                    </button>

                    {/* Call & Copy Button */}
                    <div className="relative w-full">
                      <button
                        type="button"
                        onClick={() => handleContactAction("Call")}
                        className="w-full py-3 px-4 bg-[#1B5E4F] hover:bg-[#14483d] text-white font-medium text-xs sm:text-sm rounded-none shadow-xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                      >
                        <Phone size={15} />
                        <span>Call: {localProperty.contactNumber || localProperty.ownerPhone}</span>
                      </button>

                      {/* Copy Number Button with Tooltip */}
                      <button
                        type="button"
                        onClick={handleCopyNumber}
                        title={copiedPhone ? "Copied!" : "Copy phone number"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 bg-black/20 hover:bg-black/30 text-white rounded-none flex items-center justify-center transition-all cursor-pointer"
                      >
                        {copiedPhone ? <Check size={14} className="text-emerald-300 stroke-[2.5]" /> : <Copy size={14} />}
                      </button>
                    </div>

                    {/* WhatsApp Button */}
                    <button
                      type="button"
                      onClick={() => handleContactAction("WhatsApp")}
                      title={`Chat with ${sellerRole}`}
                      className="w-full py-3 px-4 bg-[#25D366] hover:bg-[#20bd5a] text-white font-medium text-xs sm:text-sm rounded-none shadow-xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                    >
                      <img src="/images/whatsapp.svg" alt="WhatsApp" className="w-[18px] h-[18px] object-contain shrink-0" />
                      <span>WhatsApp: {localProperty.whatsappNumber || localProperty.contactNumber || localProperty.ownerPhone}</span>
                    </button>

                    <p className="text-[11px] text-gray-500 font-medium text-center">
                      Direct contact unlocked. You have permanent access to this seller.
                    </p>
                  </div>
                ) : userTokens > 0 ? (
                  /* Case 2: User HAS Tokens -> Show Call (1 Token), WhatsApp (1 Token), Reveal Numbers */
                  <div className="flex flex-col gap-3">
                    {/* Property Leads Button */}
                    <button
                      type="button"
                      onClick={() => setShowAdminLeadsModal(true)}
                      className="w-full py-3 px-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium text-xs sm:text-sm rounded-none shadow-xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Link2 size={16} className="shrink-0" />
                      <span>Property Leads</span>
                    </button>

                    {/* Call (1 Token) */}
                    <button
                      type="button"
                      onClick={() => handleContactAction("Call")}
                      disabled={unlocking}
                      className="w-full py-3 px-4 bg-[#1B5E4F] hover:bg-[#14483d] text-white font-medium text-xs sm:text-sm rounded-none shadow-xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Phone size={15} />
                      <span>Call (1 Token)</span>
                    </button>

                    {/* WhatsApp (1 Token) */}
                    <button
                      type="button"
                      onClick={() => handleContactAction("WhatsApp")}
                      disabled={unlocking}
                      className="w-full py-3 px-4 bg-[#25D366] hover:bg-[#20bd5a] text-white font-medium text-xs sm:text-sm rounded-none shadow-xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                    >
                      <img src="/images/whatsapp.svg" alt="WhatsApp" className="w-[18px] h-[18px] object-contain shrink-0" />
                      <span>WhatsApp (1 Token)</span>
                    </button>

                    {/* Reveal Numbers Without Calling */}
                    <button
                      type="button"
                      onClick={() => handleContactAction("Unlock")}
                      disabled={unlocking}
                      className="w-full py-3 px-4 bg-white hover:bg-gray-50 border border-gray-200 text-gray-800 font-bold text-xs sm:text-sm rounded-none shadow-2xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Zap size={14} className="text-amber-500" />
                      <span>{unlocking ? "Unlocking Details..." : "Reveal Numbers Without Calling (1 Token)"}</span>
                    </button>

                    <p className="text-[11px] text-gray-500 font-medium text-center">
                      Uses 1 of your {userTokens} tokens. Once unlocked, access is permanent.
                    </p>
                  </div>
                ) : (
                  /* Case 3: 0 Tokens -> Show locked options that trigger paywall */
                  <div className="flex flex-col gap-3">
                    {/* Property Leads Button */}
                    <button
                      type="button"
                      onClick={() => setShowAdminLeadsModal(true)}
                      className="w-full py-3 px-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-medium text-xs sm:text-sm rounded-none shadow-xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Link2 size={16} className="shrink-0" />
                      <span>Property Leads</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowPaywall(true)}
                      className="w-full py-3 px-4 bg-[#1B5E4F] hover:bg-[#14483d] text-white font-medium text-xs sm:text-sm rounded-none shadow-xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Phone size={15} />
                      <span>Call (1 Token)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowPaywall(true)}
                      className="w-full py-3 px-4 bg-[#25D366] hover:bg-[#20bd5a] text-white font-medium text-xs sm:text-sm rounded-none shadow-xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                    >
                      <img src="/images/whatsapp.svg" alt="WhatsApp" className="w-[18px] h-[18px] object-contain shrink-0" />
                      <span>WhatsApp (1 Token)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowPaywall(true)}
                      className="w-full py-3 px-4 bg-white hover:bg-gray-50 border border-gray-200 text-gray-800 font-bold text-xs sm:text-sm rounded-none shadow-2xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Zap size={14} className="text-amber-500" />
                      <span>Reveal Numbers Without Calling (1 Token)</span>
                    </button>

                    <p className="text-[11px] text-gray-500 font-medium text-center">
                      You have 0 enquiry tokens remaining. Top up tokens to view seller contact numbers.
                    </p>
                  </div>
                )}
              </div>

              {/* Form Input Section */}
              <div className="border-t border-gray-100 pt-5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-gray-700 uppercase tracking-wider font-display flex items-center gap-1.5">
                    <MessageSquare size={13} className="text-[#1B5E4F]" />
                    <span>Send An Enquiry</span>
                  </span>
                  <span className="text-[10px] text-gray-400 font-medium">Delivered to seller</span>
                </div>

                {inquirySent ? (
                  <div className="p-5 bg-emerald-50/90 border border-emerald-200/80 rounded-2xl text-center flex flex-col items-center gap-2 animate-fade-in">
                    <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold shadow-xs">
                      <Check className="w-5 h-5 stroke-[2.5]" />
                    </div>
                    <h4 className="font-extrabold text-sm text-emerald-950">Enquiry Sent Successfully!</h4>
                    <p className="text-xs text-emerald-700/90 leading-relaxed max-w-xs">
                      The seller has received your message and contact details in their dashboard and will reach out shortly.
                    </p>
                    <button
                      type="button"
                      onClick={() => setInquirySent(false)}
                      className="mt-2 text-xs font-bold text-emerald-800 hover:underline cursor-pointer"
                    >
                      Send another message
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleInquirySubmit} className="flex flex-col gap-3">
                    <div className="relative">
                      <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        placeholder="Your Name"
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-gray-50/70 hover:bg-gray-50 focus:bg-white border border-gray-200 focus:border-[#1B5E4F] rounded-xl text-xs sm:text-sm outline-none transition-all font-medium text-gray-800 placeholder:text-gray-400 focus:ring-2 focus:ring-[#1B5E4F]/10"
                      />
                    </div>

                    <div className="relative">
                      <Phone className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="tel"
                        required
                        placeholder="Phone Number"
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-gray-50/70 hover:bg-gray-50 focus:bg-white border border-gray-200 focus:border-[#1B5E4F] rounded-xl text-xs sm:text-sm outline-none transition-all font-medium text-gray-800 placeholder:text-gray-400 focus:ring-2 focus:ring-[#1B5E4F]/10"
                      />
                    </div>

                    <div className="relative">
                      <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        placeholder="Email Address"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-gray-50/70 hover:bg-gray-50 focus:bg-white border border-gray-200 focus:border-[#1B5E4F] rounded-xl text-xs sm:text-sm outline-none transition-all font-medium text-gray-800 placeholder:text-gray-400 focus:ring-2 focus:ring-[#1B5E4F]/10"
                      />
                    </div>

                    <div>
                      <textarea
                        rows={3}
                        required
                        placeholder="Your Message"
                        value={contactMessage}
                        onChange={(e) => setContactMessage(e.target.value)}
                        className="w-full p-3 bg-gray-50/70 hover:bg-gray-50 focus:bg-white border border-gray-200 focus:border-[#1B5E4F] rounded-xl text-xs sm:text-sm outline-none transition-all font-medium text-gray-800 placeholder:text-gray-400 resize-none focus:ring-2 focus:ring-[#1B5E4F]/10 leading-relaxed"
                      ></textarea>
                    </div>

                    <button
                      type="submit"
                      disabled={inquiryLoading}
                      className="w-full py-3 px-4 bg-[#1B5E4F] hover:bg-[#14483d] text-white font-bold text-xs sm:text-sm rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                      {inquiryLoading ? (
                        <span>Sending Enquiry...</span>
                      ) : (
                        <>
                          <span>Send Enquiry</span>
                          <Send className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
          </div>
        </div>
      </div>
    </main>

      {/* Gallery Lightbox Modal */}
      {showGalleryModal && (
        <div 
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col justify-between items-center py-6 px-4 select-none animate-fade-in"
          onClick={() => setShowGalleryModal(false)}
        >
          {/* Top Actions: Counter & Close */}
          <div 
            className="w-full max-w-5xl px-4 flex justify-between items-center text-white/90 z-20"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="font-mono text-xs font-bold uppercase bg-white/10 px-3 py-1.5 rounded-full border border-white/10">
              {activePhotoIdx + 1} / {totalMedia}
            </span>
            <button
              onClick={() => setShowGalleryModal(false)}
              className="p-2 bg-white/10 hover:bg-white/20 text-white rounded-full transition cursor-pointer"
              aria-label="Close Lightbox"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Main Media Preview Area with Navigation Arrows */}
          <div 
            className="relative w-full max-w-5xl flex-1 flex items-center justify-center p-2 my-2"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Left Arrow Button */}
            {totalMedia > 1 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setActivePhotoIdx((prev) => (prev > 0 ? prev - 1 : totalMedia - 1));
                }}
                className="absolute left-2 sm:left-6 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center border border-white/20 backdrop-blur-sm transition-all active:scale-95 cursor-pointer shadow-xl"
                aria-label="Previous Media"
              >
                <ChevronLeft className="w-7 h-7 stroke-[2.5]" />
              </button>
            )}

            {/* Media Content */}
            <div className="w-full h-full flex items-center justify-center p-2 sm:p-4">
              {(() => {
                const current = allMedia[activePhotoIdx] || allMedia[0];
                if (current.type === "youtube") {
                  return (
                    <div className="w-full max-w-4xl aspect-video rounded-2xl overflow-hidden shadow-2xl bg-black border border-white/10">
                      <iframe
                        src={current.embedUrl || `https://www.youtube.com/embed/${current.videoId}?autoplay=1&rel=0`}
                        title="Property YouTube Video"
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  );
                } else if (current.type === "video") {
                  return (
                    <video
                      src={current.url}
                      controls
                      autoPlay
                      className="max-h-[75vh] max-w-full rounded-2xl shadow-2xl"
                    />
                  );
                } else {
                  return (
                    <img
                      src={current.url}
                      alt={`Gallery view ${activePhotoIdx + 1}`}
                      className="max-h-[75vh] max-w-full object-contain rounded-2xl shadow-2xl"
                    />
                  );
                }
              })()}
            </div>

            {/* Right Navigation Arrow */}
            {totalMedia > 1 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setActivePhotoIdx((prev) => (prev < totalMedia - 1 ? prev + 1 : 0));
                }}
                className="absolute right-2 sm:right-6 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center border border-white/20 backdrop-blur-sm transition-all active:scale-95 cursor-pointer shadow-xl"
                aria-label="Next Media"
              >
                <ChevronRight className="w-7 h-7 stroke-[2.5]" />
              </button>
            )}
          </div>

          {/* Bottom Thumbnails Strip */}
          <div 
            className="w-full max-w-5xl px-4 overflow-x-auto no-scrollbar flex gap-2.5 justify-center py-2 z-20"
            onClick={(e) => e.stopPropagation()}
          >
            {allMedia.map((item, idx) => (
              <button
                key={`lightbox-thumb-${idx}`}
                onClick={() => setActivePhotoIdx(idx)}
                className={`w-14 h-14 rounded-xl overflow-hidden shrink-0 border-2 relative transition-all cursor-pointer ${
                  activePhotoIdx === idx
                    ? "border-blue-500 scale-105 shadow-md"
                    : "border-transparent opacity-50 hover:opacity-100"
                }`}
              >
                {item.type === "youtube" ? (
                  <>
                    <img
                      src={item.thumbnailUrl || FALLBACK_IMAGE}
                      alt={`thumb ${idx}`}
                      className="w-full h-full object-cover brightness-[0.7]"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-5 h-5 rounded-full bg-red-600 flex items-center justify-center">
                        <svg className="w-2.5 h-2.5 fill-white ml-0.5" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </div>
                    </div>
                  </>
                ) : item.type === "video" ? (
                  <>
                    <video
                      src={item.url}
                      className="w-full h-full object-cover brightness-[0.6]"
                      muted
                      playsInline
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Play className="w-4 h-4 fill-white text-white" />
                    </div>
                  </>
                ) : (
                  <img src={item.url} alt={`thumb ${idx}`} className="w-full h-full object-cover" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Subscription / Token Paywall Modal */}
      {showPaywall && (
        <SubscriptionPaywallModal
          targetRole={user?.role || "user"}
          initialPlanType="enquiry_pack"
          onClose={() => setShowPaywall(false)}
          onSuccess={async () => {
            setShowPaywall(false);
            if (token) {
              try {
                const refreshed = await api.getProfile();
                login(token, refreshed);
                const freshProp = await api.fetchProperty(localProperty.id);
                setLocalProperty(freshProp);
                if (onPropertyUpdate) onPropertyUpdate(freshProp);
              } catch (e) {
                console.error("Failed to refresh user profile or property:", e);
              }
            }
          }}
        />
      )}

      {/* Property Leads Admin Popup Modal with Red Close Button */}
      {showAdminLeadsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-sm sm:max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden relative animate-in zoom-in-95 duration-200 p-6 sm:p-7">
            {/* Red Close Button */}
            <button
              type="button"
              onClick={() => setShowAdminLeadsModal(false)}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-red-500 hover:bg-red-600 active:scale-95 text-white flex items-center justify-center shadow-md transition-all cursor-pointer"
              title="Close"
            >
              <X size={18} className="stroke-[2.5]" />
            </button>

            {/* Icon */}
            <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4 border border-blue-100 shadow-xs">
              <Link2 size={26} className="stroke-[2.5]" />
            </div>

            <h3 className="text-lg sm:text-xl font-bold text-slate-900 text-center font-display">
              Property Leads
            </h3>
            
            <p className="text-xs sm:text-sm font-medium text-slate-600 text-center mt-2 leading-relaxed">
              Contact Aira Properties Admin for Leads details
            </p>

            <div className="mt-5 p-4 bg-slate-50 rounded-2xl border border-slate-200/80 flex flex-col items-center gap-1.5 text-center">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Aira Properties Admin Desk
              </span>
              <span className="text-base sm:text-lg font-extrabold text-slate-900 tracking-wide font-mono">
                {adminContactNumber}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-5">
              <a
                href={`tel:${adminContactNumber.replace(/\D/g, "")}`}
                className="py-3 px-4 bg-[#1B5E4F] hover:bg-[#14483d] text-white rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95 text-center"
              >
                <Phone size={15} />
                <span>Call Admin</span>
              </a>
              <a
                href={`https://wa.me/${adminContactNumber.replace(/\D/g, "").startsWith("91") ? adminContactNumber.replace(/\D/g, "") : `91${adminContactNumber.replace(/\D/g, "")}`}?text=${encodeURIComponent(`Hi Admin, I would like to get Leads details for Property #${localProperty.id} (${localProperty.title}).`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-3 px-4 bg-[#25D366] hover:bg-[#20bd5a] text-white rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95 text-center"
              >
                <img src="/images/whatsapp.svg" alt="WhatsApp" className="w-[18px] h-[18px] object-contain" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Footer matching user mockup media_1788721045135.png */}
      <DesktopFooter />
    </div>
  );
}
