import { createContext, useContext, useState, ReactNode, useEffect } from "react";
import { ListingRole } from "./types";
import { useAuth } from "./AuthContext";
import { api } from "./api";

export interface NewPropertyForm {
  role: ListingRole | null;
  propertyType: string;
  propertyCategory: string;
  purpose: string;
  price: string;
  areaSqft: string;
  areaUnit: string;
  address: string;
  state: string;
  district: string;
  images: File[];
  existingImages: string[];
  deletedMediaUrls: string[];
  video: File | null;
  existingVideo: string | null;
  youtubeUrl: string;
  bedrooms: string;
  bathrooms: string;
  furnishing: string;
  facing: string;
  landType?: string;
  propertyAge: string;
  description: string;
  contactPhone: string;
  whatsappNumber: string;
  sameAsContact: boolean;
  ownerName: string;
  brokerName: string;
  agencyName: string;
  agencyLogo: File | null;
  agencyAddress?: string;
  agencyDistrict?: string;
  useAdminContact?: boolean;
  isPriceNegotiable?: boolean;
  isBrokerPersonalProperty?: boolean;
  roadAccess?: string;
  waterSource?: string;
  electricity?: string;
  balconies?: string;
  carpetArea?: string;
  builtUpArea?: string;
  superBuiltUpArea?: string;
  buildingArea?: string;
  landArea?: string;
  totalFloors?: string;
  propertyFloor?: string;
  isDuplex?: boolean;
  availabilityStatus?: string;
  isAllInclusive?: boolean;
  isTaxExcluded?: boolean;
  latitude?: number;
  longitude?: number;
  mapAddress?: string;
  maintenancePrice?: string;
}

const initialForm: NewPropertyForm = {
  role: null,
  propertyType: "",
  propertyCategory: "Residential",
  purpose: "For Sale",
  price: "",
  areaSqft: "",
  areaUnit: "Cents",
  address: "",
  state: "Kerala",
  district: "",
  images: [],
  existingImages: [],
  deletedMediaUrls: [],
  video: null,
  existingVideo: null,
  youtubeUrl: "",
  bedrooms: "",
  bathrooms: "",
  furnishing: "",
  facing: "",
  landType: "",
  propertyAge: "",
  description: "",
  contactPhone: "",
  whatsappNumber: "",
  sameAsContact: false,
  ownerName: "",
  brokerName: "",
  agencyName: "",
  agencyLogo: null,
  agencyAddress: "",
  agencyDistrict: "",
  useAdminContact: false,
  isBrokerPersonalProperty: false,
  isPriceNegotiable: false,
  roadAccess: "Available",
  waterSource: "Well",
  electricity: "Available",
  balconies: "",
  carpetArea: "",
  builtUpArea: "",
  superBuiltUpArea: "",
  buildingArea: "",
  landArea: "",
  totalFloors: "",
  propertyFloor: "",
  isDuplex: false,
  availabilityStatus: "",
  isAllInclusive: false,
  isTaxExcluded: false,
  latitude: undefined,
  longitude: undefined,
  mapAddress: "",
};

interface AddPropertyContextValue {
  form: NewPropertyForm;
  update: (patch: Partial<NewPropertyForm> | ((prev: NewPropertyForm) => Partial<NewPropertyForm>)) => void;
  reset: () => void;
  isEditing: boolean;
  editingId: number | null;
  startEditing: (property: any) => void;
  lastSubmittedStatus: { status: string; isOverLimit: boolean; id?: number | null } | null;
  setLastSubmittedStatus: (status: { status: string; isOverLimit: boolean; id?: number | null } | null) => void;
}

const AddPropertyContext = createContext<AddPropertyContextValue | null>(null);

export function AddPropertyProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [form, setForm] = useState<NewPropertyForm>(initialForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [lastSubmittedStatus, setLastSubmittedStatus] = useState<{ status: string; isOverLimit: boolean; id?: number | null } | null>(null);
  const [prevUserId, setPrevUserId] = useState<number | null>(user?.id || null);

  useEffect(() => {
    const currentUserId = user?.id || null;
    if (currentUserId !== prevUserId) {
      reset();
      setPrevUserId(currentUserId);
    }
  }, [user, prevUserId]);

  function update(patch: Partial<NewPropertyForm> | ((prev: NewPropertyForm) => Partial<NewPropertyForm>)) {
    setForm((prev) => {
      const resolvedPatch = typeof patch === "function" ? patch(prev) : patch;
      return { ...prev, ...resolvedPatch };
    });
  }

  function reset() {
    setForm(initialForm);
    setEditingId(null);
    setLastSubmittedStatus(null);
    if (typeof window !== "undefined") {
      try {
        sessionStorage.removeItem("aira_editing_property_id");
      } catch {}
    }
  }

  function startEditing(property: any) {
    setEditingId(property.id);
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem("aira_editing_property_id", String(property.id));
      } catch {}
    }

    const existingImgs = Array.isArray(property.images)
      ? property.images
      : (Array.isArray(property.media)
          ? property.media.filter((m: any) => m.media_type === "image" || !m.media_type).map((m: any) => m.url || m)
          : []);
    const existingVid = (Array.isArray(property.videos) && property.videos.length > 0)
      ? property.videos[0]
      : (Array.isArray(property.media)
          ? (property.media.find((m: any) => m.media_type === "video")?.url || null)
          : (property.videoUrl || null));

    setForm({
      role: property.listingRole || null,
      propertyType: property.propertyType || "",
      propertyCategory: property.propertyCategory || "Residential",
      purpose: property.purpose || "For Sale",
      price: String(property.price || ""),
      areaSqft: String(property.areaSqft || ""),
      areaUnit: property.areaUnit || (property.propertyType === "Land" || property.propertyType === "Plot / Land" ? "Cents" : "sq.ft."),
      carpetArea: (() => {
        const sqft = Number(property.areaSqft) || 0;
        const unit = property.areaUnit || (property.propertyType === "Land" || property.propertyType === "Plot / Land" ? "Cents" : "sq.ft.");
        if (unit === "Cents") return String(Number((sqft / 435.6).toFixed(2)));
        if (unit === "Acres") return String(Number((sqft / 43560).toFixed(2)));
        if (unit === "sq.yrd.") return String(Number((sqft / 9).toFixed(2)));
        if (unit === "sq.m.") return String(Number((sqft / 10.7639).toFixed(2)));
        return String(sqft);
      })(),
      buildingArea: property.buildingArea || property.building_area || "",
      landArea: property.landArea || property.land_area || "",
      address: property.address || "",
      state: property.state || "Kerala",
      district: property.district || "",
      images: [], // New images to upload
      existingImages: existingImgs,
      deletedMediaUrls: [],
      video: null,
      existingVideo: existingVid,
      youtubeUrl: property.youtubeUrl || "",
      bedrooms: String(property.bedrooms || "0").replace(/[^0-9]/g, "") || "0",
      bathrooms: String(property.bathrooms || "0").replace(/[^0-9]/g, "") || "0",
      furnishing: (() => {
        const f = String(property.furnishing || "").toLowerCase().trim();
        if (f === "full" || f === "fully furnished" || f === "furnished") return "Fully Furnished";
        if (f === "semi" || f === "semi-furnished") return "Semi-Furnished";
        if (f === "none" || f === "unfurnished") return "Unfurnished";
        return property.furnishing || "Unfurnished";
      })(),
      facing: property.facing || "",
      landType: property.landType || (property as any).land_type || "",
      propertyAge: property.propertyAge || "",
      description: property.description || "",
      contactPhone: property.contactNumber || "",
      whatsappNumber: property.whatsappNumber || "",
      sameAsContact: property.whatsappNumber === property.contactNumber,
      ownerName: property.ownerName || "",
      brokerName: property.brokerName || "",
      agencyName: property.agencyName || "",
      agencyLogo: null,
      useAdminContact: !!property.useAdminContact,
      isBrokerPersonalProperty: !!property.isBrokerPersonalProperty,
      roadAccess: property.roadAccess || "Available",
      waterSource: property.waterSource || "Well",
      electricity: property.electricity || "Available",
    });

    if (existingImgs.length === 0 && property.id) {
      api.fetchProperty(property.id).then((full) => {
        if (full) {
          const fetchedImgs = Array.isArray(full.images) ? full.images : [];
          const fetchedVid = (Array.isArray(full.videos) && full.videos.length > 0) ? full.videos[0] : null;
          update({
            existingImages: fetchedImgs,
            ...(fetchedVid ? { existingVideo: fetchedVid } : {})
          });
        }
      }).catch(console.error);
    }
  }

  return (
    <AddPropertyContext.Provider 
      value={{ 
        form, 
        update, 
        reset, 
        isEditing: editingId !== null, 
        editingId, 
        startEditing,
        lastSubmittedStatus,
        setLastSubmittedStatus
      }}
    >
      {children}
    </AddPropertyContext.Provider>
  );
}

export function useAddProperty() {
  const ctx = useContext(AddPropertyContext);
  if (!ctx) {
    throw new Error("useAddProperty must be used within AddPropertyProvider");
  }
  return ctx;
}
