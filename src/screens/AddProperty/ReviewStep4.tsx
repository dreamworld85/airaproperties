import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, ChevronLeft, Layers, PlusCircle } from "lucide-react";
import { useAddProperty } from "@/lib/AddPropertyContext";
import { useAuth } from "@/lib/AuthContext";
import { api, mediaUrl } from "@/lib/api";
import Header from "@/components/Header";
import StepProgress from "@/components/StepProgress";
import RoleBadge from "@/components/RoleBadge";
import Button from "@/components/Button";
import BottomNav from "@/components/BottomNav";
import SubscriptionPaywallModal from "@/components/SubscriptionPaywallModal";

function formatPrice(price: string): string {
  const n = Number(price);
  if (!n || isNaN(n)) return "—";
  const formatted = Math.round(n).toLocaleString("en-IN");
  if (n >= 10000000) return `₹${formatted} Cr`;
  if (n >= 100000) return `₹${formatted} L`;
  if (n >= 1000) return `₹${formatted} K`;
  return `₹${formatted}`;
}

export default function ReviewStep4() {
  const navigate = useNavigate();
  const { form, isEditing, editingId, reset, setLastSubmittedStatus } = useAddProperty();
  const { token, login, user, refreshUser } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPaywall, setShowPaywall] = useState(false);

  const isLand = Boolean(
    form.propertyType &&
    (form.propertyType === "Land" ||
     form.propertyType === "Plot / Land" ||
     form.propertyType.toLowerCase().includes("plot") ||
     form.propertyType.toLowerCase().includes("land"))
  );
  const showBedrooms = !isLand && form.propertyCategory !== "Commercial" && form.propertyType !== "Office Space";

  const rows: [string, string][] = [
    ["Property Type", form.propertyType || "—"],
    ["Purpose", form.purpose || "—"],
    ["Price", `₹ ${Math.round(Number(form.price)).toLocaleString("en-IN")}` + (form.isPriceNegotiable ? " (Negotiable)" : "")],
    ...(form.buildingArea || form.carpetArea || form.areaSqft ? [
      [isLand ? "Land Area" : "Building Area", `${form.buildingArea || form.carpetArea || form.areaSqft} ${form.areaUnit || (isLand ? "Cents" : "sq.ft.")}`]
    ] as [string, string][] : []),
    ...(!isLand && form.landArea ? ([["Land Area", form.landArea]] as [string, string][]) : []),
    ...(form.landType ? ([["Land Type", form.landType]] as [string, string][]) : []),
    ...(form.facing ? ([["Facing", form.facing]] as [string, string][]) : []),
    ["Location", [form.address || form.mapAddress, form.district, form.state || "Kerala"].filter(Boolean).join(", ")],
    ...(!isLand
      ? ([
          ...(showBedrooms ? [["Bedrooms", form.bedrooms ? `${form.bedrooms} Rooms` : "—"]] : []),
          ["Bathrooms", form.bathrooms ? `${form.bathrooms} Rooms` : "—"],
          ["Furnishing", form.furnishing || "Unfurnished"],
          ["Property Age", form.propertyAge || "—"],
        ] as [string, string][])
      : []),
    ["Listing Role", form.role ? `${form.role} Property` : "—"],
    ...(form.role === "Owner" ? ([["Owner Name", form.ownerName || "—"]] as [string, string][]) : []),
    ...(form.role === "Broker" ? ([
      ["Broker Name", form.brokerName || "—"],
      ["Personal Property", form.isBrokerPersonalProperty ? "Yes" : "No"]
    ] as [string, string][]) : []),
    ...(form.role === "Agency" ? ([["Agency Name", form.agencyName || "—"]] as [string, string][]) : []),
    ["Contact Number", form.contactPhone || "—"],
    ["WhatsApp Number", form.whatsappNumber || "—"],
    ...(form.latitude && form.longitude ? ([["Map Coordinates", `${form.latitude.toFixed(6)}, ${form.longitude.toFixed(6)}`]] as [string, string][]) : []),
    ...(form.youtubeUrl ? ([["YouTube Video Link", form.youtubeUrl]] as [string, string][]) : []),
  ];

  async function handleSubmit() {
    setError(null);

    const missing: string[] = [];
    if (!form.propertyType) missing.push("Property Type");
    if (!form.purpose) missing.push("Purpose");
    if (!form.price || Number(form.price) <= 0) missing.push("Price");
    const areaVal = Number(form.areaSqft) || Number(form.carpetArea) || Number(form.buildingArea) || (form.landArea ? 1 : 0);
    if (areaVal <= 0) missing.push("Area (Building / Land)");
    const finalAddress = (form.mapAddress || form.address || "").trim();
    if (!finalAddress) missing.push("Address / Location");
    if (!form.district) missing.push("District");
    if (!form.contactPhone) missing.push("Contact Phone");

    if (missing.length > 0) {
      setError(`Missing required property fields: ${missing.join(", ")}`);
      return;
    }

    if (!isEditing && user && (user.listingSlotsLeft ?? 0) <= 0) {
      setShowPaywall(true);
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("propertyType", form.propertyType);
      fd.append("purpose", form.purpose);
      fd.append("price", form.price);
      const areaNumber = Number(form.buildingArea) || Number(form.carpetArea) || Number(form.areaSqft) || 0;
      const chosenUnit = form.areaUnit || (isLand ? "Cents" : "sq.ft.");
      let sqftVal = areaNumber;
      if (chosenUnit === "Cents") {
        sqftVal = Math.round(areaNumber * 435.6);
      } else if (chosenUnit === "Acres") {
        sqftVal = Math.round(areaNumber * 43560);
      } else if (chosenUnit === "sq.yrd.") {
        sqftVal = Math.round(areaNumber * 9);
      } else if (chosenUnit === "sq.m.") {
        sqftVal = Math.round(areaNumber * 10.7639);
      }
      if (sqftVal === 0 && form.landArea) {
        const parsedNum = parseFloat(form.landArea.replace(/[^0-9.]/g, ""));
        if (!isNaN(parsedNum) && parsedNum > 0) {
          if (form.landArea.toLowerCase().includes("acre")) {
            sqftVal = Math.round(parsedNum * 43560);
          } else if (form.landArea.toLowerCase().includes("cent")) {
            sqftVal = Math.round(parsedNum * 435.6);
          } else {
            sqftVal = Math.round(parsedNum);
          }
        }
      }
      fd.append("areaSqft", String(sqftVal || 0));
      fd.append("areaUnit", chosenUnit);
      if (form.buildingArea) fd.append("buildingArea", form.buildingArea);
      if (!isLand && form.landArea) {
        fd.append("landArea", form.landArea);
      } else {
        fd.append("landArea", "");
      }
      fd.append("address", finalAddress);
      fd.append("state", form.state || "Kerala");
      
      let districtVal = form.district;
      if (!districtVal) {
        const addr = (finalAddress).toLowerCase();
        const districts = [
          "Wayanad", "Kozhikode", "Kannur", "Kasaragod", "Malappuram", "Palakkad",
          "Thrissur", "Ernakulam", "Idukki", "Kottayam", "Alappuzha", "Pathanamthitta",
          "Kollam", "Thiruvananthapuram"
        ];
        const found = districts.find(d => addr.includes(d.toLowerCase()));
        districtVal = found || "Wayanad";
      }
      fd.append("district", districtVal);

      const cleanBeds = parseInt(String(form.bedrooms || "0").replace(/[^0-9]/g, ""), 10) || 0;
      const cleanBaths = parseInt(String(form.bathrooms || "0").replace(/[^0-9]/g, ""), 10) || 0;
      fd.append("bedrooms", String(cleanBeds));
      fd.append("bathrooms", String(cleanBaths));
      fd.append("furnishing", form.furnishing || "Unfurnished");
      fd.append("propertyAge", form.propertyAge || "");
      fd.append("facing", form.facing || "Road Facing");
      if (form.landType) fd.append("landType", form.landType);
      if (form.description) fd.append("description", form.description);
      if (form.role) fd.append("listingRole", form.role);
      if (form.youtubeUrl) fd.append("youtubeUrl", form.youtubeUrl);
      if (form.isPriceNegotiable !== undefined) {
        fd.append("isPriceNegotiable", String(form.isPriceNegotiable));
      }
      if (form.latitude !== undefined) {
        fd.append("latitude", String(form.latitude));
      }
      if (form.longitude !== undefined) {
        fd.append("longitude", String(form.longitude));
      }
      if (form.mapAddress) {
        fd.append("mapAddress", form.mapAddress);
      }
      
      // Role & contact details
      if (form.contactPhone) fd.append("contactNumber", form.contactPhone);
      if (form.whatsappNumber) fd.append("whatsappNumber", form.whatsappNumber);
      if (form.role === "Owner") {
        fd.append("ownerName", form.ownerName);
      } else if (form.role === "Broker") {
        fd.append("brokerName", form.brokerName);
        if (form.isBrokerPersonalProperty !== undefined) {
          fd.append("isBrokerPersonalProperty", String(form.isBrokerPersonalProperty));
        }
      } else if (form.role === "Agency") {
        fd.append("agencyName", form.agencyName);
        if (form.agencyLogo) {
          fd.append("agencyLogo", form.agencyLogo);
        }
      }

      form.images.forEach((img) => fd.append("media", img));
      if (form.video) fd.append("media", form.video);

      let responseStatus = null;
      let createdId: number | null = null;
      if (isEditing && editingId) {
        fd.append("status", "Active");
        if (form.deletedMediaUrls && form.deletedMediaUrls.length > 0) {
          fd.append("deletedMediaUrls", JSON.stringify(form.deletedMediaUrls));
        }
        if (form.existingImages && form.existingImages.length > 0) {
          fd.append("keptMediaUrls", JSON.stringify(form.existingImages));
        }
        await api.updateProperty(editingId, fd);
        await refreshUser();
        reset();
        navigate(`/property/${editingId}?updated=true`);
        return;
      } else {
        const res = await api.createProperty(fd);
        responseStatus = res;
        createdId = res.id;
        if (res && res.user && token) {
          login(token, res.user);
        }
      }
      await refreshUser();
      setLastSubmittedStatus({
        status: responseStatus ? responseStatus.status : "Draft",
        isOverLimit: responseStatus ? !!responseStatus.isOverLimit : false,
        id: createdId
      });
      navigate("/add-property/success");
    } catch (err: any) {
      if (err.requiresListingSlots || (err.message && err.message.toLowerCase().includes("slot"))) {
        setShowPaywall(true);
      } else {
        setError(err instanceof Error ? err.message : "Failed to submit property");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col pb-28 bg-white select-none">
      {/* Top Green Progress Bar Line */}
      <div className="w-full h-1 bg-slate-100 flex shrink-0">
        <div className="h-full bg-[#59AD63] w-full transition-all duration-300" />
      </div>

      {/* Header Row */}
      <div className="flex justify-between items-center px-6 pt-5 pb-2 shrink-0 min-[1000px]:hidden">
        <button 
          type="button"
          onClick={() => navigate("/add-property/map-picker")}
          className="text-charcoal p-1.5 -ml-1.5 hover:bg-charcoal/5 rounded-full transition-all duration-200 cursor-pointer active:scale-95"
          aria-label="Back"
        >
          <ChevronLeft size={22} className="text-[#091F40]" />
        </button>
        
        <div className="flex flex-col items-center">
          <span className="font-bold text-sm text-[#091F40]">Review details</span>
          <span className="text-[9px] font-bold text-slate/50 tracking-wider uppercase leading-none mt-0.5">
            Step 4 of 4
          </span>
        </div>

        <div className="w-8 h-8" />
      </div>

      <div className="px-6 flex flex-col gap-4 flex-1">
        {/* Desktop Back link */}
        <button
          type="button"
          onClick={() => navigate("/add-property/map-picker")}
          className="hidden min-[1000px]:inline-flex items-center gap-1 text-xs font-semibold text-[#1877F2] hover:underline -mb-1 self-start cursor-pointer"
        >
          <ChevronLeft size={16} />
          <span>Back to previous step</span>
        </button>

        <h2 className="font-display font-semibold text-[16px] text-[#091F40] leading-none mt-2">
          {isEditing ? "Review Your Changes" : "Review Your Property"}
        </h2>

        <div className="relative rounded-[8px] overflow-hidden bg-slate-100 border border-charcoal/8 h-36 flex items-center justify-center shadow-sm">
          {form.images.length > 0 ? (
            <>
              <img
                src={URL.createObjectURL(form.images[0])}
                alt="Property Hero Preview"
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-3 right-3 bg-black/60 px-2.5 py-1 rounded-full text-white text-[10px] font-bold flex items-center gap-1 select-none">
                <Camera size={12} />
                <span>1 of {form.images.length + (form.existingImages?.length || 0)}</span>
              </div>
            </>
          ) : form.existingImages && form.existingImages.length > 0 ? (
            <>
              <img
                src={mediaUrl(form.existingImages[0])}
                alt="Property Hero Preview"
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-3 right-3 bg-black/60 px-2.5 py-1 rounded-full text-white text-[10px] font-bold flex items-center gap-1 select-none">
                <Camera size={12} />
                <span>1 of {form.existingImages.length}</span>
              </div>
            </>
          ) : (
            <span className="text-xs text-slate font-semibold">No photos added</span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {form.role && <RoleBadge role={form.role} />}
          {form.role?.toLowerCase() === "agency" && (form.agencyLogo || user?.agencyLogoUrl) && (
            <div className="flex items-center gap-1.5 bg-white border border-charcoal/8 rounded-full px-2.5 py-1 shadow-sm">
              <img
                src={form.agencyLogo ? URL.createObjectURL(form.agencyLogo) : mediaUrl(user?.agencyLogoUrl || "")}
                alt="Logo Preview"
                className="w-4 h-4 object-cover rounded-full"
              />
              <span className="text-[9px] font-bold text-slate uppercase">
                {form.agencyLogo ? "Logo Uploaded" : "Profile Logo"}
              </span>
            </div>
          )}
        </div>

        <div className="bg-white rounded-[8px] border border-charcoal/5 shadow-sm divide-y divide-charcoal/6 overflow-hidden">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between px-4 py-2.5 text-xs">
              <span className="text-slate font-medium">{label}</span>
              <span className="font-bold text-charcoal text-right">{value}</span>
            </div>
          ))}
        </div>

        {form.description && (
          <div className="bg-white border border-charcoal/5 rounded-2xl shadow-sm p-3.5">
            <p className="text-[11px] font-bold text-charcoal uppercase tracking-wider mb-1">Description</p>
            <p className="text-xs text-slate leading-relaxed">{form.description}</p>
          </div>
        )}

        {!isEditing && (user?.listingSlotsLeft ?? 0) <= 0 && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5">
              <Layers size={18} className="text-amber-600 shrink-0" />
              <div>
                <p className="text-xs font-bold text-amber-900">0 Active Listing Slots Available</p>
                <p className="text-[11px] text-amber-700">Buy a listing slot pack to publish this listing.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPaywall(true)}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg shadow-sm shrink-0 flex items-center gap-1 cursor-pointer"
            >
              <PlusCircle size={13} /> Buy Slots
            </button>
          </div>
        )}

        {error && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-[8px] flex flex-col gap-1 text-left shadow-sm">
            <span className="text-xs font-bold text-rose-700">Action Required:</span>
            <p className="text-xs font-semibold text-rose-600 leading-relaxed">{error}</p>
          </div>
        )}
      </div>

      <div className="px-6 pb-6 pt-5 flex gap-3">
        <button
          disabled={submitting}
          onClick={() => navigate("/add-property/map-picker")}
          className="flex-1 py-4 rounded-[2px] font-display font-bold text-[14px] border border-slate-300 bg-white text-charcoal hover:bg-slate-50 transition-all active:scale-[0.99] cursor-pointer"
        >
          Back
        </button>
        <button
          disabled={submitting}
          onClick={handleSubmit}
          className={`flex-[2] py-4 rounded-[2px] font-display font-bold text-[14px] transition-all shadow-md active:scale-[0.99] bg-[#59AD63] text-white cursor-pointer ${
            submitting 
              ? "opacity-40 cursor-not-allowed shadow-none" 
              : "hover:bg-[#3F8F4B]"
          }`}
        >
          {submitting ? "Submitting…" : isEditing ? "Update Property" : "Submit Property"}
        </button>
      </div>

      {showPaywall && (
        <SubscriptionPaywallModal
          initialPlanType="listing_slots"
          targetRole={form.role?.toLowerCase() || user?.role?.toLowerCase() || "owner"}
          onClose={() => setShowPaywall(false)}
          onSuccess={() => {
            setShowPaywall(false);
            refreshUser();
          }}
        />
      )}

      <BottomNav />
    </div>
  );
}
