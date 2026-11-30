import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import { Heart, Share2, Flag, Phone, MessageCircle, ChevronLeft, ChevronRight, MapPin, X, Star, Maximize, BedDouble, Bath, Compass, Eye, Download, Play, Shield, Award, Calendar, Check, Building, Building2, Scan, ShieldCheck, Users, CheckCircle2, Tag, Image as ImageIcon, Coins, Zap, Copy, Link2, Layers } from "lucide-react";
import { api, ApiPropertyDetail, mediaUrl, formatArea, getLandAreaDetails, parseYouTubeVideo } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";
import RoleBadge from "@/components/RoleBadge";
import BottomNav from "@/components/BottomNav";
import PropertyViewersModal from "@/components/PropertyViewersModal";
import SubscriptionPaywallModal from "@/components/SubscriptionPaywallModal";
import DesktopPropertyDetailsView from "@/components/DesktopPropertyDetailsView";
import AppDownloadInterstitial from "./AppDownloadInterstitial";
import PageLoader from "@/components/PageLoader";
import PropertyDetailPhoto from "@/components/PropertyDetailPhoto";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80";

const DISTRICT_COORDINATES: Record<string, { lat: number; lng: number }> = {
  Wayanad: { lat: 11.6854, lng: 76.1320 },
  Kozhikode: { lat: 11.2588, lng: 75.7804 },
  Kannur: { lat: 11.8745, lng: 75.3704 },
  Kasaragod: { lat: 12.5102, lng: 74.9852 },
  Malappuram: { lat: 11.0735, lng: 76.0740 },
  Palakkad: { lat: 10.7867, lng: 76.6547 },
  Thrissur: { lat: 10.5276, lng: 76.2144 },
  Ernakulam: { lat: 9.9816, lng: 76.2999 },
  Idukki: { lat: 9.9189, lng: 77.1025 },
  Kottayam: { lat: 9.5916, lng: 76.5221 },
  Alappuzha: { lat: 9.4981, lng: 76.3388 },
  Pathanamthitta: { lat: 9.2648, lng: 76.7870 },
  Kollam: { lat: 8.8932, lng: 76.6141 },
  Thiruvananthapuram: { lat: 8.5241, lng: 76.9366 }
};

function PropertyLocationMap({ latitude, longitude, title, address, district }: { latitude?: number | string | null; longitude?: number | string | null; title: string; address: string; district: string }) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const routeLayerRef = useRef<any>(null);

  const [showDirectionsModal, setShowDirectionsModal] = useState(false);
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);
  const [routeInfo, setRouteInfo] = useState<{ distance: string; duration: string } | null>(null);

  const lat = latitude ? parseFloat(String(latitude)) : (DISTRICT_COORDINATES[district]?.lat || 10.850516);
  const lng = longitude ? parseFloat(String(longitude)) : (DISTRICT_COORDINATES[district]?.lng || 76.271080);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    const initMap = () => {
      if (window.L && mapContainerRef.current) {
        if (mapRef.current && typeof mapRef.current.remove === "function") {
          mapRef.current.remove();
          mapRef.current = null;
        }

        const map = window.L.map(mapContainerRef.current, {
          center: [lat, lng],
          zoom: 13,
          zoomControl: false,
        });

        window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap"
        }).addTo(map);

        const customIcon = window.L.divIcon({
          className: "custom-leaflet-property-detail-pin",
          html: `<div style="
            background: #1B5E4F;
            color: #ffffff;
            padding: 5px 12px;
            border-radius: 20px;
            font-weight: 800;
            font-size: 11px;
            border: 2px solid #ffffff;
            box-shadow: 0 4px 10px rgba(0,0,0,0.3);
            white-space: nowrap;
          ">📍 ${title.slice(0, 22)}</div>`,
          iconSize: null,
        });

        window.L.marker([lat, lng], { icon: customIcon }).addTo(map);
        mapRef.current = map;
      } else {
        timer = setTimeout(initMap, 200);
      }
    };

    initMap();
    return () => clearTimeout(timer);
  }, [lat, lng, title]);

  const googleMapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

  const fetchLiveRoute = () => {
    if (!navigator.geolocation || !mapRef.current || !window.L) return;
    setIsCalculatingRoute(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const userLat = pos.coords.latitude;
          const userLng = pos.coords.longitude;

          const userIcon = window.L.divIcon({
            className: "user-location-pin",
            html: `<div style="
              width: 14px;
              height: 14px;
              background: #2563eb;
              border: 3px solid #ffffff;
              border-radius: 50%;
              box-shadow: 0 0 10px rgba(37,99,235,0.6);
            "></div>`,
            iconSize: [14, 14],
          });
          window.L.marker([userLat, userLng], { icon: userIcon }).addTo(mapRef.current);

          const res = await fetch(
            `https://router.project-osrm.org/route/v1/driving/${userLng},${userLat};${lng},${lat}?overview=full&geometries=geojson`
          );
          const data = await res.json();
          if (data.routes && data.routes[0]) {
            const route = data.routes[0];
            const coords = route.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]]);

            if (routeLayerRef.current) {
              mapRef.current.removeLayer(routeLayerRef.current);
            }

            const polyline = window.L.polyline(coords, {
              color: "#2fa858",
              weight: 5,
              opacity: 0.9,
              dashArray: "1, 8",
            }).addTo(mapRef.current);
            routeLayerRef.current = polyline;

            mapRef.current.fitBounds(polyline.getBounds(), { padding: [30, 30] });

            const distKm = (route.distance / 1000).toFixed(1);
            const durationMin = Math.round(route.duration / 60);
            setRouteInfo({
              distance: `${distKm} km`,
              duration: durationMin > 60 ? `${Math.floor(durationMin / 60)}h ${durationMin % 60}m` : `${durationMin} mins`,
            });
          }
        } catch (err) {
          console.warn("Could not calculate live route:", err);
        } finally {
          setIsCalculatingRoute(false);
        }
      },
      () => {
        setIsCalculatingRoute(false);
      },
      { timeout: 8000 }
    );
  };

  const handleOpenDirections = (e: React.MouseEvent) => {
    e.preventDefault();

    const nativeApp = (window as any).AiraNativeApp;
    // 1. If running in updated native app with openDirections method
    if (nativeApp && typeof nativeApp.openDirections === "function") {
      nativeApp.openDirections(lat, lng, title || "Property Location");
      return;
    }

    // 2. If running in older installed APK shell without openDirections:
    // DO NOT navigate the webview to google.com/maps (causes net::ERR_UNKNOWN_URL_SCHEME).
    // Instead, open our rich in-app Directions modal and plot route!
    if (nativeApp) {
      setShowDirectionsModal(true);
      fetchLiveRoute();
      return;
    }

    // 3. In standard browsers (Chrome, Safari, Firefox):
    // Open in new tab so the user stays on the site
    const destination = `${lat},${lng}`;
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${destination}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="bg-white rounded-3xl border border-charcoal/5 p-4 shadow-sm flex flex-col gap-3 text-left">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-display font-extrabold text-sm text-ink flex items-center gap-1.5">
            <img src="/Google_Maps.svg" alt="Google Maps" className="w-4 h-5 object-contain shrink-0" />
            <span>Property Location Map</span>
          </h3>
          <p className="text-[10px] text-slate font-semibold mt-1 line-clamp-2 leading-relaxed">
            {[address, district].filter(Boolean).join(", ")}
          </p>
        </div>
        <button
          onClick={handleOpenDirections}
          type="button"
          className="shrink-0 flex flex-col items-center justify-center px-2 py-1.5 border border-[#2fa858] rounded-md bg-white hover:bg-emerald-50/50 active:scale-95 transition-all cursor-pointer no-underline min-w-[50px] shadow-2xs group"
          title="Open Directions"
        >
          <img
            src="/map-location.svg"
            alt="Open Directions"
            className="w-6 h-6 object-contain group-hover:scale-105 transition-transform"
          />
          <span className="text-[10px] font-bold text-[#2fa858] leading-tight mt-0.5">
            Open
          </span>
        </button>
      </div>

      <div className="relative w-full h-52 rounded-2xl overflow-hidden border border-charcoal/8 bg-slate-100 shadow-inner">
        <div ref={mapContainerRef} className="w-full h-full z-0" />
      </div>

      {/* In-App Directions Modal for Mobile App */}
      {showDirectionsModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-charcoal/8 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-500/20 flex items-center justify-center">
                  <img src="/map-location.svg" alt="Location" className="w-5 h-5 object-contain" />
                </div>
                <div>
                  <h4 className="font-display font-extrabold text-sm text-ink">Property Directions</h4>
                  <p className="text-[11px] text-slate-500 font-medium">Get directions & coordinates</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDirectionsModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Destination Info */}
            <div className="bg-slate-50 rounded-2xl p-3.5 border border-charcoal/5 flex flex-col gap-1.5">
              <div className="flex items-start gap-2">
                <MapPin size={15} className="text-[#C69214] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-ink leading-snug">{title}</p>
                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed mt-0.5">
                    {[address, district].filter(Boolean).join(", ")}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 bg-white rounded-lg p-2 border border-charcoal/5 mt-1">
                <span>📍 {lat.toFixed(6)}, {lng.toFixed(6)}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`${lat},${lng}`);
                    setCopiedCoords(true);
                    setTimeout(() => setCopiedCoords(false), 2000);
                  }}
                  className="px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-[#2fa858] font-bold text-[10.5px] rounded border border-[#2fa858]/30 flex items-center gap-1 transition-colors"
                >
                  {copiedCoords ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedCoords ? "Copied!" : "Copy"}</span>
                </button>
              </div>
            </div>

            {/* Live Route Summary */}
            {routeInfo ? (
              <div className="bg-emerald-50/80 border border-emerald-500/20 rounded-2xl p-3 flex items-center justify-around text-center">
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-bold text-emerald-700 block">Driving Distance</span>
                  <span className="text-base font-extrabold text-emerald-900">{routeInfo.distance}</span>
                </div>
                <div className="h-8 w-px bg-emerald-200" />
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-bold text-emerald-700 block">Est. Time</span>
                  <span className="text-base font-extrabold text-emerald-900">{routeInfo.duration}</span>
                </div>
              </div>
            ) : isCalculatingRoute ? (
              <div className="bg-slate-50 rounded-xl p-3 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <div className="w-3.5 h-3.5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                <span>Calculating live route from your location...</span>
              </div>
            ) : null}

            {/* Action Buttons */}
            <div className="flex flex-col gap-2 pt-1">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Directions to ${title}: https://maps.google.com/?q=${lat},${lng}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-3 bg-[#25D366] hover:bg-[#20bd5a] text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all"
              >
                <MessageCircle size={16} />
                <span>Open in WhatsApp & Share</span>
              </a>

              <a
                href="/airaproperties.apk"
                download="airaproperties.apk"
                className="w-full py-2.5 px-3 bg-ink hover:bg-charcoal text-white font-extrabold text-xs rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all"
              >
                <Download size={15} />
                <span>Update App to v1.2.3 (Enables 1-Click Google Maps)</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function formatPrice(price: number): string {
  const num = Number(price);
  if (!num || isNaN(num)) return "₹0";
  const formatted = Math.round(num).toLocaleString("en-IN");
  if (num >= 10000000) return `₹${formatted} Cr`;
  if (num >= 100000) return `₹${formatted} L`;
  if (num >= 1000) return `₹${formatted} K`;
  return `₹${formatted}`;
}

function getYoutubeEmbedUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  if (match && match[2].length === 11) {
    return `https://www.youtube.com/embed/${match[2]}`;
  }
  return null;
}

export default function PublicPropertyDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isJustUpdated = new URLSearchParams(location.search).get("updated") === "true";
  const { token, user, login, refreshUser } = useAuth();

  useEffect(() => {
    if (token && refreshUser) {
      refreshUser();
    }
  }, [token]);
  const [property, setProperty] = useState<ApiPropertyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showViewersModal, setShowViewersModal] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [bypassInterstitial, setBypassInterstitial] = useState(false);
  const [isDescExpanded, setIsDescExpanded] = useState(false);
  const [tourScheduled, setTourScheduled] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [selectedTourDate, setSelectedTourDate] = useState("");
  const [calendarNavigationDate, setCalendarNavigationDate] = useState(new Date());
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [enableScheduleVisit, setEnableScheduleVisit] = useState(true);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [showAdminLeadsModal, setShowAdminLeadsModal] = useState(false);
  const [adminContactNumber, setAdminContactNumber] = useState("+91 7012021221");

  useEffect(() => {
    api.fetchSetting("admin_contact_number").then((res) => {
      if (res?.value) setAdminContactNumber(res.value);
    }).catch(() => {});
  }, []);
  const carouselRef = useRef<HTMLDivElement>(null);

  const handleThumbnailClick = (idx: number) => {
    if (carouselRef.current) {
      carouselRef.current.scrollTo({
        left: carouselRef.current.clientWidth * idx,
        behavior: "smooth"
      });
      setActiveIdx(idx);
    }
  };

  const [isDesktop, setIsDesktop] = useState(window.innerWidth >= 1000);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
      setIsDesktop(window.innerWidth >= 1000);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!token && window.innerWidth >= 1000) {
      if (id) {
        localStorage.setItem("pending_deep_link", `/property/${id}`);
      }
      navigate("/login", { replace: true, state: { from: `/property/${id}` } });
    }
  }, [token, id, navigate]);

  const isOwner = user && property && user.id === property.ownerId;
  const hasAccess = !!property?.contactAccess;

  useEffect(() => {
    if (lightboxIdx === null || !property) return;
    const total = (property.images?.length || 0) + (property.videos?.length || 0);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        setLightboxIdx((prev) => (prev !== null ? (prev > 0 ? prev - 1 : total - 1) : 0));
      } else if (e.key === "ArrowRight") {
        setLightboxIdx((prev) => (prev !== null ? (prev < total - 1 ? prev + 1 : 0) : 0));
      } else if (e.key === "Escape") {
        setLightboxIdx(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxIdx, property]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .fetchProperty(id)
      .then((data) => setProperty(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));

    api.fetchSetting("enable_schedule_visit")
      .then((data) => {
        if (data && data.value !== undefined) {
          setEnableScheduleVisit(data.value === "true");
        }
      })
      .catch((err) => console.error("Failed to load enable_schedule_visit setting:", err));
  }, [id]);

  async function handleToggleSave() {
    if (!token) {
      navigate("/login");
      return;
    }
    if (!property) return;

    setSaving(true);
    try {
      const { saved } = await api.toggleSaveProperty(property.id);
      setProperty({ 
        ...property, 
        isSaved: saved, 
        saveCount: property.saveCount + (saved ? 1 : -1) 
      });
    } catch (err: any) {
      alert(err.message || "Failed to update saved status.");
    } finally {
      setSaving(false);
    }
  }

  async function handleScheduleTour(dateString: string) {
    if (!token) {
      navigate("/login");
      return;
    }
    if (!dateString) return;
    try {
      setSaving(true);
      await api.schedulePropertyTour(Number(id), dateString);
      setTourScheduled(true);
      setShowCalendarModal(false);
      alert(`Visit successfully scheduled for ${dateString}!`);
    } catch (err: any) {
      alert(err.message || "Failed to schedule visit.");
    } finally {
      setSaving(false);
    }
  }

  function handleShare() {
    const url = window.location.href;
    if (navigator.share) {
      navigator.share({ title: property?.title, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url);
    }
  }

  const logClickEnquiry = async (type: "WhatsApp" | "Call") => {
    if (!property) return;
    try {
      await api.sendEnquiry(property.id, `Clicked ${type} contact button`);
    } catch (err) {
      console.error("Failed to log contact click:", err);
    }
  };

  const handleContactClick = async (e: React.MouseEvent, type: "Call" | "WhatsApp") => {
    e.preventDefault();
    if (!token) {
      localStorage.setItem("pending_deep_link", `/property/${id}`);
      navigate("/login");
      return;
    }
    if (!property) return;
    
    const userTokens = user?.enquiryCreditsLeft ?? 0;
    if (!hasAccess && !isOwner && userTokens <= 0) {
      setShowPaywall(true);
      return;
    }

    try {
      api.logLeadInteraction(property.id, type);
      if (!hasAccess && !isOwner) {
        // Unlock contact by deducting 1 token (or free if already unlocked)
        const res = await api.recordClickInquiry(property.id, type);

        // Fetch refreshed property with unmasked contact numbers
        const fresh = await api.fetchProperty(property.id);
        setProperty(fresh);

        if (res && res.enquiryCreditsLeft !== undefined && user) {
          login(localStorage.getItem("kr_token") || "", {
            ...user,
            enquiryCreditsLeft: res.enquiryCreditsLeft,
          });
        }

        const rawNumber = type === "Call" 
          ? (res.contactNumber || fresh.contactNumber || fresh.ownerPhone)
          : (res.whatsappNumber || fresh.whatsappNumber || fresh.ownerPhone);

        const cleanNumber = (rawNumber || "").replace(/\D/g, "");
        const waPhone = cleanNumber.length === 10 ? `91${cleanNumber}` : cleanNumber;

        const targetUrl = type === "Call"
          ? `tel:${rawNumber}`
          : `https://wa.me/${waPhone}?text=${waMessage}`;
        
        window.open(targetUrl, "_blank");
        logClickEnquiry(type);
      } else {
        const rawNumber = type === "Call"
          ? (property.contactNumber || property.ownerPhone)
          : (property.whatsappNumber || property.ownerPhone);

        const cleanNumber = (rawNumber || "").replace(/\D/g, "");
        const waPhone = cleanNumber.length === 10 ? `91${cleanNumber}` : cleanNumber;

        const targetUrl = type === "Call"
          ? `tel:${rawNumber}`
          : `https://wa.me/${waPhone}?text=${waMessage}`;
        
        window.open(targetUrl, "_blank");
        logClickEnquiry(type);
      }
    } catch (err: any) {
      setShowPaywall(true);
    }
  };

  if (loading) {
    return <PageLoader label="Loading property..." fullScreen />;
  }
  if (error || !property) {
    return <p className="px-4 py-10 text-sm text-coral">{error || "Property not found."}</p>;
  }

  if (!token && (isDesktop || window.innerWidth >= 1000)) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-[#1B5E4F] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-semibold text-gray-700">Please sign in to view property details...</p>
        </div>
      </div>
    );
  }

  const showInterstitial = !token && !bypassInterstitial;

  if (showInterstitial) {
    return (
      <AppDownloadInterstitial 
        propertyTitle={property.title} 
        onMaybeLater={() => setBypassInterstitial(true)} 
      />
    );
  }

  const priceStr = formatPrice(property.price);
  const locationStr = [property.address, property.district, property.state].filter(Boolean).join(", ");
  const listedByStr = property.listingRole === "Agency"
    ? (property.agencyName || "Agency")
    : property.listingRole === "Broker"
    ? (property.brokerName || "Broker")
    : (property.ownerName || "Owner");

  const messageText = `Hi, I'm interested in "${property.title}" listed on Aira Properties.

*Property Details:*
- *Price*: ${priceStr}
- *Location*: ${locationStr}
- *Listed By*: ${listedByStr}

View Details: ${window.location.origin}/property/${property.id}`;

  const waMessage = encodeURIComponent(messageText);

  if (isDesktop && property) {
    return (
      <div className="w-full min-h-screen bg-[#FAF8F3]">
        {isJustUpdated && (
          <div className="max-w-6xl mx-auto pt-4 px-4">
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm animate-fade-in">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>Property listing updated and published successfully!</span>
            </div>
          </div>
        )}
        <DesktopPropertyDetailsView 
          property={property} 
          onToggleSave={handleToggleSave}
          saving={saving}
          onPropertyUpdate={(updated) => setProperty(updated)}
        />
      </div>
    );
  }

  const formattedPropertyId = (() => {
    if (!property?.id) return "P34";
    const idStr = String(property.id);
    return idStr.startsWith("P") ? idStr : `P${idStr}`;
  })();

  const formattedUserRole = property?.listingRole || "Owner";

  const formattedPostedDate = (() => {
    if (!property?.createdAt) return "07/Oct/2026";
    try {
      const d = new Date(property.createdAt);
      if (isNaN(d.getTime())) return "07/Oct/2026";
      const day = String(d.getDate()).padStart(2, "0");
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const month = monthNames[d.getMonth()];
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    } catch {
      return "07/Oct/2026";
    }
  })();

  const formattedViews = property?.views !== undefined && property?.views !== null ? property.views : 0;

  const rawYt = property.youtubeUrl || (property as any).youtube_url;
  const ytParsed = parseYouTubeVideo(rawYt);

  type MobileMedia = {
    type: "image" | "video" | "youtube";
    url: string;
    thumbnailUrl?: string;
    embedUrl?: string;
    videoId?: string;
  };

  const mobileMedia: MobileMedia[] = [];
  (property.images || []).forEach((img) => {
    if (img) mobileMedia.push({ type: "image", url: mediaUrl(img) });
  });
  if (ytParsed && rawYt) {
    mobileMedia.push({
      type: "youtube",
      url: rawYt,
      thumbnailUrl: ytParsed.thumbnailUrl,
      embedUrl: ytParsed.embedUrl,
      videoId: ytParsed.videoId,
    });
  }
  (property.videos || []).forEach((vid) => {
    if (vid) mobileMedia.push({ type: "video", url: mediaUrl(vid) });
  });
  if (mobileMedia.length === 0) {
    mobileMedia.push({ type: "image", url: FALLBACK_IMAGE });
  }

  return (
    <div className="w-full min-h-screen bg-[#FAF8F3] py-4">
      <div className="app-container w-full max-w-[420px] mx-auto bg-cream min-h-screen relative shadow-md overflow-x-hidden pb-28 text-left">
        {isJustUpdated && (
          <div className="mx-4 mt-3 mb-1 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm animate-fade-in">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span>Property listing updated and published successfully!</span>
          </div>
        )}
        {/* Top Banner Carousel */}
        <div className="relative px-4 pt-4">
          <div className="relative aspect-[4/3] rounded-3xl overflow-hidden border border-charcoal/8 bg-slate-100 shadow-md">
            <div 
              ref={carouselRef}
              onScroll={(e) => {
                const container = e.currentTarget;
                const scrollPos = container.scrollLeft;
                const width = container.offsetWidth;
                if (width > 0) {
                  setActiveIdx(Math.round(scrollPos / width));
                }
              }}
              className="flex w-full h-full overflow-x-auto snap-x snap-mandatory no-scrollbar"
            >
              {mobileMedia.map((m, idx) => {
                if (m.type === "youtube") {
                  return (
                    <div 
                      key={`media-${idx}`} 
                      className="w-full h-full flex-shrink-0 snap-start bg-black flex items-center justify-center cursor-pointer relative"
                      onClick={() => setLightboxIdx(idx)}
                    >
                      <img
                        src={m.thumbnailUrl || FALLBACK_IMAGE}
                        alt="YouTube Tour"
                        className="w-full h-full object-cover brightness-90"
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-12 h-12 rounded-2xl bg-red-600 flex items-center justify-center shadow-lg">
                          <svg className="w-6 h-6 fill-white ml-0.5" viewBox="0 0 24 24">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </div>
                      </div>
                      <div className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-red-600 text-white text-[9px] font-bold shadow">
                        YouTube
                      </div>
                    </div>
                  );
                } else if (m.type === "video") {
                  return (
                    <div 
                      key={`media-${idx}`} 
                      className="w-full h-full flex-shrink-0 snap-start bg-black flex items-center justify-center cursor-pointer relative"
                      onClick={() => setLightboxIdx(idx)}
                    >
                      <video
                        src={m.url}
                        controls
                        className="w-full h-full object-contain"
                      />
                    </div>
                  );
                } else {
                  return (
                    <div 
                      key={`media-${idx}`} 
                      className="w-full h-full flex-shrink-0 snap-start cursor-pointer"
                      onClick={() => setLightboxIdx(idx)}
                    >
                      <PropertyDetailPhoto
                        src={m.url}
                        alt={`${property.title} - ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  );
                }
              })}
            </div>

            {/* Floating Top Control Actions */}
            <div className="absolute top-4 left-4 right-4 flex justify-between items-center z-20 select-none">
              <button
                onClick={() => navigate(-1)}
                className="w-9 h-9 flex items-center justify-center bg-forest text-cream rounded-full shadow-md hover:bg-forest/90 active:scale-95 transition-all cursor-pointer"
                aria-label="Back"
              >
                <ChevronLeft size={21} className="stroke-[2.5]" />
              </button>
              <div className="flex gap-2">
                <button
                  onClick={handleToggleSave}
                  disabled={saving}
                  className="w-9 h-9 flex items-center justify-center bg-white text-charcoal rounded-full shadow-md hover:bg-slate-50 active:scale-95 transition-all cursor-pointer"
                  aria-label="Save"
                >
                  <Heart size={18} className={property.isSaved ? "fill-coral text-coral stroke-none" : "text-[#0d4c3a] stroke-[2.5]"} />
                </button>
                <button
                  onClick={handleShare}
                  className="w-9 h-9 flex items-center justify-center bg-white text-[#0d4c3a] rounded-full shadow-md hover:bg-slate-50 active:scale-95 transition-all cursor-pointer"
                  aria-label="Share"
                >
                  <Share2 size={17} className="stroke-[2.5]" />
                </button>
              </div>
            </div>

            {/* Bottom Left indicator image count */}
            {(() => {
              const total = mobileMedia.length;
              if (total <= 1) return null;
              return (
                <div 
                  onClick={() => setLightboxIdx(activeIdx)}
                  className="absolute bottom-4 left-4 z-20 flex gap-1 bg-black/45 backdrop-blur-sm px-2.5 py-1 rounded-full items-center text-white text-[9.5px] font-black select-none shadow-sm cursor-pointer hover:bg-black/60 transition-colors"
                >
                  <ImageIcon size={11} className="text-white shrink-0 mr-0.5" />
                  <span>{activeIdx + 1} / {total}</span>
                </div>
              );
            })()}

            {/* Thumbnails Row */}
            {mobileMedia.length > 1 && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-transparent px-2 py-1.5 flex items-center gap-1.5 max-w-[90%] overflow-x-auto no-scrollbar z-20">
                {mobileMedia.slice(0, 5).map((m, idx) => {
                  const isActive = activeIdx === idx;
                  return (
                    <button
                      key={`thumb-${idx}`}
                      onClick={() => {
                        handleThumbnailClick(idx);
                        setLightboxIdx(idx);
                      }}
                      className={`w-[3.25rem] h-[3.25rem] rounded-[0.4rem] overflow-hidden border-2 transition-all flex-shrink-0 relative cursor-pointer ${
                        isActive ? "border-white scale-105 shadow-md" : "border-white/50 opacity-80 hover:opacity-100"
                      }`}
                    >
                      {m.type === "youtube" ? (
                        <>
                          <img
                            src={m.thumbnailUrl || FALLBACK_IMAGE}
                            alt="YouTube"
                            className="w-full h-full object-cover brightness-90"
                          />
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="w-4 h-4 rounded-full bg-red-600 flex items-center justify-center">
                              <svg className="w-2 h-2 fill-white ml-0.5" viewBox="0 0 24 24">
                                <path d="M8 5v14l11-7z" />
                              </svg>
                            </div>
                          </div>
                        </>
                      ) : m.type === "video" ? (
                        <>
                          <video src={m.url} className="w-full h-full object-cover brightness-75" />
                          <div className="absolute inset-0 flex items-center justify-center">
                            <Play size={12} className="fill-white text-white" />
                          </div>
                        </>
                      ) : (
                        <img
                          src={m.url}
                          alt={`Thumbnail ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="px-5 pt-4 flex flex-col gap-4">
          {/* Price & Details Header */}
          <div className="bg-white rounded-3xl border border-charcoal/5 p-5 shadow-sm flex flex-col gap-3">
            {/* 1. Badge & Meta (Views & Reviews) Row matching Image 1 */}
            <div className="flex items-center justify-between select-none">
              <span className="px-2.5 py-1 rounded-md border border-[#59AD63]/30 bg-[#59AD63]/5 text-[#59AD63] text-[10px] xs:text-[10.5px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Building2 size={13} className="text-[#59AD63]" />
                {property.propertyType}
              </span>
              
              <div className="flex items-center gap-2">
                {/* Views: just number and icon */}
                {isOwner ? (
                  <button 
                    onClick={() => setShowViewersModal(true)}
                    className="flex items-center gap-1 text-[11px] font-bold text-[#6366f1] bg-[#ede9fe] hover:bg-[#e0e7ff] px-2 py-0.5 rounded-md select-none cursor-pointer transition-colors"
                    title="View visitors"
                  >
                    <Eye size={13} className="text-[#6366f1]" />
                    <span>{property.views || 0}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1 text-[11px] font-bold text-[#6366f1] bg-[#ede9fe] px-2 py-0.5 rounded-md select-none">
                    <Eye size={13} className="text-[#6366f1]" />
                    <span>{property.views || 0}</span>
                  </div>
                )}

                {/* Star Rating & Reviews */}
                <button 
                  onClick={() => navigate(`/property/${property.id}/reviews`)}
                  className="flex items-center gap-1 text-[11px] font-bold text-slate hover:text-charcoal transition-colors cursor-pointer"
                >
                  <Star size={14} className="fill-[#F59E0B] text-[#F59E0B]" />
                  <span className="text-charcoal font-black">{property.avgRating ? property.avgRating.toFixed(1) : "4.0"}</span>
                  <span className="text-slate/80 font-medium">({property.ratingCount || 0} reviews)</span>
                </button>
              </div>
            </div>

            {/* 2. Title & Location */}
            <div className="text-left mt-0.5">
              <h1 className="font-display font-black text-[18px] xs:text-[21px] text-[#307f30] leading-tight">
                {property.title}
              </h1>
              <p className="flex items-center gap-1.5 text-[11px] xs:text-[11.5px] text-slate mt-1 font-semibold">
                <MapPin size={13.5} className="text-[#25D366] shrink-0" /> 
                <span>{[property.address, property.district, property.state].filter(Boolean).join(", ")}</span>
              </p>

              {/* Quick Property Meta Info (Property ID, User, Posted on) in a single line */}
              <div className="flex items-center divide-x divide-gray-200/80 py-2.5 mt-2.5 border-t border-b border-gray-100 select-none">
                <div className="pr-4 xs:pr-5 shrink-0 text-left">
                  <div className="text-[10px] xs:text-[11px] uppercase text-gray-900 font-bold tracking-wider">Property ID</div>
                  <div className="text-[11.5px] xs:text-[12.5px] font-bold text-[#307f30] mt-0.5">{formattedPropertyId}</div>
                </div>
                <div className="px-4 xs:px-5 shrink-0 text-left">
                  <div className="text-[10px] xs:text-[11px] uppercase text-gray-900 font-bold tracking-wider">User</div>
                  <div className="text-[11.5px] xs:text-[12.5px] font-bold text-[#307f30] mt-0.5">{formattedUserRole}</div>
                </div>
                <div className="pl-4 xs:pl-5 shrink-0 text-left">
                  <div className="text-[10px] xs:text-[11px] uppercase text-gray-900 font-bold tracking-wider">Posted on</div>
                  <div className="text-[11.5px] xs:text-[12.5px] font-bold text-[#307f30] mt-0.5">{formattedPostedDate}</div>
                </div>
              </div>
            </div>

            {/* 3. Price & Negotiable tag only */}
            <div className="flex items-center gap-2 mt-1 pt-1">
              <span className="text-[18px] xs:text-[20px] font-black text-ink leading-none whitespace-nowrap font-display">
                {formatPrice(property.price)}
              </span>
              {property.isPriceNegotiable && (
                <span className="text-[9px] xs:text-[9.5px] font-black text-[#59AD63] bg-[#59AD63]/10 border border-[#59AD63]/30 px-2 py-0.5 rounded-md uppercase tracking-wider shrink-0">
                  Negotiable
                </span>
              )}
            </div>

            {/* 4. Overview 3-Column Grid matching Image 2 */}
            {(() => {
              const isLand = property.propertyType === "Plot / Land" || property.propertyType === "Land";
              const landAreaInfo = getLandAreaDetails(property.areaSqft, property.price, property.areaUnit || (property as any).area_unit);

              const overviewItems: { icon: any; label: string; value: string }[] = isLand ? [
                { icon: Building2, label: "ID", value: `#${property.id}` },
                { icon: Building, label: "TYPE", value: property.propertyType || "Land" },
                ...(property.landType ? [{ icon: Layers, label: "LAND TYPE", value: property.landType }] : []),
                { icon: Scan, label: "LAND AREA", value: property.landArea || landAreaInfo.primary || "—" },
                { icon: Tag, label: "TOTAL PRICE", value: formatPrice(property.price) },
                { icon: ShieldCheck, label: "PURPOSE", value: property.purpose || "For Sale" },
                { icon: Compass, label: "FACING", value: property.facing || "Road Facing" },
              ] : [
                { icon: Building2, label: "ID", value: `#${property.id}` },
                { icon: Building, label: "TYPE", value: property.propertyType || "Property" },
                ...(property.landType ? [{ icon: Layers, label: "LAND TYPE", value: property.landType }] : []),
                { 
                  icon: Scan, 
                  label: "SUPER BUILT-UP", 
                  value: property.buildingArea 
                    ? property.buildingArea 
                    : property.areaSqft 
                    ? `${Number(property.areaSqft).toLocaleString("en-IN")} ${property.areaUnit || "sq.ft."}` 
                    : "—" 
                },
                { 
                  icon: Scan, 
                  label: "LAND AREA", 
                  value: property.landArea || (landAreaInfo.primary ? landAreaInfo.primary : "—") 
                },
                { 
                  icon: Bath, 
                  label: "BATHROOMS", 
                  value: property.bathrooms ? `${property.bathrooms} Rooms` : "—" 
                },
                { 
                  icon: BedDouble, 
                  label: "BEDROOMS", 
                  value: property.bedrooms ? `${property.bedrooms} Rooms` : "—" 
                },
                { icon: Compass, label: "FACING", value: property.facing || "Road Facing" },
                { 
                  icon: Calendar, 
                  label: "PROPERTY AGE", 
                  value: property.propertyAge || "—" 
                },
                { 
                  icon: ShieldCheck, 
                  label: "FURNISHING", 
                  value: property.furnishing || "—" 
                },
              ];

              const totalSlots = Math.ceil(overviewItems.length / 3) * 3;
              const numRows = Math.ceil(overviewItems.length / 3);

              return (
                <div className="grid grid-cols-3 border-t border-gray-100 mt-2 select-none">
                  {Array.from({ length: totalSlots }).map((_, idx) => {
                    const item = overviewItems[idx];
                    const colIdx = idx % 3;
                    const rowIdx = Math.floor(idx / 3);
                    const isNotLastCol = colIdx < 2;
                    const isNotLastRow = rowIdx < numRows - 1;

                    const borderClasses = [
                      isNotLastCol ? "border-r border-gray-100" : "",
                      isNotLastRow ? "border-b border-gray-100" : "",
                    ].filter(Boolean).join(" ");

                    if (!item) {
                      return <div key={`empty-${idx}`} className={`p-3 min-h-[58px] ${borderClasses}`} />;
                    }

                    const IconComponent = item.icon;

                    return (
                      <div key={`${item.label}-${idx}`} className={`flex flex-col justify-start text-left p-2.5 xs:p-3 ${borderClasses}`}>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <IconComponent size={14} className="text-[#2563eb] shrink-0 stroke-[2.2]" />
                          <span className="text-[9px] xs:text-[10px] font-bold text-[#59AD63] uppercase tracking-wider truncate">
                            {item.label}
                          </span>
                        </div>
                        <span 
                          className="text-[12px] xs:text-[13px] font-medium text-gray-900 leading-snug mt-1 truncate"
                          style={{ fontWeight: 500 }}
                        >
                          {item.value}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

        {property.isMasked ? (
          <div className="flex flex-col gap-4 mt-2 font-display pb-6">
            {/* Premium App Download Banner */}
            <div className="bg-gradient-to-br from-ink via-charcoal to-forest text-white border border-white/10 rounded-[28px] p-5 text-left shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-gold/10 rounded-full blur-3xl pointer-events-none" />
              
              <div className="relative z-10 flex flex-col md:flex-row gap-5 items-center justify-between">
                {/* Left Side: Content & Actions */}
                <div className="flex-1 flex flex-col gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-gold/25 text-gold flex items-center justify-center shrink-0 shadow-inner">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="animate-bounce">
                        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="font-extrabold text-sm text-cream tracking-wide">Unlock Details in Mobile App</h3>
                      <p className="text-[10px] text-white/70 mt-0.5 leading-relaxed font-semibold">
                        To safeguard owner privacy and prevent scraping, detailed features, map coordinates, and contact details are restricted to our mobile application.
                      </p>
                    </div>
                  </div>

                  {/* What they unlock in app */}
                  <div className="flex flex-col gap-2 bg-black/25 border border-white/5 p-3 rounded-2xl text-[10px] font-semibold text-white/90 leading-relaxed">
                    <div className="flex items-center gap-2">
                      <span className="text-gold">✔</span>
                      <span>Direct Call & WhatsApp to Verified Owners/Agents</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-gold">✔</span>
                      <span>Exact Local Map & Neighborhood Navigation</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-gold">✔</span>
                      <span>Push Notifications on matching listings</span>
                    </div>
                  </div>

                  {/* Primary Download CTAs */}
                  <div className="flex flex-col gap-2 font-bold mt-1">
                    <button
                      onClick={() => window.open(window.location.origin + "/login", "_blank")}
                      className="w-full bg-gradient-to-r from-gold to-amber-500 hover:from-amber-500 hover:to-gold text-ink py-3 rounded-xl text-xs font-black text-center shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Download size={14} className="stroke-[3]" />
                      <span>Download Mobile App</span>
                    </button>
                  </div>
                </div>

                {/* Right Side: QR Code in the green box */}
                <div className="shrink-0 flex flex-col items-center gap-2 bg-black/20 border border-white/5 p-3 rounded-2xl text-center w-24 sm:w-28">
                  <div className="w-16 h-16 bg-white p-1 rounded-xl flex items-center justify-center shadow-inner">
                    <svg viewBox="0 0 100 100" className="w-full h-full text-ink">
                      <rect x="0" y="0" width="100" height="100" fill="white" />
                      <rect x="5" y="5" width="25" height="25" fill="currentColor" />
                      <rect x="10" y="10" width="15" height="15" fill="white" />
                      <rect x="13" y="13" width="9" height="9" fill="currentColor" />

                      <rect x="70" y="5" width="25" height="25" fill="currentColor" />
                      <rect x="75" y="10" width="15" height="15" fill="white" />
                      <rect x="78" y="13" width="9" height="9" fill="currentColor" />

                      <rect x="5" y="70" width="25" height="25" fill="currentColor" />
                      <rect x="10" y="75" width="15" height="15" fill="white" />
                      <rect x="13" y="78" width="9" height="9" fill="currentColor" />

                      <rect x="35" y="5" width="5" height="15" fill="currentColor" />
                      <rect x="45" y="10" width="10" height="5" fill="currentColor" />
                      <rect x="60" y="5" width="5" height="5" fill="currentColor" />
                      
                      <rect x="35" y="25" width="10" height="5" fill="currentColor" />
                      <rect x="50" y="20" width="5" height="15" fill="currentColor" />
                      <rect x="60" y="25" width="5" height="5" fill="currentColor" />

                      <rect x="5" y="35" width="15" height="5" fill="currentColor" />
                      <rect x="10" y="45" width="5" height="10" fill="currentColor" />
                      <rect x="25" y="35" width="10" height="5" fill="currentColor" />

                      <rect x="35" y="35" width="5" height="5" fill="currentColor" />
                      <rect x="45" y="40" width="25" height="5" fill="currentColor" />
                      <rect x="75" y="35" width="15" height="5" fill="currentColor" />
                      
                      <rect x="35" y="50" width="10" height="10" fill="currentColor" />
                      <rect x="50" y="45" width="5" height="15" fill="currentColor" />
                      <rect x="65" y="50" width="15" height="5" fill="currentColor" />

                      <rect x="5" y="60" width="5" height="5" fill="currentColor" />
                      <rect x="15" y="60" width="10" height="5" fill="currentColor" />
                      <rect x="25" y="50" width="5" height="15" fill="currentColor" />

                      <rect x="35" y="70" width="15" height="5" fill="currentColor" />
                      <rect x="55" y="75" width="5" height="10" fill="currentColor" />
                      <rect x="70" y="70" width="10" height="5" fill="currentColor" />

                      <rect x="35" y="80" width="5" height="15" fill="currentColor" />
                      <rect x="45" y="85" width="15" height="5" fill="currentColor" />
                      <rect x="70" y="80" width="5" height="15" fill="currentColor" />
                      <rect x="80" y="85" width="15" height="5" fill="currentColor" />
                    </svg>
                  </div>
                  <span className="text-[8px] font-bold text-cream tracking-wide leading-none">Scan to Install</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
            <>
            {/* 3. OWNER / AGENT CARD SECTION matching Image */}
            <div className="flex items-center justify-between p-4 sm:p-5 bg-[#FAF8F3] rounded-3xl border border-gray-200/80 gap-3 shadow-xs">
              <div 
                onClick={() => {
                  if (property.ownerId) {
                    navigate(`/agency/${property.ownerId}`);
                  }
                }}
                className="flex items-center gap-3.5 min-w-0 cursor-pointer group flex-1"
              >
                {/* Avatar with checked verified badge overlay */}
                <div className="relative shrink-0 select-none">
                  {property.ownerAvatarUrl || (property.listingRole === "Agency" && property.agencyLogoUrl) ? (
                    <img 
                      src={mediaUrl(property.ownerAvatarUrl || property.agencyLogoUrl!)} 
                      alt="Profile Avatar" 
                      className="w-14 h-14 agent-avatar-circle rounded-full object-cover border border-charcoal/8 shrink-0 group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-14 h-14 agent-avatar-circle rounded-full bg-slate-50 border border-charcoal/8 flex items-center justify-center text-slate-700 font-extrabold text-base agent-avatar-text font-display shrink-0 group-hover:scale-105 transition-transform">
                      {property.ownerName ? property.ownerName.charAt(0).toUpperCase() : (property.listingRole ? property.listingRole.charAt(0) : "O")}
                    </div>
                  )}
                  {/* Verified green check badge */}
                  <div className="absolute -bottom-0.5 -right-0.5 bg-[#25D366] text-white rounded-full p-0.5 border border-white shadow-sm flex items-center justify-center w-[17px] h-[17px] agent-verified-badge">
                    <Check size={10} className="stroke-[4.5] agent-verified-check" />
                  </div>
                </div>

                <div className="flex flex-col min-w-0 text-left">
                  <span className="font-display font-extrabold text-[15px] sm:text-base text-gray-900 truncate leading-tight group-hover:text-emerald-700 transition-colors">
                    {property.listingRole === "Agency"
                      ? (property.agencyName || property.ownerName || "Agency")
                      : property.listingRole === "Broker"
                      ? (property.brokerName || property.ownerName || "Broker")
                      : (property.ownerName || "Owner")}
                  </span>
                  <span className="text-[11px] font-bold text-[#25D366] mt-0.5">
                    Verified Agent
                  </span>
                  <button 
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (property.ownerId) {
                        navigate(`/agency/${property.ownerId}`);
                      }
                    }}
                    className="text-[9.5px] text-gray-400 font-bold text-left hover:underline select-none mt-1 uppercase tracking-wider flex items-center gap-0.5 hover:text-emerald-700 cursor-pointer font-display"
                  >
                    VIEW AGENT PROFILE <span className="font-sans text-[8.5px]">{`>`}</span>
                  </button>
                </div>
              </div>

              {/* Action Buttons: WhatsApp (Up) & Call (Down) */}
              <div className="flex flex-col items-center justify-center gap-1 shrink-0 select-none">
                <button
                  type="button"
                  onClick={(e) => handleContactClick(e, "WhatsApp")}
                  title={`Chat with ${formattedUserRole}`}
                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center transition-transform active:scale-95 hover:scale-105 cursor-pointer p-0 border-0 bg-transparent shrink-0"
                >
                  <img 
                    src="/images/whatsapp.svg" 
                    alt={`Chat with ${formattedUserRole}`} 
                    className="w-full h-full object-contain drop-shadow-xs" 
                  />
                </button>
                <button
                  type="button"
                  onClick={(e) => handleContactClick(e, "Call")}
                  title={`Call ${formattedUserRole}`}
                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1B5E4F] hover:bg-[#14483d] text-white flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer shrink-0"
                >
                  <Phone size={18} className="stroke-[2.2] text-white" />
                </button>
              </div>
            </div>

            {/* Description / Overview Section */}
            {property.description && (
              <div className="text-left flex flex-col gap-1.5 px-1.5 mt-0.5">
                <p className="text-[12px] text-slate font-medium leading-relaxed">
                  {property.description.length <= 150 || isDescExpanded ? (
                    <span className="whitespace-pre-line">{property.description}</span>
                  ) : (
                    <span>
                      {property.description.slice(0, 150)}...
                    </span>
                  )}
                </p>
                {property.description.length > 150 && (
                  <button 
                    onClick={() => setIsDescExpanded(!isDescExpanded)}
                    className="text-forest font-black flex items-center gap-0.5 hover:underline cursor-pointer select-none text-[9.5px] uppercase tracking-wider text-left w-fit mt-0.5"
                  >
                    <span>{isDescExpanded ? "Read Less" : "Read More"}</span>
                    <span className="text-[8px]">{isDescExpanded ? "▲" : "▼"}</span>
                  </button>
                )}
              </div>
            )}

            {/* CTA action buttons matching requested design (media_1795983866670_d5fe9d87.png) */}
            <div className="flex flex-col gap-2 mt-1.5 w-full select-none">
              <div className="flex gap-2 w-full">
                <button
                  type="button"
                  onClick={() => {
                    if (hasAccess && (property.whatsappNumber || property.ownerPhone)) {
                      window.open(`https://wa.me/${(property.whatsappNumber || property.ownerPhone || "").replace(/\D/g, "")}?text=${waMessage}`, "_blank");
                    } else {
                      setShowContactModal(true);
                    }
                  }}
                  className="w-[60%] py-3.5 px-3 bg-forest hover:bg-forest/90 text-white font-display font-extrabold text-xs flex items-center justify-center rounded-none shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                >
                  <span>Enquire Now</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!token) {
                      navigate("/login");
                      return;
                    }
                    setShowPaywall(true);
                  }}
                  className="w-[40%] py-3.5 px-3 bg-forest hover:bg-forest/90 font-display font-bold text-xs flex items-center justify-center rounded-none shadow-sm transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
                >
                  <span className="text-[#FFD700]">User Token</span>
                  <span className="text-white ml-1">
                    ({user?.enquiryCreditsLeft !== undefined && user?.enquiryCreditsLeft !== null ? user.enquiryCreditsLeft : "--"})
                  </span>
                </button>
              </div>

              {/* Property Leads Button below Enquire Now */}
              <button
                type="button"
                onClick={() => setShowAdminLeadsModal(true)}
                className="w-full py-3.5 px-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-display font-extrabold text-xs flex items-center justify-center gap-2 rounded-none shadow-sm transition-all active:scale-[0.98] cursor-pointer"
              >
                <Link2 size={16} className="shrink-0" />
                <span>Property Leads</span>
              </button>
            </div>

            {/* Property Location Map Section */}
            <PropertyLocationMap
              latitude={property.latitude}
              longitude={property.longitude}
              title={property.title}
              address={property.address}
              district={property.district}
            />

            {/* Features / Value Badges Grid */}
            <div className="grid grid-cols-4 border border-charcoal/8 bg-slate-50/50 rounded-2xl py-3.5 mt-1 shadow-sm select-none text-[8.5px] text-charcoal font-medium">
              {/* Verified */}
              <div className="flex flex-col items-center justify-center text-center gap-1 border-r border-charcoal/5 px-1">
                <Shield size={16} className="text-forest" />
                <span className="font-medium leading-tight text-ink mt-0.5">Verified</span>
                <span className="text-[7.5px] text-slate/75 font-medium leading-none">100% Verified</span>
              </div>
              {/* Direct Connect */}
              <div className="flex flex-col items-center justify-center text-center gap-1 border-r border-charcoal/5 px-1">
                <Users size={16} className="text-forest" />
                <span className="font-medium leading-tight text-ink mt-0.5">Direct Deal</span>
                <span className="text-[7.5px] text-slate/75 font-medium leading-none">No Middleman</span>
              </div>
              {/* Support */}
              <div className="flex flex-col items-center justify-center text-center gap-1 border-r border-charcoal/5 px-1">
                <Compass size={16} className="text-forest" />
                <span className="font-medium leading-tight text-ink mt-0.5">24x7 Help</span>
                <span className="text-[7.5px] text-slate/75 font-medium leading-none">Anytime</span>
              </div>
              {/* Safe & Secure */}
              <div className="flex flex-col items-center justify-center text-center gap-1 px-1">
                <CheckCircle2 size={16} className="text-forest" />
                <span className="font-medium leading-tight text-ink mt-0.5">Safe Deal</span>
                <span className="text-[7.5px] text-slate/75 font-medium leading-none">100% Secure</span>
              </div>
            </div>

            {/* Report button */}
            <button 
              onClick={() => navigate(`/property/${property.id}/report`)}
              className="w-full flex items-center justify-center gap-1 text-[11px] text-slate hover:text-coral transition-colors py-1"
            >
              <Flag size={11} /> Report this listing
            </button>
          </>
        )}
  </div>

      {/* Contact Profile Details Popup Modal */}
      {showContactModal && (
        <div 
          className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-6 animate-fade-in"
          onClick={() => setShowContactModal(false)}
        >
          <div 
            className="bg-white rounded-3xl p-6 w-full max-w-[340px] shadow-2xl relative flex flex-col items-center text-center gap-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button 
              onClick={() => setShowContactModal(false)}
              className="absolute top-4 right-4 p-1 hover:bg-slate-100 rounded-full text-slate transition-all"
              aria-label="Close"
            >
              <X size={18} />
            </button>

            {/* Entity Icon / Image Profile Header */}
            <div 
              onClick={() => {
                if (property.ownerId) {
                  setShowContactModal(false);
                  navigate(`/agency/${property.ownerId}`);
                }
              }}
              className="flex flex-col items-center gap-2.5 mt-2 cursor-pointer group select-none"
            >
              {property.ownerAvatarUrl || property.agencyLogoUrl ? (
                <img 
                  src={mediaUrl(property.ownerAvatarUrl || property.agencyLogoUrl!)} 
                  alt="Profile Avatar" 
                  className="w-16 h-16 rounded-full object-cover border-2 border-charcoal/10 shadow-sm group-hover:scale-105 transition-transform"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center border-2 border-charcoal/10 shadow-sm text-slate group-hover:scale-105 transition-transform font-bold text-xl text-emerald-800">
                  {property.ownerName ? property.ownerName.charAt(0).toUpperCase() : (property.listingRole ? property.listingRole.charAt(0) : "O")}
                </div>
              )}
              <span className="text-[10px] uppercase font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                {property.listingRole || "Owner"} Profile
              </span>
              <h3 className="font-display font-extrabold text-lg text-ink leading-snug group-hover:text-emerald-700 transition-colors">
                {property.ownerName || property.agencyName || property.brokerName || "Seller"}
              </h3>
              <p className="text-[10px] font-bold text-emerald-700 hover:underline">
                View profile & all properties →
              </p>
            </div>

            {/* Contact Buttons with Icon & Label */}
            <div className="w-full flex flex-col gap-3.5 mt-1 border-t border-slate-100 pt-4 bg-[#FAF8F3] rounded-2xl p-4 sm:p-5 border border-gray-200/80 shadow-xs">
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
                    <span>{(user?.enquiryCreditsLeft ?? 0) > 0 ? `${user?.enquiryCreditsLeft} Tokens Available` : "0 Tokens Available"}</span>
                  </span>
                )}
              </div>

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

                  {/* Call Button */}
                  <div className="relative w-full">
                    <button
                      type="button"
                      onClick={(e) => handleContactClick(e, "Call")}
                      className="w-full py-3 px-4 bg-[#1B5E4F] hover:bg-[#14483d] text-white font-medium text-xs sm:text-sm rounded-none shadow-xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Phone size={15} />
                      <span className="truncate">Call: {property.contactNumber || property.ownerPhone}</span>
                    </button>

                    {/* Copy Number Button with Tooltip */}
                    <button
                      type="button"
                      onClick={() => {
                        const num = property.contactNumber || property.ownerPhone || "";
                        if (num && !num.includes("XXXXX")) {
                          navigator.clipboard.writeText(num);
                          setCopiedPhone(true);
                          setTimeout(() => setCopiedPhone(false), 2000);
                        }
                      }}
                      title={copiedPhone ? "Copied!" : "Copy phone number"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 bg-black/20 hover:bg-black/30 text-white rounded-none flex items-center justify-center transition-all cursor-pointer"
                    >
                      {copiedPhone ? <Check size={14} className="text-emerald-300 stroke-[2.5]" /> : <Copy size={14} />}
                    </button>
                  </div>

                  {/* WhatsApp Button */}
                  <button
                    type="button"
                    onClick={(e) => handleContactClick(e, "WhatsApp")}
                    title={`Chat with ${formattedUserRole}`}
                    className="w-full py-3 px-4 bg-[#25D366] hover:bg-[#20bd5a] text-white font-medium text-xs sm:text-sm rounded-none shadow-xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                  >
                    <img
                      src="/images/whatsapp.svg"
                      alt={`Chat with ${formattedUserRole}`}
                      className="w-[18px] h-[18px] object-contain shrink-0"
                    />
                    <span>WhatsApp: {property.whatsappNumber || property.contactNumber || property.ownerPhone}</span>
                  </button>

                  <p className="text-[11px] text-gray-500 font-medium text-center">
                    Direct contact unlocked. You have permanent access to this seller.
                  </p>
                </div>
              ) : (user?.enquiryCreditsLeft ?? 0) > 0 ? (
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
                    onClick={(e) => handleContactClick(e, "Call")}
                    className="w-full py-3 px-4 bg-[#1B5E4F] hover:bg-[#14483d] text-white font-medium text-xs sm:text-sm rounded-none shadow-xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Phone size={15} />
                    <span>Call (1 Token)</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => handleContactClick(e, "WhatsApp")}
                    className="w-full py-3 px-4 bg-[#25D366] hover:bg-[#20bd5a] text-white font-medium text-xs sm:text-sm rounded-none shadow-xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                  >
                    <img src="/images/whatsapp.svg" alt="WhatsApp" className="w-[18px] h-[18px] object-contain shrink-0" />
                    <span>WhatsApp (1 Token)</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => handleContactClick(e, "Call")}
                    className="w-full py-3 px-4 bg-white hover:bg-gray-50 border border-gray-200 text-gray-800 font-bold text-xs sm:text-sm rounded-none shadow-2xs transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Zap size={14} className="text-amber-500" />
                    <span>Reveal Numbers Without Calling (1 Token)</span>
                  </button>

                  <p className="text-[11px] text-gray-500 font-medium text-center">
                    Uses 1 of your {user?.enquiryCreditsLeft} tokens. Once unlocked, access is permanent.
                  </p>
                </div>
              ) : (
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
          </div>
        </div>
      )}

      {showViewersModal && property && (
        <PropertyViewersModal 
          propertyId={property.id}
          propertyTitle={property.title}
          onClose={() => setShowViewersModal(false)}
        />
      )}

      {/* Property Leads Admin Popup Modal with Red Close Button */}
      {showAdminLeadsModal && property && (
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
                href={`https://wa.me/${adminContactNumber.replace(/\D/g, "").startsWith("91") ? adminContactNumber.replace(/\D/g, "") : `91${adminContactNumber.replace(/\D/g, "")}`}?text=${encodeURIComponent(`Hi Admin, I would like to get Leads details for Property #${property.id} (${property.title}).`)}`}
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
      {showPaywall && (
        <SubscriptionPaywallModal 
          initialPlanType="enquiry_pack"
          onClose={() => setShowPaywall(false)}
          onSuccess={() => {
            setShowPaywall(false);
            api.getProfile().then((freshUser: any) => {
              login(localStorage.getItem("kr_token") || "", freshUser);
            });
            // Refresh property detail to unlock contact options
            if (id) {
              api.fetchProperty(id)
                .then((data) => setProperty(data))
                .catch((err) => console.error(err));
            }
          }}
        />
      )}
      {property && !property.isMasked && <BottomNav />}

      {/* Interactive Media Lightbox Modal */}
      {lightboxIdx !== null && property && (
        <div 
          className="fixed inset-0 bg-black/95 z-[100] flex flex-col justify-between items-center py-6 animate-fade-in select-none"
          onClick={() => setLightboxIdx(null)}
        >
          {/* Top Actions: Title & Close */}
          <div className="w-full max-w-[420px] sm:max-w-2xl px-6 flex justify-between items-center select-none text-white/90">
            <span className="font-display font-extrabold text-xs tracking-wider uppercase bg-white/10 px-3 py-1 rounded-full">
              {lightboxIdx + 1} / {mobileMedia.length}
            </span>
            <button 
              onClick={() => setLightboxIdx(null)}
              className="p-2 hover:bg-white/10 rounded-full transition-all cursor-pointer text-white"
              aria-label="Close Lightbox"
            >
              <X size={20} />
            </button>
          </div>

          {/* Main Media Swiper Box with Left & Right Arrow buttons */}
          <div className="relative w-full max-w-[420px] sm:max-w-2xl flex-1 flex items-center justify-center p-2 my-2">
            {/* Left Navigation Arrow */}
            {mobileMedia.length > 1 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const total = mobileMedia.length;
                  setLightboxIdx((prev) => (prev !== null ? (prev > 0 ? prev - 1 : total - 1) : 0));
                }}
                className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center border border-white/20 backdrop-blur-sm transition-all active:scale-95 cursor-pointer shadow-xl"
                aria-label="Previous image"
              >
                <ChevronLeft size={24} className="stroke-[2.5]" />
              </button>
            )}

            {/* Media Image, Video or YouTube */}
            <div 
              className="w-full h-full flex items-center justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              {(() => {
                const current = mobileMedia[lightboxIdx] || mobileMedia[0];
                if (current.type === "youtube") {
                  return (
                    <div className="w-full max-w-xl aspect-video rounded-2xl overflow-hidden shadow-2xl bg-black border border-white/10">
                      <iframe
                        src={current.embedUrl || `https://www.youtube.com/embed/${current.videoId}?autoplay=1`}
                        title="YouTube Video"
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
                      className="max-h-[70vh] max-w-full rounded-2xl shadow-2xl" 
                    />
                  );
                } else {
                  return (
                    <img 
                      src={current.url} 
                      alt={`Gallery Preview ${lightboxIdx + 1}`} 
                      className="max-h-[70vh] max-w-full object-contain rounded-2xl shadow-2xl" 
                    />
                  );
                }
              })()}
            </div>

            {/* Right Navigation Arrow */}
            {mobileMedia.length > 1 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const total = mobileMedia.length;
                  setLightboxIdx((prev) => (prev !== null ? (prev < total - 1 ? prev + 1 : 0) : 0));
                }}
                className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center border border-white/20 backdrop-blur-sm transition-all active:scale-95 cursor-pointer shadow-xl"
                aria-label="Next image"
              >
                <ChevronRight size={24} className="stroke-[2.5]" />
              </button>
            )}
          </div>

          {/* Bottom Thumbnails Navigation Strip */}
          <div className="w-full max-w-[420px] sm:max-w-2xl px-4 overflow-x-auto no-scrollbar flex gap-2 justify-center py-2 select-none">
            {mobileMedia.map((m, idx) => (
              <button
                key={`lightbox-nav-${idx}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx(idx);
                }}
                className={`w-11 h-11 rounded-lg overflow-hidden shrink-0 border-2 relative transition-all ${
                  lightboxIdx === idx ? "border-[#52b775] scale-105" : "border-transparent opacity-50 hover:opacity-100"
                }`}
              >
                {m.type === "youtube" ? (
                  <>
                    <img src={m.thumbnailUrl || FALLBACK_IMAGE} alt="thumb" className="w-full h-full object-cover brightness-90" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-4 h-4 rounded-full bg-red-600 flex items-center justify-center">
                        <svg className="w-2 h-2 fill-white ml-0.5" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </div>
                    </div>
                  </>
                ) : m.type === "video" ? (
                  <>
                    <video src={m.url} className="w-full h-full object-cover brightness-75" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Play size={10} className="fill-white text-white" />
                    </div>
                  </>
                ) : (
                  <img src={m.url} alt="thumb" className="w-full h-full object-cover" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
      {/* Calendar Date Picker Modal */}
      {showCalendarModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end justify-center sm:items-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-[400px] rounded-t-[32px] sm:rounded-[32px] p-6 text-left flex flex-col gap-4 shadow-2xl animate-slide-up select-none">
            
            {/* Header */}
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-black text-[16px] text-ink">Schedule Your Visit</h3>
                <p className="text-[10px] text-slate font-medium">Select a date to schedule a walkthrough tour.</p>
              </div>
              <button 
                onClick={() => setShowCalendarModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate hover:text-ink cursor-pointer transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Custom Calendar Widget */}
            <div className="border border-charcoal/5 rounded-2xl p-4 bg-slate-50/50">
              {/* Month Navigation */}
              <div className="flex items-center justify-between mb-4 px-1">
                <span className="font-display font-extrabold text-sm text-ink">
                  {calendarNavigationDate.toLocaleString("default", { month: "long", year: "numeric" })}
                </span>
                <div className="flex gap-1.5">
                  <button 
                    onClick={() => setCalendarNavigationDate(new Date(calendarNavigationDate.getFullYear(), calendarNavigationDate.getMonth() - 1, 1))}
                    className="w-7 h-7 rounded-lg border border-charcoal/10 flex items-center justify-center text-ink hover:bg-slate-100 cursor-pointer"
                  >
                    {"<"}
                  </button>
                  <button 
                    onClick={() => setCalendarNavigationDate(new Date(calendarNavigationDate.getFullYear(), calendarNavigationDate.getMonth() + 1, 1))}
                    className="w-7 h-7 rounded-lg border border-charcoal/10 flex items-center justify-center text-ink hover:bg-slate-100 cursor-pointer"
                  >
                    {">"}
                  </button>
                </div>
              </div>

              {/* Weekday Labels */}
              <div className="grid grid-cols-7 gap-1 text-center mb-1">
                {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
                  <span key={day} className="text-[9px] font-bold text-slate/60 uppercase">{day}</span>
                ))}
              </div>

              {/* Days Grid */}
              <div className="grid grid-cols-7 gap-1 text-center">
                {(() => {
                  const yr = calendarNavigationDate.getFullYear();
                  const mth = calendarNavigationDate.getMonth();
                  const firstDayIndex = new Date(yr, mth, 1).getDay();
                  const totalDays = new Date(yr, mth + 1, 0).getDate();
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);

                  const slots = [];
                  for (let i = 0; i < firstDayIndex; i++) {
                    slots.push(<div key={`empty-${i}`} className="aspect-square" />);
                  }

                  for (let d = 1; d <= totalDays; d++) {
                    const dayObj = new Date(yr, mth, d);
                    const isPast = dayObj < today;
                    const isSelected = selectedTourDate === dayObj.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
                    
                    slots.push(
                      <button
                        key={`day-${d}`}
                        disabled={isPast}
                        onClick={() => {
                          const formatted = dayObj.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
                          setSelectedTourDate(formatted);
                        }}
                        className={`aspect-square text-xs font-bold font-display rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                          isPast 
                            ? "text-slate/30 cursor-not-allowed" 
                            : isSelected 
                              ? "bg-forest text-white shadow-md scale-105" 
                              : "text-ink hover:bg-forest/10"
                        }`}
                      >
                        {d}
                      </button>
                    );
                  }
                  return slots;
                })()}
              </div>
            </div>

            {/* Confirm Actions */}
            <div className="flex flex-col gap-2 mt-2">
              <button
                disabled={!selectedTourDate || saving}
                onClick={() => handleScheduleTour(selectedTourDate)}
                className="w-full py-3.5 bg-forest hover:bg-forest/90 text-white rounded-2xl text-xs font-bold font-display shadow-md hover:shadow-lg transition-all active:scale-[0.98] disabled:bg-slate/30 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer text-center"
              >
                <span>{saving ? "Scheduling..." : "Confirm Schedule Visit"}</span>
              </button>
              {selectedTourDate && (
                <p className="text-[10px] text-emerald-600 font-bold text-center">
                  Selected Date: {selectedTourDate}
                </p>
              )}
            </div>

          </div>
        </div>
      )}
      </div>
    </div>
  );
}
