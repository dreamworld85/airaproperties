import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { 
  Sliders, 
  Mail, 
  MessageSquare, 
  CreditCard, 
  ShieldCheck, 
  Users, 
  FileText, 
  AlertOctagon, 
  ChevronRight,
  ChevronLeft,
  Upload,
  MapPin,
  Image,
  Monitor,
  Smartphone,
  RotateCcw,
  Eye,
  CheckCircle2,
  EyeOff,
  Lock,
  ExternalLink,
  Key,
  Code,
  Sparkles,
  Building2,
  GripVertical,
  ArrowUp,
  ArrowDown
} from "lucide-react";
import { adminApi } from "@/lib/adminApi";
import { api, mediaUrl, getApiUrl } from "@/lib/api";
import { INDIAN_STATES } from "@/lib/indiaLocationData";

export default function Settings() {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<"menu" | "site" | "logos" | "payment" | "trials" | "profile" | "database" | "landing" | "interstitial" | "locations" | "property-types" | "pages" | "custom-code">("menu");

  useEffect(() => {
    const queryParams = new URLSearchParams(location.search);
    const tabParam = queryParams.get("tab");
    if (tabParam === "profile") {
      setActiveTab("profile");
    } else if (tabParam === "site") {
      setActiveTab("site");
    } else if (tabParam === "logos") {
      setActiveTab("logos");
    } else if (tabParam === "trials") {
      setActiveTab("trials");
    } else if (tabParam === "locations") {
      setActiveTab("locations");
    } else if (tabParam === "property-types") {
      setActiveTab("property-types");
    } else if (tabParam === "pages") {
      setActiveTab("pages");
    } else if (tabParam === "payment") {
      setActiveTab("payment");
    } else if (tabParam === "custom-code") {
      setActiveTab("custom-code");
    } else {
      setActiveTab("menu");
    }
  }, [location.search]);
  const [selectedSetting, setSelectedSetting] = useState<"home_hero_banner_url" | "welcome_banner_url" | "login_banner_url" | "loading_banner_url">("loading_banner_url");
  const [currentHomeHeroBanner, setCurrentHomeHeroBanner] = useState<string>(() => {
    return localStorage.getItem("sparrow_home_hero_banner") || "/images/home-hero.png";
  });
  const [homeHeroBannerFile, setHomeHeroBannerFile] = useState<File | null>(null);
  const [homeHeroBannerPreview, setHomeHeroBannerPreview] = useState<string | null>(null);
  const [homeHeroBannerInputKey, setHomeHeroBannerInputKey] = useState(0);
  const [savingHomeHeroBanner, setSavingHomeHeroBanner] = useState(false);
  const [togglingHomeHeroBanner, setTogglingHomeHeroBanner] = useState(false);
  const [homeHeroBannerMessage, setHomeHeroBannerMessage] = useState<string | null>(null);
  const [currentBanner, setCurrentBanner] = useState<string>(() => {
    return localStorage.getItem("sparrow_welcome_banner") || "/kerala_house_banner.jpg";
  });
  // Mobile Welcome Banner (Find homes, villas, lands & escapes)
  const [welcomeBannerTitle, setWelcomeBannerTitle] = useState<string>(() => {
    return localStorage.getItem("sparrow_welcome_banner_title") || "Find homes, villas, lands & escapes";
  });
  const [welcomeBannerSubtitle, setWelcomeBannerSubtitle] = useState<string>(() => {
    return localStorage.getItem("sparrow_welcome_banner_subtitle") || "Discover unique properties that match your lifestyle.";
  });
  const [enableWelcomeBanner, setEnableWelcomeBanner] = useState<boolean>(() => {
    const val = localStorage.getItem("sparrow_enable_welcome_banner");
    return val !== "false";
  });
  const [togglingWelcomeBanner, setTogglingWelcomeBanner] = useState(false);
  const [welcomeBannerFile, setWelcomeBannerFile] = useState<File | null>(null);
  const [welcomeBannerPreview, setWelcomeBannerPreview] = useState<string | null>(null);
  const [savingWelcomeBanner, setSavingWelcomeBanner] = useState(false);
  const [welcomeBannerMessage, setWelcomeBannerMessage] = useState<string | null>(null);

  const isVideoBanner = (url?: string | null) => {
    if (!url) return false;
    const cleanUrl = url.split("?")[0];
    const ext = cleanUrl.split(".").pop()?.toLowerCase();
    return ["mp4", "webm", "ogg", "mov", "m4v"].includes(ext || "");
  };
  const [currentLoginBanner, setCurrentLoginBanner] = useState<string>(() => {
    const val = localStorage.getItem("sparrow_login_banner");
    if (!val || val === "/app_background.jpg") return "/kerala_house_login.jpg";
    return val;
  });
  const [currentLoadingBanner, setCurrentLoadingBanner] = useState<string>(() => {
    const val = localStorage.getItem("sparrow_loading_banner");
    if (!val || val === "/app_background.jpg") return "";
    return val;
  });
  const [saving, setSaving] = useState(false);

  // Loading screen: background color (around the centered column) and its own logo
  const [loadingBgColor, setLoadingBgColor] = useState<string>(() => {
    const val = localStorage.getItem("sparrow_loading_bg_color");
    return val && /^#[0-9a-fA-F]{6}$/.test(val) ? val : "#0D2436";
  });
  const [savedLoadingBgColor, setSavedLoadingBgColor] = useState<string>(loadingBgColor);
  const [currentLoadingLogo, setCurrentLoadingLogo] = useState<string>(() => {
    return localStorage.getItem("sparrow_loading_logo") || "";
  });
  const [loadingLogoFile, setLoadingLogoFile] = useState<File | null>(null);
  const [loadingLogoPreview, setLoadingLogoPreview] = useState<string | null>(null);
  const [savingLoadingColor, setSavingLoadingColor] = useState(false);
  const [savingLoadingLogo, setSavingLoadingLogo] = useState(false);

  // Brand Logo States
  const [currentDesktopLogo, setCurrentDesktopLogo] = useState(
    () => localStorage.getItem("sparrow_desktop_logo") || "/brand_logo-web.png"
  );
  const [currentMobileLogo, setCurrentMobileLogo] = useState(
    () => localStorage.getItem("sparrow_mobile_logo") || "/brand_logo.png"
  );
  const [desktopLogoFile, setDesktopLogoFile] = useState<File | null>(null);
  const [desktopLogoPreview, setDesktopLogoPreview] = useState<string | null>(null);
  const [mobileLogoFile, setMobileLogoFile] = useState<File | null>(null);
  const [mobileLogoPreview, setMobileLogoPreview] = useState<string | null>(null);
  const [savingDesktopLogo, setSavingDesktopLogo] = useState(false);
  const [savingMobileLogo, setSavingMobileLogo] = useState(false);
  const [logoPreviewBg, setLogoPreviewBg] = useState<"checker" | "light" | "dark">("checker");
  const [activeSimulationTab, setActiveSimulationTab] = useState<"desktop" | "mobile">("desktop");

  // Property Loading Icon States
  const [currentPropertyLoadingIcon, setCurrentPropertyLoadingIcon] = useState<string>(
    () => localStorage.getItem("sparrow_property_loading_icon") || "/images/property_img.svg"
  );
  const [propertyLoadingIconFile, setPropertyLoadingIconFile] = useState<File | null>(null);
  const [propertyLoadingIconPreview, setPropertyLoadingIconPreview] = useState<string | null>(null);
  const [savingPropertyLoadingIcon, setSavingPropertyLoadingIcon] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [plans, setPlans] = useState<{ role: string; price: number; description?: string; discount?: number; duration_months?: number }[]>([]);
  const [defaultTrialDaysBroker, setDefaultTrialDaysBroker] = useState(5);
  const [defaultTrialDaysAgency, setDefaultTrialDaysAgency] = useState(3);
  const [defaultTrialDaysOwner, setDefaultTrialDaysOwner] = useState(5);
  const [defaultTrialDaysUser, setDefaultTrialDaysUser] = useState(30);
  const [defaultFreeInquiriesLimit, setDefaultFreeInquiriesLimit] = useState(20);
  const [defaultFreeInquiriesOwner, setDefaultFreeInquiriesOwner] = useState(15);
  const [defaultFreeListingsOwner, setDefaultFreeListingsOwner] = useState(1);
  const [defaultFreeInquiriesBroker, setDefaultFreeInquiriesBroker] = useState(35);
  const [defaultFreeListingsBroker, setDefaultFreeListingsBroker] = useState(10);
  const [defaultFreeInquiriesAgency, setDefaultFreeInquiriesAgency] = useState(100);
  const [defaultFreeListingsAgency, setDefaultFreeListingsAgency] = useState(15);
  const [adminEmail, setAdminEmail] = useState("admin@keralarealty.com");
  const [adminPhone, setAdminPhone] = useState("+91 94460 12345");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhoneState, setContactPhoneState] = useState("");
  const [contactAddress, setContactAddress] = useState("");
  const [featuredPrice, setFeaturedPrice] = useState(299);
  const [featuredText, setFeaturedText] = useState("");
  const [enableScheduleVisit, setEnableScheduleVisit] = useState(true);
  const [enableHomeHeroBanner, setEnableHomeHeroBanner] = useState<boolean>(() => {
    const val = localStorage.getItem("sparrow_enable_home_hero_banner");
    return val !== "false";
  });
  const [enablePopularLocations, setEnablePopularLocations] = useState<boolean>(() => {
    const val = localStorage.getItem("sparrow_enable_popular_locations");
    return val !== "false";
  });
  const [togglingPopularLocations, setTogglingPopularLocations] = useState(false);
  const [locationsList, setLocationsList] = useState<{ id: number; name: string; state?: string; image_url: string }[]>([]);
  const [newLocationName, setNewLocationName] = useState("");
  const [newLocationState, setNewLocationState] = useState("Kerala");
  const [newLocationFile, setNewLocationFile] = useState<File | null>(null);
  const [newLocationPreview, setNewLocationPreview] = useState<string | null>(null);
  const [loadingLocations, setLoadingLocations] = useState(false);
  const [propertyTypesList, setPropertyTypesList] = useState<{ id: number; name: string; category: string; icon_url?: string; show_pc_header?: number | boolean; show_mobile_header?: number | boolean; for_sale: number | boolean; for_rent: number | boolean; created_at?: string }[]>([]);
  const [newTypeName, setNewTypeName] = useState("");
  const [newTypeIconFile, setNewTypeIconFile] = useState<File | null>(null);
  const [newTypeIconPreview, setNewTypeIconPreview] = useState<string | null>(null);
  const [newTypeShowPc, setNewTypeShowPc] = useState(false);
  const [newTypeShowMobile, setNewTypeShowMobile] = useState(false);
  const [newTypeCategory, setNewTypeCategory] = useState<"Residential" | "Commercial" | "Both">("Residential");
  const [newTypeForSale, setNewTypeForSale] = useState(true);
  const [newTypeForRent, setNewTypeForRent] = useState(true);
  const [loadingPropertyTypes, setLoadingPropertyTypes] = useState(false);
  const [savingPropertyType, setSavingPropertyType] = useState(false);

  // Edit property type state
  const [editingType, setEditingType] = useState<any | null>(null);
  const [editTypeName, setEditTypeName] = useState("");
  const [editTypeIconFile, setEditTypeIconFile] = useState<File | null>(null);
  const [editTypeIconPreview, setEditTypeIconPreview] = useState<string | null>(null);
  const [editTypeShowPc, setEditTypeShowPc] = useState(false);
  const [editTypeShowMobile, setEditTypeShowMobile] = useState(false);
  const [editTypeCategory, setEditTypeCategory] = useState<"Residential" | "Commercial" | "Both">("Residential");
  const [editTypeForSale, setEditTypeForSale] = useState(true);
  const [editTypeForRent, setEditTypeForRent] = useState(true);

  // Drag and drop & ordering state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [reordering, setReordering] = useState(false);
  const [orderSavedMsg, setOrderSavedMsg] = useState(false);

  const [landingHeroTitle, setLandingHeroTitle] = useState("");
  const [interstitialSettings, setInterstitialSettings] = useState<any>(null);
  const [interstitialFile, setInterstitialFile] = useState<File | null>(null);
  const [interstitialPreview, setInterstitialPreview] = useState<string | null>(null);
  const [illustrationFile, setIllustrationFile] = useState<File | null>(null);
  const [illustrationPreview, setIllustrationPreview] = useState<string | null>(null);
  const [interstitialBgFile, setInterstitialBgFile] = useState<File | null>(null);
  const [interstitialBgPreview, setInterstitialBgPreview] = useState<string | null>(null);
  const [landingHeroDescription, setLandingHeroDescription] = useState("");
  const [landingHeroImage, setLandingHeroImage] = useState("");
  const [landingAppTitle, setLandingAppTitle] = useState("");
  const [landingAppDescription, setLandingAppDescription] = useState("");
  const [landingAppDownloadUrl, setLandingAppDownloadUrl] = useState("");
  const [landingAppQrImage, setLandingAppQrImage] = useState("");
  const [landingFeatures, setLandingFeatures] = useState<{ id: number; title: string; description: string; icon: string }[]>([]);
  const [editingFeature, setEditingFeature] = useState<{ id?: number; title: string; description: string; icon: string } | null>(null);
  const [loadingLanding, setLoadingLanding] = useState(false);
  const [heroFile, setHeroFile] = useState<File | null>(null);
  const [heroPreview, setHeroPreview] = useState<string | null>(null);
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [qrPreview, setQrPreview] = useState<string | null>(null);

  const [selectedPageId, setSelectedPageId] = useState<"privacy" | "terms" | "data_deletion" | "refund" | "contact">("privacy");
  const [pageTitle, setPageTitle] = useState("");
  const [pageContent, setPageContent] = useState("");
  const [pageContactEmail, setPageContactEmail] = useState("");
  const [pageContactPhone, setPageContactPhone] = useState("");
  const [pageContactAddress, setPageContactAddress] = useState("");
  const [loadingPageSetting, setLoadingPageSetting] = useState(false);

  // Custom Code & SEO Meta States
  const [customMetaDescription, setCustomMetaDescription] = useState("");
  const [customMetaKeywords, setCustomMetaKeywords] = useState("");
  const [customGoogleVerification, setCustomGoogleVerification] = useState("");
  const [customHeaderCode, setCustomHeaderCode] = useState("");
  const [customCss, setCustomCss] = useState("");
  const [customFooterCode, setCustomFooterCode] = useState("");
  const [loadingCustomCode, setLoadingCustomCode] = useState(false);
  const [savingCustomCode, setSavingCustomCode] = useState(false);
  const [customCodeNotice, setCustomCodeNotice] = useState<string | null>(null);
  const [customCodeFilter, setCustomCodeFilter] = useState<"all" | "seo" | "head" | "css" | "footer">("all");

  // Payment Gateway Configuration States
  const [razorpayKeyId, setRazorpayKeyId] = useState("");
  const [razorpayKeySecret, setRazorpayKeySecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [loadingPaymentConfig, setLoadingPaymentConfig] = useState(false);
  const [savingPaymentConfig, setSavingPaymentConfig] = useState(false);
  const [paymentSaveMessage, setPaymentSaveMessage] = useState<string | null>(null);

  const loadPaymentConfig = async () => {
    setLoadingPaymentConfig(true);
    setPaymentSaveMessage(null);
    try {
      const idRes = await adminApi.getSetting("razorpay_key_id").catch(() => ({ value: "" }));
      const secRes = await adminApi.getSetting("razorpay_key_secret").catch(() => ({ value: "" }));
      setRazorpayKeyId(idRes?.value || "");
      setRazorpayKeySecret(secRes?.value || "");
    } catch (err) {
      console.error("Failed to load payment credentials:", err);
    } finally {
      setLoadingPaymentConfig(false);
    }
  };

  useEffect(() => {
    if (activeTab === "payment") {
      loadPaymentConfig();
    }
  }, [activeTab]);

  const handleSavePaymentConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPaymentConfig(true);
    setPaymentSaveMessage(null);
    try {
      await adminApi.updateSetting("razorpay_key_id", razorpayKeyId.trim());
      await adminApi.updateSetting("razorpay_key_secret", razorpayKeySecret.trim());
      setPaymentSaveMessage("Razorpay credentials saved successfully!");
      setTimeout(() => setPaymentSaveMessage(null), 4000);
    } catch (err: any) {
      alert(err.message || "Failed to save Razorpay credentials.");
    } finally {
      setSavingPaymentConfig(false);
    }
  };

  // Facebook Auto-Post Configuration State
  const [fbPageId, setFbPageId] = useState("1385544157967865");
  const [fbAccessToken, setFbAccessToken] = useState("");
  const [savingFbConfig, setSavingFbConfig] = useState(false);
  const [fbSaveMessage, setFbSaveMessage] = useState<string | null>(null);

  const loadFacebookConfig = async () => {
    try {
      const pageIdRes = await adminApi.getSetting("facebook_page_id").catch(() => ({ value: "" }));
      const tokenRes = await adminApi.getSetting("facebook_page_access_token").catch(() => ({ value: "" }));
      if (pageIdRes?.value) setFbPageId(pageIdRes.value);
      if (tokenRes?.value) setFbAccessToken(tokenRes.value);
    } catch (err) {
      console.error("Failed to load Facebook config:", err);
    }
  };

  useEffect(() => {
    if (activeTab === "site") {
      loadFacebookConfig();
    }
  }, [activeTab]);

  const handleSaveFacebookConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFbConfig(true);
    setFbSaveMessage(null);
    try {
      await adminApi.updateSetting("facebook_page_id", fbPageId.trim());
      await adminApi.updateSetting("facebook_page_access_token", fbAccessToken.trim());
      setFbSaveMessage("Facebook Page integration settings saved successfully!");
      setTimeout(() => setFbSaveMessage(null), 4000);
    } catch (err: any) {
      alert(err.message || "Failed to save Facebook settings.");
    } finally {
      setSavingFbConfig(false);
    }
  };

  const loadPageSetting = async (pageId: string) => {
    setLoadingPageSetting(true);
    try {
      const apiUrl = getApiUrl();
      if (pageId === "contact") {
        const emailRes = await fetch(`${apiUrl}/api/settings/contact_email`).then(r => r.json()).catch(() => ({}));
        const phoneRes = await fetch(`${apiUrl}/api/settings/contact_phone`).then(r => r.json()).catch(() => ({}));
        const addressRes = await fetch(`${apiUrl}/api/settings/contact_address`).then(r => r.json()).catch(() => ({}));
        
        setPageContactEmail(emailRes.value || "support@airaproperties.in");
        setPageContactPhone(phoneRes.value || "+91 484 2901234 (10 AM - 6 PM)");
        setPageContactAddress(addressRes.value || "Aira Properties Private Limited,\nInfopark Phase II, Kakkanad,\nKochi, Kerala - 682030");
      } else {
        const titleKey = `page_${pageId}_title`;
        const contentKey = `page_${pageId}_content`;

        const titleRes = await fetch(`${apiUrl}/api/settings/${titleKey}`).then(r => r.json()).catch(() => ({}));
        const contentRes = await fetch(`${apiUrl}/api/settings/${contentKey}`).then(r => r.json()).catch(() => ({}));

        const defaultTitles: Record<string, string> = {
          privacy: "Privacy Policy",
          terms: "Terms & Conditions",
          data_deletion: "User Data Deletion",
          refund: "Cancellation & Refund"
        };

        setPageTitle(titleRes.value || defaultTitles[pageId] || "");
        setPageContent(contentRes.value || "");
      }
    } catch (err) {
      console.error("Error loading page settings:", err);
    } finally {
      setLoadingPageSetting(false);
    }
  };

  useEffect(() => {
    if (activeTab === "pages") {
      loadPageSetting(selectedPageId);
    }
  }, [activeTab, selectedPageId]);

  const loadCustomCodeSettings = async () => {
    setLoadingCustomCode(true);
    try {
      const data = await adminApi.getSettings();
      setCustomMetaDescription(data.custom_meta_description || "");
      setCustomMetaKeywords(data.custom_meta_keywords || "");
      setCustomGoogleVerification(data.custom_google_verification || "");
      setCustomHeaderCode(data.custom_header_code || "");
      setCustomCss(data.custom_css || "");
      setCustomFooterCode(data.custom_footer_code || "");
    } catch (err) {
      console.error("Error loading custom code settings:", err);
    } finally {
      setLoadingCustomCode(false);
    }
  };

  useEffect(() => {
    if (activeTab === "custom-code") {
      loadCustomCodeSettings();
    }
  }, [activeTab]);

  const handleSaveCustomCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCustomCode(true);
    setCustomCodeNotice(null);
    try {
      await adminApi.updateSetting("custom_meta_description", customMetaDescription);
      await adminApi.updateSetting("custom_meta_keywords", customMetaKeywords);
      await adminApi.updateSetting("custom_google_verification", customGoogleVerification);
      await adminApi.updateSetting("custom_header_code", customHeaderCode);
      await adminApi.updateSetting("custom_css", customCss);
      await adminApi.updateSetting("custom_footer_code", customFooterCode);

      window.dispatchEvent(new Event("aira-custom-code-updated"));
      setCustomCodeNotice("Custom Code & SEO Meta Tags saved and deployed live successfully!");
      setTimeout(() => setCustomCodeNotice(null), 5000);
    } catch (err: any) {
      alert(err.message || "Failed to save custom code settings.");
    } finally {
      setSavingCustomCode(false);
    }
  };

  const handleInsertGaTemplate = () => {
    const template = '<!-- Google tag (gtag.js) -->\n<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"></script>\n<script>\n  window.dataLayer = window.dataLayer || [];\n  function gtag(){dataLayer.push(arguments);}\n  gtag(\'js\', new Date());\n\n  gtag(\'config\', \'G-XXXXXXXXXX\');\n</script>';
    if (customHeaderCode.trim() && !window.confirm("Append Google Analytics template to your existing header code?")) {
      return;
    }
    setCustomHeaderCode((prev) => (prev ? prev + "\n\n" + template : template));
  };

  const handleInsertMetaPixelTemplate = () => {
    const template = '<!-- Meta Pixel Code -->\n<script>\n!function(f,b,e,v,n,t,s)\n{if(f.fbq)return;n=f.fbq=function(){n.callMethod?\nn.callMethod.apply(n,arguments):n.queue.push(arguments)};\nif(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version=\'2.0\';\nn.queue=[];t=b.createElement(e);t.async=!0;\nt.src=v;s=b.getElementsByTagName(e)[0];\ns.parentNode.insertBefore(t,s)}(window, document,\'script\',\n\'https://connect.facebook.net/en_US/fbevents.js\');\nfbq(\'init\', \'YOUR_PIXEL_ID\');\nfbq(\'track\', \'PageView\');\n</script>';
    if (customHeaderCode.trim() && !window.confirm("Append Meta Pixel template to your existing header code?")) {
      return;
    }
    setCustomHeaderCode((prev) => (prev ? prev + "\n\n" + template : template));
  };

  const handleInsertCssTemplate = () => {
    const template = '/* Custom Aira Styling Overrides */\n:root {\n  --aira-brand-accent: #059669;\n}\n\n/* Example custom element styling */\n.custom-highlight {\n  border-radius: 12px;\n  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);\n}';
    setCustomCss((prev) => (prev ? prev + "\n\n" + template : template));
  };

  const handleInsertChatTemplate = () => {
    const template = '<!-- Live Chat or WhatsApp floating widget script -->\n<script>\n  console.log("Aira Properties custom body script initialized.");\n</script>';
    setCustomFooterCode((prev) => (prev ? prev + "\n\n" + template : template));
  };

  const handleSavePageSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (selectedPageId === "contact") {
        await adminApi.updateSetting("contact_email", pageContactEmail);
        await adminApi.updateSetting("contact_phone", pageContactPhone);
        await adminApi.updateSetting("contact_address", pageContactAddress);
      } else {
        const titleKey = `page_${selectedPageId}_title`;
        const contentKey = `page_${selectedPageId}_content`;
        await adminApi.updateSetting(titleKey, pageTitle);
        await adminApi.updateSetting(contentKey, pageContent);
      }
      alert("Page settings saved successfully!");
      loadPageSetting(selectedPageId);
    } catch (err: any) {
      alert(err.message || "Failed to save page settings.");
    } finally {
      setSaving(false);
    }
  };

  const loadLandingContent = async () => {
    setLoadingLanding(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/landing/content`);
      if (res.ok) {
        const data = await res.json();
        setLandingHeroTitle(data.settings.landing_hero_title || "");
        setLandingHeroDescription(data.settings.landing_hero_description || "");
        setLandingHeroImage(data.settings.landing_hero_image || "");
        setLandingAppTitle(data.settings.landing_app_title || "");
        setLandingAppDescription(data.settings.landing_app_description || "");
        setLandingAppDownloadUrl(data.settings.landing_app_download_url || "");
        setLandingAppQrImage(data.settings.landing_app_qr_image || "");
        setLandingFeatures(data.features || []);
      }
    } catch (err) {
      console.error("Error loading landing settings:", err);
    } finally {
      setLoadingLanding(false);
    }
  };

  useEffect(() => {
    if (activeTab === "landing") {
      loadLandingContent();
    }
  }, [activeTab]);

  const loadInterstitialSettings = async () => {
    try {
      const res = await api.fetchMobileShareSettings();
      setInterstitialSettings(res);
    } catch (err) {
      console.error("Error loading interstitial settings:", err);
    }
  };

  useEffect(() => {
    if (activeTab === "interstitial") {
      loadInterstitialSettings();
    }
  }, [activeTab]);

  const handleSaveInterstitialSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interstitialSettings) return;
    setSaving(true);
    try {
      const formData = new FormData();
      if (interstitialFile) {
        formData.append("logo", interstitialFile);
      }
      if (illustrationFile) {
        formData.append("illustration", illustrationFile);
      }
      if (interstitialBgFile) {
        formData.append("background", interstitialBgFile);
      }
      formData.append("brand_name", interstitialSettings.brand_name || "");
      formData.append("brand_logo_url", interstitialSettings.brand_logo_url || "");
      formData.append("tagline", interstitialSettings.tagline || "");
      formData.append("illustration_url", interstitialSettings.illustration_url || "");
      formData.append("description_quote", interstitialSettings.description_quote || "");
      formData.append("button_text", interstitialSettings.button_text || "");
      formData.append("google_play_url", interstitialSettings.google_play_url || "");
      formData.append("app_store_url", interstitialSettings.app_store_url || "");
      formData.append("trust_text", interstitialSettings.trust_text || "");
      formData.append("background_image_url", interstitialSettings.background_image_url || "");

      const res = await api.updateMobileShareSettings(formData);
      alert(res.message);
      setInterstitialFile(null);
      setInterstitialPreview(null);
      setIllustrationFile(null);
      setIllustrationPreview(null);
      setInterstitialBgFile(null);
      setInterstitialBgPreview(null);
      loadInterstitialSettings();
    } catch (err: any) {
      alert(err.message || "Failed to update settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHeroSettings = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem("kerala_realty_admin_token") || "";
      const apiUrl = getApiUrl();
      await fetch(`${apiUrl}/api/admin/settings/landing_hero_title`, {
        method: "PUT",
        headers: { "x-admin-auth": token, "Content-Type": "application/json" },
        body: JSON.stringify({ value: landingHeroTitle })
      });
      await fetch(`${apiUrl}/api/admin/settings/landing_hero_description`, {
        method: "PUT",
        headers: { "x-admin-auth": token, "Content-Type": "application/json" },
        body: JSON.stringify({ value: landingHeroDescription })
      });
      if (heroFile) {
        await adminApi.updateSetting("landing_hero_image", heroFile);
        setHeroFile(null);
        setHeroPreview(null);
      }
      alert("Hero settings saved successfully!");
      loadLandingContent();
    } catch (err: any) {
      alert(err.message || "Failed to save Hero settings");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAppPromoSettings = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem("kerala_realty_admin_token") || "";
      const apiUrl = getApiUrl();
      await fetch(`${apiUrl}/api/admin/settings/landing_app_title`, {
        method: "PUT",
        headers: { "x-admin-auth": token, "Content-Type": "application/json" },
        body: JSON.stringify({ value: landingAppTitle })
      });
      await fetch(`${apiUrl}/api/admin/settings/landing_app_description`, {
        method: "PUT",
        headers: { "x-admin-auth": token, "Content-Type": "application/json" },
        body: JSON.stringify({ value: landingAppDescription })
      });
      await fetch(`${apiUrl}/api/admin/settings/landing_app_download_url`, {
        method: "PUT",
        headers: { "x-admin-auth": token, "Content-Type": "application/json" },
        body: JSON.stringify({ value: landingAppDownloadUrl })
      });
      if (qrFile) {
        await adminApi.updateSetting("landing_app_qr_image", qrFile);
        setQrFile(null);
        setQrPreview(null);
      }
      alert("App promo settings saved successfully!");
      loadLandingContent();
    } catch (err: any) {
      alert(err.message || "Failed to save app promo settings");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFeature = async () => {
    if (!editingFeature?.title || !editingFeature?.description || !editingFeature?.icon) {
      alert("All fields are required.");
      return;
    }
    setSaving(true);
    try {
      const token = localStorage.getItem("kerala_realty_admin_token") || "";
      const apiUrl = getApiUrl();
      if (editingFeature.id) {
        const res = await fetch(`${apiUrl}/api/admin/landing/features/${editingFeature.id}`, {
          method: "PUT",
          headers: { "x-admin-auth": token, "Content-Type": "application/json" },
          body: JSON.stringify({
            title: editingFeature.title,
            description: editingFeature.description,
            icon: editingFeature.icon
          })
        });
        if (!res.ok) throw new Error("Failed to update feature.");
      } else {
        const res = await fetch(`${apiUrl}/api/admin/landing/features`, {
          method: "POST",
          headers: { "x-admin-auth": token, "Content-Type": "application/json" },
          body: JSON.stringify({
            title: editingFeature.title,
            description: editingFeature.description,
            icon: editingFeature.icon
          })
        });
        if (!res.ok) throw new Error("Failed to create feature.");
      }
      alert("Feature card saved successfully!");
      setEditingFeature(null);
      loadLandingContent();
    } catch (err: any) {
      alert(err.message || "Failed to save feature card");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFeature = async (id: number) => {
    if (!confirm("Are you sure you want to delete this feature card?")) return;
    setSaving(true);
    try {
      const token = localStorage.getItem("kerala_realty_admin_token") || "";
      const apiUrl = getApiUrl();
      const res = await fetch(`${apiUrl}/api/admin/landing/features/${id}`, {
        method: "DELETE",
        headers: { "x-admin-auth": token }
      });
      if (!res.ok) throw new Error("Failed to delete feature.");
      alert("Feature card deleted successfully!");
      loadLandingContent();
    } catch (err: any) {
      alert(err.message || "Failed to delete feature card");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    // Fetch desktop logo setting
    fetch(`${getApiUrl()}/api/admin/settings/desktop_logo_url`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setCurrentDesktopLogo(data.value);
          localStorage.setItem("sparrow_desktop_logo", data.value);
        }
      })
      .catch(err => console.error("Error loading desktop logo:", err));

    // Fetch mobile logo setting
    fetch(`${getApiUrl()}/api/admin/settings/mobile_logo_url`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setCurrentMobileLogo(data.value);
          localStorage.setItem("sparrow_mobile_logo", data.value);
        }
      })
      .catch(err => console.error("Error loading mobile logo:", err));

    // Fetch property loading icon setting
    fetch(`${getApiUrl()}/api/admin/settings/property_loading_icon`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setCurrentPropertyLoadingIcon(data.value);
          localStorage.setItem("sparrow_property_loading_icon", data.value);
        }
      })
      .catch(err => console.error("Error loading property loading icon:", err));

    // Fetch home hero banner setting
    fetch(`${getApiUrl()}/api/admin/settings/home_hero_banner_url`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setCurrentHomeHeroBanner(data.value);
          localStorage.setItem("sparrow_home_hero_banner", data.value);
        }
      })
      .catch(err => console.error("Error loading home hero banner:", err));

    // Fetch welcome banner setting
    fetch(`${getApiUrl()}/api/admin/settings/welcome_banner_url`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setCurrentBanner(data.value);
          localStorage.setItem("sparrow_welcome_banner", data.value);
        }
      })
      .catch(err => console.error("Error loading welcome banner:", err));

    // Fetch welcome banner title setting
    fetch(`${getApiUrl()}/api/admin/settings/welcome_banner_title`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setWelcomeBannerTitle(data.value);
          localStorage.setItem("sparrow_welcome_banner_title", data.value);
        }
      })
      .catch(err => console.error("Error loading welcome banner title:", err));

    // Fetch welcome banner subtitle setting
    fetch(`${getApiUrl()}/api/admin/settings/welcome_banner_subtitle`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setWelcomeBannerSubtitle(data.value);
          localStorage.setItem("sparrow_welcome_banner_subtitle", data.value);
        }
      })
      .catch(err => console.error("Error loading welcome banner subtitle:", err));

    // Fetch enable_welcome_banner setting
    fetch(`${getApiUrl()}/api/admin/settings/enable_welcome_banner`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value !== null && data.value !== undefined) {
          const isEnabled = data.value === "true" || data.value === true || data.value === "1";
          setEnableWelcomeBanner(isEnabled);
          localStorage.setItem("sparrow_enable_welcome_banner", String(isEnabled));
        }
      })
      .catch(err => console.error("Error loading enable_welcome_banner:", err));

    // Fetch login banner setting
    fetch(`${getApiUrl()}/api/admin/settings/login_banner_url`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setCurrentLoginBanner(data.value);
          localStorage.setItem("sparrow_login_banner", data.value);
        }
      })
      .catch(err => console.error("Error loading login banner:", err));

    // Fetch loading banner setting
    fetch(`${getApiUrl()}/api/admin/settings/loading_banner_url`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setCurrentLoadingBanner(data.value);
          localStorage.setItem("sparrow_loading_banner", data.value);
        }
      })
      .catch(err => console.error("Error loading loading banner setting:", err));

    // Fetch loading screen background color
    fetch(`${getApiUrl()}/api/admin/settings/loading_bg_color`)
      .then(res => res.json())
      .then(data => {
        const color = data && /^#[0-9a-fA-F]{6}$/.test(data.value || "") ? data.value : "#0D2436";
        setLoadingBgColor(color);
        setSavedLoadingBgColor(color);
        localStorage.setItem("sparrow_loading_bg_color", color);
      })
      .catch(err => console.error("Error loading loading screen color:", err));

    // Fetch loading screen logo
    fetch(`${getApiUrl()}/api/admin/settings/loading_logo_url`)
      .then(res => res.json())
      .then(data => {
        const logo = (data && data.value) || "";
        setCurrentLoadingLogo(logo);
        localStorage.setItem("sparrow_loading_logo", logo);
      })
      .catch(err => console.error("Error loading loading screen logo:", err));

    // Fetch default_trial_days_broker setting
    fetch(`${getApiUrl()}/api/admin/settings/default_trial_days_broker`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setDefaultTrialDaysBroker(Number(data.value));
        }
      })
      .catch(err => console.error("Error loading default_trial_days_broker setting:", err));

    // Fetch default_trial_days_agency setting
    fetch(`${getApiUrl()}/api/admin/settings/default_trial_days_agency`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setDefaultTrialDaysAgency(Number(data.value));
        }
      })
      .catch(err => console.error("Error loading default_trial_days_agency setting:", err));

    fetch(`${getApiUrl()}/api/admin/settings/default_free_inquiries_owner`)
      .then(res => res.json())
      .then(data => { if (data && data.value !== undefined) setDefaultFreeInquiriesOwner(Number(data.value)); })
      .catch(() => {});

    fetch(`${getApiUrl()}/api/admin/settings/default_free_listings_owner`)
      .then(res => res.json())
      .then(data => { if (data && data.value !== undefined) setDefaultFreeListingsOwner(Number(data.value)); })
      .catch(() => {});

    fetch(`${getApiUrl()}/api/admin/settings/default_free_inquiries_broker`)
      .then(res => res.json())
      .then(data => { if (data && data.value !== undefined) setDefaultFreeInquiriesBroker(Number(data.value)); })
      .catch(() => {});

    fetch(`${getApiUrl()}/api/admin/settings/default_free_listings_broker`)
      .then(res => res.json())
      .then(data => { if (data && data.value !== undefined) setDefaultFreeListingsBroker(Number(data.value)); })
      .catch(() => {});

    fetch(`${getApiUrl()}/api/admin/settings/default_free_inquiries_agency`)
      .then(res => res.json())
      .then(data => { if (data && data.value !== undefined) setDefaultFreeInquiriesAgency(Number(data.value)); })
      .catch(() => {});

    fetch(`${getApiUrl()}/api/admin/settings/default_free_listings_agency`)
      .then(res => res.json())
      .then(data => { if (data && data.value !== undefined) setDefaultFreeListingsAgency(Number(data.value)); })
      .catch(() => {});

    // Fetch default_trial_days setting (Owner)
    fetch(`${getApiUrl()}/api/admin/settings/default_trial_days`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setDefaultTrialDaysOwner(Number(data.value));
        }
      })
      .catch(err => console.error("Error loading default_trial_days setting:", err));

    // Fetch admin_email setting
    fetch(`${getApiUrl()}/api/admin/settings/admin_email`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setAdminEmail(data.value);
        }
      })
      .catch(err => console.error("Error loading admin_email setting:", err));

    // Fetch admin_contact_number setting
    fetch(`${getApiUrl()}/api/admin/settings/admin_contact_number`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setAdminPhone(data.value);
        }
      })
      .catch(err => console.error("Error loading admin_contact_number setting:", err));

    // Fetch default_trial_days_user setting
    fetch(`${getApiUrl()}/api/admin/settings/default_trial_days_user`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setDefaultTrialDaysUser(Number(data.value));
        }
      })
      .catch(err => console.error("Error loading default_trial_days_user setting:", err));

    // Fetch default_free_inquiries_limit setting
    fetch(`${getApiUrl()}/api/admin/settings/default_free_inquiries_limit`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setDefaultFreeInquiriesLimit(Number(data.value));
        }
      })
      .catch(err => console.error("Error loading default_free_inquiries_limit setting:", err));

    // Fetch contact_email setting
    fetch(`${getApiUrl()}/api/admin/settings/contact_email`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setContactEmail(data.value);
        }
      })
      .catch(err => console.error("Error loading contact_email setting:", err));

    // Fetch contact_phone setting
    fetch(`${getApiUrl()}/api/admin/settings/contact_phone`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setContactPhoneState(data.value);
        }
      })
      .catch(err => console.error("Error loading contact_phone setting:", err));

    // Fetch contact_address setting
    fetch(`${getApiUrl()}/api/admin/settings/contact_address`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setContactAddress(data.value);
        }
      })
      .catch(err => console.error("Error loading contact_address setting:", err));

    // Fetch featured_price setting
    fetch(`${getApiUrl()}/api/admin/settings/featured_price`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setFeaturedPrice(Number(data.value));
        }
      })
      .catch(err => console.error("Error loading featured_price setting:", err));

    // Fetch featured_text setting
    fetch(`${getApiUrl()}/api/admin/settings/featured_text`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value) {
          setFeaturedText(data.value);
        }
      })
      .catch(err => console.error("Error loading featured_text setting:", err));

    // Fetch enable_home_hero_banner setting
    fetch(`${getApiUrl()}/api/admin/settings/enable_home_hero_banner`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value !== null && data.value !== undefined) {
          const isEnabled = data.value === "true" || data.value === true || data.value === "1";
          setEnableHomeHeroBanner(isEnabled);
          localStorage.setItem("sparrow_enable_home_hero_banner", String(isEnabled));
        }
      })
      .catch(err => console.error("Error loading enable_home_hero_banner setting:", err));

    // Fetch enable_popular_locations setting
    fetch(`${getApiUrl()}/api/admin/settings/enable_popular_locations`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value !== null && data.value !== undefined) {
          const isEnabled = data.value === "true" || data.value === true || data.value === "1";
          setEnablePopularLocations(isEnabled);
          localStorage.setItem("sparrow_enable_popular_locations", String(isEnabled));
        }
      })
      .catch(err => console.error("Error loading enable_popular_locations setting:", err));

    // Fetch enable_schedule_visit setting
    fetch(`${getApiUrl()}/api/admin/settings/enable_schedule_visit`)
      .then(res => res.json())
      .then(data => {
        if (data && data.value !== undefined) {
          setEnableScheduleVisit(data.value === "true" || data.value === true);
        }
      })
      .catch(err => console.error("Error loading enable_schedule_visit setting:", err));

    api.fetchSubscriptionPlans()
      .then((data) => {
        setPlans(data.map((p: any) => ({
          role: p.role,
          price: Number(p.price),
          description: p.description || "",
          discount: Number(p.discount || 0),
          duration_months: Number(p.duration_months || 1),
        })));
      })
      .catch((err) => console.error("Error loading plans:", err));
  }, []);

  async function handleUploadDesktopLogo() {
    if (!desktopLogoFile) return;
    setSavingDesktopLogo(true);
    try {
      const data = await adminApi.updateSetting("desktop_logo_url", desktopLogoFile);
      setCurrentDesktopLogo(data.value);
      localStorage.setItem("sparrow_desktop_logo", data.value);
      setDesktopLogoFile(null);
      setDesktopLogoPreview(null);
      window.dispatchEvent(new Event("sparrow-logos-updated"));
      alert("Desktop logo (≥1000px screen) updated and saved to database successfully!");
    } catch (err: any) {
      alert(err.message || "Failed to update desktop logo.");
    } finally {
      setSavingDesktopLogo(false);
    }
  }

  async function handleResetDesktopLogo() {
    if (!confirm("Are you sure you want to reset the desktop logo to the default asset?")) return;
    setSavingDesktopLogo(true);
    try {
      await adminApi.updateSetting("desktop_logo_url", "/brand_logo-web.png");
      setCurrentDesktopLogo("/brand_logo-web.png");
      localStorage.setItem("sparrow_desktop_logo", "/brand_logo-web.png");
      setDesktopLogoFile(null);
      setDesktopLogoPreview(null);
      window.dispatchEvent(new Event("sparrow-logos-updated"));
      alert("Desktop logo reset to default in database!");
    } catch (err: any) {
      alert(err.message || "Failed to reset desktop logo.");
    } finally {
      setSavingDesktopLogo(false);
    }
  }

  async function handleUploadMobileLogo() {
    if (!mobileLogoFile) return;
    setSavingMobileLogo(true);
    try {
      const data = await adminApi.updateSetting("mobile_logo_url", mobileLogoFile);
      setCurrentMobileLogo(data.value);
      localStorage.setItem("sparrow_mobile_logo", data.value);
      setMobileLogoFile(null);
      setMobileLogoPreview(null);
      window.dispatchEvent(new Event("sparrow-logos-updated"));
      alert("App / Mobile screen logo (<1000px) updated and saved to database successfully!");
    } catch (err: any) {
      alert(err.message || "Failed to update app screen logo.");
    } finally {
      setSavingMobileLogo(false);
    }
  }

  async function handleResetMobileLogo() {
    if (!confirm("Are you sure you want to reset the app screen logo to the default asset?")) return;
    setSavingMobileLogo(true);
    try {
      await adminApi.updateSetting("mobile_logo_url", "/brand_logo.png");
      setCurrentMobileLogo("/brand_logo.png");
      localStorage.setItem("sparrow_mobile_logo", "/brand_logo.png");
      setMobileLogoFile(null);
      setMobileLogoPreview(null);
      window.dispatchEvent(new Event("sparrow-logos-updated"));
      alert("App screen logo reset to default in database!");
    } catch (err: any) {
      alert(err.message || "Failed to reset app screen logo.");
    } finally {
      setSavingMobileLogo(false);
    }
  }

  async function handleUploadPropertyLoadingIcon() {
    if (!propertyLoadingIconFile) return;
    setSavingPropertyLoadingIcon(true);
    try {
      const data = await adminApi.updateSetting("property_loading_icon", propertyLoadingIconFile);
      setCurrentPropertyLoadingIcon(data.value);
      localStorage.setItem("sparrow_property_loading_icon", data.value);
      setPropertyLoadingIconFile(null);
      setPropertyLoadingIconPreview(null);
      window.dispatchEvent(new Event("sparrow-logos-updated"));
      alert("Property loading icon updated and saved successfully!");
    } catch (err: any) {
      alert(err.message || "Failed to update property loading icon.");
    } finally {
      setSavingPropertyLoadingIcon(false);
    }
  }

  async function handleResetPropertyLoadingIcon() {
    if (!confirm("Are you sure you want to reset the property loading icon to the default icon?")) return;
    setSavingPropertyLoadingIcon(true);
    try {
      await adminApi.updateSetting("property_loading_icon", "/images/property_img.svg");
      setCurrentPropertyLoadingIcon("/images/property_img.svg");
      localStorage.setItem("sparrow_property_loading_icon", "/images/property_img.svg");
      setPropertyLoadingIconFile(null);
      setPropertyLoadingIconPreview(null);
      window.dispatchEvent(new Event("sparrow-logos-updated"));
      alert("Property loading icon reset to default (images/property_img.svg)!");
    } catch (err: any) {
      alert(err.message || "Failed to reset property loading icon.");
    } finally {
      setSavingPropertyLoadingIcon(false);
    }
  }

  async function handleUploadBanner() {
    if (!selectedFile) return;
    setSaving(true);
    try {
      const data = await adminApi.updateSetting(selectedSetting, selectedFile);
      if (selectedSetting === "welcome_banner_url") {
        setCurrentBanner(data.value);
        localStorage.setItem("sparrow_welcome_banner", data.value);
      } else if (selectedSetting === "login_banner_url") {
        setCurrentLoginBanner(data.value);
        localStorage.setItem("sparrow_login_banner", data.value);
      } else {
        setCurrentLoadingBanner(data.value);
        localStorage.setItem("sparrow_loading_banner", data.value);
      }
      window.dispatchEvent(new Event("sparrow-banners-updated"));
      setSelectedFile(null);
      setPreviewUrl(null);
      alert("Image updated successfully!");
    } catch (err: any) {
      alert(err.message || "Failed to update image.");
    } finally {
      setSaving(false);
    }
  }

  async function handleResetBanner() {
    setSaving(true);
    try {
      let defaultVal = "/kerala_house_banner.jpg";
      if (selectedSetting === "login_banner_url") defaultVal = "/kerala_house_login.jpg";
      else if (selectedSetting === "loading_banner_url") defaultVal = "";

      await adminApi.updateSetting(selectedSetting, defaultVal);
      if (selectedSetting === "welcome_banner_url") {
        setCurrentBanner(defaultVal);
        localStorage.setItem("sparrow_welcome_banner", defaultVal);
      } else if (selectedSetting === "login_banner_url") {
        setCurrentLoginBanner(defaultVal);
        localStorage.setItem("sparrow_login_banner", defaultVal);
      } else {
        setCurrentLoadingBanner(defaultVal);
        localStorage.setItem("sparrow_loading_banner", defaultVal);
      }
      window.dispatchEvent(new Event("sparrow-banners-updated"));
      setSelectedFile(null);
      setPreviewUrl(null);
      alert(selectedSetting === "loading_banner_url" ? "Loading background image removed successfully!" : "Banner reset to default asset successfully!");
    } catch (err: any) {
      alert(err.message || "Failed to reset banner.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleWelcomeBanner() {
    setTogglingWelcomeBanner(true);
    const nextVal = !enableWelcomeBanner;
    try {
      await adminApi.updateSetting("enable_welcome_banner", String(nextVal));
      setEnableWelcomeBanner(nextVal);
      localStorage.setItem("sparrow_enable_welcome_banner", String(nextVal));
      window.dispatchEvent(new Event("sparrow-banners-updated"));
      setWelcomeBannerMessage(nextVal ? "Welcome Banner enabled on mobile home!" : "Welcome Banner hidden from mobile home.");
      setTimeout(() => setWelcomeBannerMessage(null), 3500);
    } catch (err: any) {
      alert(err.message || "Failed to update banner visibility.");
    } finally {
      setTogglingWelcomeBanner(false);
    }
  }

  async function handleSaveWelcomeBanner(e: React.FormEvent) {
    e.preventDefault();
    setSavingWelcomeBanner(true);
    try {
      if (welcomeBannerFile) {
        const data = await adminApi.updateSetting("welcome_banner_url", welcomeBannerFile);
        if (data && data.value) {
          setCurrentBanner(data.value);
          localStorage.setItem("sparrow_welcome_banner", data.value);
        }
      }
      await adminApi.updateSetting("welcome_banner_title", welcomeBannerTitle.trim());
      localStorage.setItem("sparrow_welcome_banner_title", welcomeBannerTitle.trim());

      await adminApi.updateSetting("welcome_banner_subtitle", welcomeBannerSubtitle.trim());
      localStorage.setItem("sparrow_welcome_banner_subtitle", welcomeBannerSubtitle.trim());

      window.dispatchEvent(new Event("sparrow-banners-updated"));
      setWelcomeBannerFile(null);
      setWelcomeBannerPreview(null);
      setWelcomeBannerMessage("Mobile Welcome Banner updated successfully!");
      setTimeout(() => setWelcomeBannerMessage(null), 4000);
    } catch (err: any) {
      alert(err.message || "Failed to update welcome banner.");
    } finally {
      setSavingWelcomeBanner(false);
    }
  }

  async function handleResetWelcomeBanner() {
    if (!window.confirm("Reset Mobile Welcome Banner to default asset and text?")) return;
    setSavingWelcomeBanner(true);
    try {
      const defaultImg = "/kerala_house_banner.jpg";
      const defaultTitle = "Find homes, villas, lands & escapes";
      const defaultSub = "Discover unique properties that match your lifestyle.";

      await adminApi.updateSetting("welcome_banner_url", defaultImg);
      setCurrentBanner(defaultImg);
      localStorage.setItem("sparrow_welcome_banner", defaultImg);

      await adminApi.updateSetting("welcome_banner_title", defaultTitle);
      setWelcomeBannerTitle(defaultTitle);
      localStorage.setItem("sparrow_welcome_banner_title", defaultTitle);

      await adminApi.updateSetting("welcome_banner_subtitle", defaultSub);
      setWelcomeBannerSubtitle(defaultSub);
      localStorage.setItem("sparrow_welcome_banner_subtitle", defaultSub);

      setWelcomeBannerFile(null);
      setWelcomeBannerPreview(null);
      window.dispatchEvent(new Event("sparrow-banners-updated"));
      setWelcomeBannerMessage("Welcome banner reset to defaults!");
      setTimeout(() => setWelcomeBannerMessage(null), 4000);
    } catch (err: any) {
      alert(err.message || "Failed to reset welcome banner.");
    } finally {
      setSavingWelcomeBanner(false);
    }
  }

  async function handleSaveLoadingBgColor(color: string) {
    if (color !== "" && !/^#[0-9a-fA-F]{6}$/.test(color)) {
      alert("Please enter a color like #0D2436.");
      return;
    }
    setSavingLoadingColor(true);
    try {
      await adminApi.updateSetting("loading_bg_color", color);
      const applied = color || "#0D2436";
      setLoadingBgColor(applied);
      setSavedLoadingBgColor(applied);
      localStorage.setItem("sparrow_loading_bg_color", applied);
      window.dispatchEvent(new Event("sparrow-banners-updated"));
      alert(color ? "Loading screen color saved!" : "Loading screen color reset to default.");
    } catch (err: any) {
      alert(err.message || "Failed to save loading screen color.");
    } finally {
      setSavingLoadingColor(false);
    }
  }

  async function handleUploadLoadingLogo() {
    if (!loadingLogoFile) return;
    setSavingLoadingLogo(true);
    try {
      const data = await adminApi.updateSetting("loading_logo_url", loadingLogoFile);
      setCurrentLoadingLogo(data.value);
      localStorage.setItem("sparrow_loading_logo", data.value);
      window.dispatchEvent(new Event("sparrow-banners-updated"));
      setLoadingLogoFile(null);
      setLoadingLogoPreview(null);
      alert("Loading screen logo updated!");
    } catch (err: any) {
      alert(err.message || "Failed to upload loading screen logo.");
    } finally {
      setSavingLoadingLogo(false);
    }
  }

  async function handleResetLoadingLogo() {
    setSavingLoadingLogo(true);
    try {
      await adminApi.updateSetting("loading_logo_url", "");
      setCurrentLoadingLogo("");
      localStorage.setItem("sparrow_loading_logo", "");
      window.dispatchEvent(new Event("sparrow-banners-updated"));
      setLoadingLogoFile(null);
      setLoadingLogoPreview(null);
      alert("Loading screen logo reset. The main site logo will be used.");
    } catch (err: any) {
      alert(err.message || "Failed to reset loading screen logo.");
    } finally {
      setSavingLoadingLogo(false);
    }
  }

  async function handleToggleHomeHeroBanner() {
    const newValue = !enableHomeHeroBanner;
    setTogglingHomeHeroBanner(true);
    try {
      await adminApi.updateSetting("enable_home_hero_banner", String(newValue));
      setEnableHomeHeroBanner(newValue);
      localStorage.setItem("sparrow_enable_home_hero_banner", String(newValue));
      window.dispatchEvent(new Event("sparrow-banners-updated"));
      setHomeHeroBannerMessage(
        newValue
          ? "Welcome PC Banner enabled on desktop home (≥ 1000px)!"
          : "Welcome PC Banner hidden from desktop home."
      );
      setTimeout(() => setHomeHeroBannerMessage(null), 3500);
    } catch (err: any) {
      alert(err.message || "Failed to update PC banner visibility.");
    } finally {
      setTogglingHomeHeroBanner(false);
    }
  }

  async function handleSaveHomeHeroBanner(e: React.FormEvent) {
    e.preventDefault();
    if (!homeHeroBannerFile) {
      alert("Please choose a banner image or video to upload.");
      return;
    }
    setSavingHomeHeroBanner(true);
    try {
      const data = await adminApi.updateSetting("home_hero_banner_url", homeHeroBannerFile);
      if (data && data.value) {
        setCurrentHomeHeroBanner(data.value);
        localStorage.setItem("sparrow_home_hero_banner", data.value);
      }
      window.dispatchEvent(new Event("sparrow-banners-updated"));
      setHomeHeroBannerFile(null);
      setHomeHeroBannerPreview(null);
      setHomeHeroBannerInputKey((k) => k + 1);
      setHomeHeroBannerMessage("Welcome PC Banner updated successfully!");
      setTimeout(() => setHomeHeroBannerMessage(null), 4000);
    } catch (err: any) {
      alert(err.message || "Failed to update Welcome PC Banner.");
    } finally {
      setSavingHomeHeroBanner(false);
    }
  }

  async function handleResetHomeHeroBanner() {
    if (!window.confirm("Reset Welcome PC Banner to the default image?")) return;
    setSavingHomeHeroBanner(true);
    try {
      const defaultImg = "/images/home-hero.png";
      await adminApi.updateSetting("home_hero_banner_url", defaultImg);
      setCurrentHomeHeroBanner(defaultImg);
      localStorage.setItem("sparrow_home_hero_banner", defaultImg);
      setHomeHeroBannerFile(null);
      setHomeHeroBannerPreview(null);
      setHomeHeroBannerInputKey((k) => k + 1);
      window.dispatchEvent(new Event("sparrow-banners-updated"));
      setHomeHeroBannerMessage("Welcome PC Banner reset to default!");
      setTimeout(() => setHomeHeroBannerMessage(null), 4000);
    } catch (err: any) {
      alert(err.message || "Failed to reset Welcome PC Banner.");
    } finally {
      setSavingHomeHeroBanner(false);
    }
  }

  async function handleTogglePopularLocations() {
    const newValue = !enablePopularLocations;
    setTogglingPopularLocations(true);
    try {
      await adminApi.updateSetting("enable_popular_locations", String(newValue));
      setEnablePopularLocations(newValue);
      localStorage.setItem("sparrow_enable_popular_locations", String(newValue));
      window.dispatchEvent(new Event("sparrow-banners-updated"));
      alert(`Popular Locations slider ${newValue ? "enabled (visible on mobile home)" : "disabled (hidden on mobile home)"} successfully!`);
    } catch (err: any) {
      alert(err.message || "Failed to update Popular Locations visibility.");
    } finally {
      setTogglingPopularLocations(false);
    }
  }

  async function handleToggleScheduleVisit() {
    const newValue = !enableScheduleVisit;
    setSaving(true);
    try {
      await adminApi.updateSetting("enable_schedule_visit", String(newValue));
      setEnableScheduleVisit(newValue);
      alert(`Schedule Visit option ${newValue ? "enabled" : "disabled"} successfully!`);
    } catch (err: any) {
      alert(err.message || "Failed to update schedule visit setting.");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (activeTab === "locations" || activeTab === "site") {
      loadLocations();
    } else if (activeTab === "property-types") {
      loadPropertyTypes();
    }
  }, [activeTab]);

  async function loadPropertyTypes() {
    setLoadingPropertyTypes(true);
    try {
      const data = await adminApi.fetchPropertyTypes();
      setPropertyTypesList(data || []);
    } catch (err) {
      console.error("Failed to load property types:", err);
    } finally {
      setLoadingPropertyTypes(false);
    }
  }

  const getPropertyTypeIconSrc = (url?: string) => {
    if (!url) return "/images/villa.svg";
    if (url.startsWith("/images/") || url.startsWith("http://") || url.startsWith("https://")) return url;
    return mediaUrl(url);
  };

  async function handleAddPropertyType(e: React.FormEvent) {
    e.preventDefault();
    if (!newTypeName.trim()) {
      alert("Please enter a property type name.");
      return;
    }
    setSavingPropertyType(true);
    try {
      const formData = new FormData();
      formData.append("name", newTypeName.trim());
      formData.append("category", newTypeCategory);
      formData.append("for_sale", String(newTypeForSale));
      formData.append("for_rent", String(newTypeForRent));
      formData.append("show_pc_header", String(newTypeShowPc));
      formData.append("show_mobile_header", String(newTypeShowMobile));
      if (newTypeIconFile) {
        formData.append("icon", newTypeIconFile);
      }
      await adminApi.addPropertyType(formData);
      setNewTypeName("");
      setNewTypeIconFile(null);
      setNewTypeIconPreview(null);
      setNewTypeShowPc(false);
      setNewTypeShowMobile(false);
      await loadPropertyTypes();
      alert("Property type added successfully!");
    } catch (err: any) {
      alert(err.message || "Failed to add property type.");
    } finally {
      setSavingPropertyType(false);
    }
  }

  function openEditPropertyType(t: any) {
    setEditingType(t);
    setEditTypeName(t.name || "");
    setEditTypeIconFile(null);
    setEditTypeIconPreview(t.icon_url || null);
    setEditTypeShowPc(Boolean(t.show_pc_header));
    setEditTypeShowMobile(Boolean(t.show_mobile_header));
    setEditTypeCategory(t.category || "Residential");
    setEditTypeForSale(t.for_sale === 1 || t.for_sale === true);
    setEditTypeForRent(t.for_rent === 1 || t.for_rent === true);
  }

  async function handleSaveEditPropertyType(e: React.FormEvent) {
    e.preventDefault();
    if (!editingType) return;
    if (!editTypeName.trim()) {
      alert("Please enter a property type name.");
      return;
    }
    setSavingPropertyType(true);
    try {
      const formData = new FormData();
      formData.append("name", editTypeName.trim());
      formData.append("category", editTypeCategory);
      formData.append("for_sale", String(editTypeForSale));
      formData.append("for_rent", String(editTypeForRent));
      formData.append("show_pc_header", String(editTypeShowPc));
      formData.append("show_mobile_header", String(editTypeShowMobile));
      if (editTypeIconFile) {
        formData.append("icon", editTypeIconFile);
      }
      await adminApi.updatePropertyType(editingType.id, formData);
      setEditingType(null);
      await loadPropertyTypes();
      alert("Property type updated successfully!");
    } catch (err: any) {
      alert(err.message || "Failed to update property type.");
    } finally {
      setSavingPropertyType(false);
    }
  }

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(index));
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = async (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === dropIndex) return;

    const updated = [...propertyTypesList];
    const [moved] = updated.splice(draggedIndex, 1);
    updated.splice(dropIndex, 0, moved);

    setPropertyTypesList(updated);
    setDraggedIndex(null);
    await savePropertyTypesOrder(updated);
  };

  const handleMoveType = async (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= propertyTypesList.length) return;

    const updated = [...propertyTypesList];
    const temp = updated[index];
    updated[index] = updated[targetIndex];
    updated[targetIndex] = temp;

    setPropertyTypesList(updated);
    await savePropertyTypesOrder(updated);
  };

  const savePropertyTypesOrder = async (items: any[]) => {
    setReordering(true);
    try {
      const orderIds = items.map((t) => t.id);
      await adminApi.reorderPropertyTypes(orderIds);
      setOrderSavedMsg(true);
      setTimeout(() => setOrderSavedMsg(false), 2500);
    } catch (err: any) {
      console.error("Failed to save property types order:", err);
      alert(err.message || "Failed to save order.");
      await loadPropertyTypes();
    } finally {
      setReordering(false);
    }
  };

  async function handleDeletePropertyType(id: number, name: string) {
    if (!window.confirm(`Are you sure you want to delete property type "${name}"?`)) {
      return;
    }
    setSavingPropertyType(true);
    try {
      await adminApi.deletePropertyType(id);
      await loadPropertyTypes();
    } catch (err: any) {
      alert(err.message || "Failed to delete property type.");
    } finally {
      setSavingPropertyType(false);
    }
  }

  async function loadLocations() {
    setLoadingLocations(true);
    try {
      const data = await api.fetchTopLocations();
      setLocationsList(data || []);
    } catch (err) {
      console.error("Failed to load top locations:", err);
    } finally {
      setLoadingLocations(false);
    }
  }

  async function handleAddLocation(e: React.FormEvent) {
    e.preventDefault();
    if (!newLocationName.trim()) {
      alert("Please enter a location name.");
      return;
    }
    if (!newLocationFile) {
      alert("Please select a cover image file.");
      return;
    }
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("name", newLocationName.trim());
      formData.append("state", newLocationState);
      formData.append("image", newLocationFile);
      const res = await api.adminAddTopLocation(formData);
      if (res.success) {
        alert("Location added successfully!");
        setNewLocationName("");
        setNewLocationState("Kerala");
        setNewLocationFile(null);
        setNewLocationPreview(null);
        loadLocations();
      } else {
        alert(res.message || "Failed to add location.");
      }
    } catch (err: any) {
      alert(err.message || "Failed to add location.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteLocation(id: number) {
    if (!window.confirm("Are you sure you want to delete this top location?")) return;
    setSaving(true);
    try {
      const res = await api.adminDeleteTopLocation(id);
      if (res.success) {
        alert("Location deleted successfully!");
        loadLocations();
      } else {
        alert(res.message || "Failed to delete location.");
      }
    } catch (err: any) {
      alert(err.message || "Failed to delete location.");
    } finally {
      setSaving(false);
    }
  }

  const sections = [
    {
      title: "General Settings",
      items: [
        { key: "logos", label: "Brand Logos", desc: "Upload logos for desktop (≥1000px) and mobile app screens", icon: Image, color: "text-emerald-600 bg-emerald-50" },
        { key: "site", label: "Site Banners", desc: "Configure welcome banner, login image, and static assets", icon: Sliders, color: "text-blue-600 bg-blue-50" },
        { key: "trials", label: "Trial Settings", desc: "Configure global default trial periods by user role", icon: Sliders, color: "text-amber-600 bg-amber-50" },
        { key: "email", label: "Email Settings", desc: "SMTP, notification preferences", icon: Mail, color: "text-sky-600 bg-sky-50" },
        { key: "sms", label: "SMS Settings", desc: "OTP gateways, verification", icon: MessageSquare, color: "text-purple-600 bg-purple-50" },
        { key: "payment", label: "Payment Settings", desc: "Gateway configurations", icon: CreditCard, color: "text-emerald-600 bg-emerald-50" },
        { key: "database", label: "Database Export", desc: "Download live SQL database dump files", icon: FileText, color: "text-rose-600 bg-rose-50" },
        { key: "landing", label: "Landing Manager", desc: "Manage desktop landing text, app QR, and feature cards", icon: FileText, color: "text-amber-600 bg-amber-50" },
        { key: "interstitial", label: "Share Interstitial Settings", desc: "Manage logo, store links, headlines and footers for shared links", icon: Sliders, color: "text-teal-600 bg-teal-50" },
        { key: "locations", label: "Top Locations", desc: "Manage popular top locations and preview graphics", icon: MapPin, color: "text-indigo-600 bg-indigo-50" },
        { key: "property-types", label: "Add Property Type", desc: "Manage existing property types and add new ones across the app", icon: Building2, color: "text-blue-600 bg-blue-50" },
        { key: "pages", label: "Page Settings", desc: "Manage legal and public page titles, contents, and contact info", icon: FileText, color: "text-purple-600 bg-purple-50" },
        { key: "custom-code", label: "Custom Code", desc: "Inject Google Analytics, Search Console meta tags, custom CSS & JS", icon: Code, color: "text-violet-600 bg-violet-50" },
      ],
    },
    {
      title: "User & Access Controls",
      items: [
        { key: "profile", label: "Admin Profile", desc: "Configure system email and administrative contact number", icon: Users, color: "text-amber-600 bg-amber-50" },
        { key: "admins", label: "Admin Users", desc: "Create and manage system admins", icon: Users, color: "text-indigo-600 bg-indigo-50" },
        { key: "roles", label: "Roles & Permissions", desc: "Policy rules definitions", icon: ShieldCheck, color: "text-teal-600 bg-teal-50" },
      ],
    },
    {
      title: "Content & Policy",
      items: [
        { key: "policy", label: "Content Policy", desc: "Community posting guidelines", icon: FileText, color: "text-amber-600 bg-amber-50" },
        { key: "spam", label: "Blocked Keywords", desc: "Spam block lists filters", icon: AlertOctagon, color: "text-rose-600 bg-rose-50" },
      ],
    },
  ];

  function renderProfileTab() {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2 lg:hidden px-1">
          <button 
            onClick={() => setActiveTab("menu")}
            className="p-1 hover:bg-slate-100 rounded-full transition-all text-slate cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft size={20} />
          </button>
          <h3 className="font-display font-bold text-sm text-ink">Back to Menu</h3>
        </div>

        <div className="bg-white border border-charcoal/5 rounded-3xl p-5 shadow-sm flex flex-col gap-5 text-left">
          <div>
            <h2 className="font-display font-extrabold text-base text-black">Admin Profile Settings</h2>
            <p className="text-[10px] text-slate mt-0.5">Configure system contact details and fallback settings.</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">Administrative Email Address</label>
            <input
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="e.g. admin@keralarealty.com"
              className="w-full rounded-xl border border-charcoal/10 bg-white px-3.5 py-3 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
            />
            <p className="text-[10px] text-slate/75 mt-0.5">Used for system notification logs, alerts, and sender configs.</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">Admin Fallback Contact Number</label>
            <input
              type="text"
              value={adminPhone}
              onChange={(e) => setAdminPhone(e.target.value)}
              placeholder="e.g. +91 94460 12345"
              className="w-full rounded-xl border border-charcoal/10 bg-white px-3.5 py-3 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
            />
            <p className="text-[10px] text-slate/75 mt-0.5">Used as the contact fallback when properties are activated under the administrative number.</p>
          </div>

          <div className="flex flex-col gap-1.5 mt-2 pt-2 border-t border-charcoal/5">
            <label className="text-xs font-bold text-ink">Contact Us Page Support Email</label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="e.g. support@greensparrows.com"
              className="w-full rounded-xl border border-charcoal/10 bg-white px-3.5 py-3 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
            />
            <p className="text-[10px] text-slate/75 mt-0.5">Displayed on the public 'Contact Us' page.</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">Contact Us Page Phone Hotline</label>
            <input
              type="text"
              value={contactPhoneState}
              onChange={(e) => setContactPhoneState(e.target.value)}
              placeholder="e.g. +91 484 2901234 (10 AM - 6 PM)"
              className="w-full rounded-xl border border-charcoal/10 bg-white px-3.5 py-3 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
            />
            <p className="text-[10px] text-slate/75 mt-0.5">Displayed on the public 'Contact Us' page hotline section.</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">Contact Us Page Office Address</label>
            <textarea
              value={contactAddress}
              onChange={(e) => setContactAddress(e.target.value)}
              placeholder="Enter office address"
              rows={3}
              className="w-full rounded-xl border border-charcoal/10 bg-white px-3.5 py-3 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
            />
            <p className="text-[10px] text-slate/75 mt-0.5">Displayed on the public 'Contact Us' page office address section.</p>
          </div>

          <button
            onClick={async () => {
              setSaving(true);
              try {
                const headers = {
                  "Content-Type": "application/json",
                  "x-admin-auth": localStorage.getItem("kerala_realty_admin_token") || ""
                };
                await Promise.all([
                  fetch(`${getApiUrl()}/api/admin/settings/admin_email`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: adminEmail })
                  }),
                  fetch(`${getApiUrl()}/api/admin/settings/admin_contact_number`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: adminPhone })
                  }),
                  fetch(`${getApiUrl()}/api/admin/settings/contact_email`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: contactEmail })
                  }),
                  fetch(`${getApiUrl()}/api/admin/settings/contact_phone`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: contactPhoneState })
                  }),
                  fetch(`${getApiUrl()}/api/admin/settings/contact_address`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: contactAddress })
                  })
                ]);

                localStorage.setItem("sparrow_admin_email", adminEmail);
                localStorage.setItem("sparrow_contact_phone", contactPhoneState);
                localStorage.setItem("sparrow_contact_address", contactAddress);
                alert("Admin profile configuration updated successfully!");
                if (window.innerWidth < 1024) setActiveTab("menu");
              } catch (err: any) {
                alert(err.message || "Failed to update admin settings");
              } finally {
                setSaving(false);
              }
            }}
            disabled={saving}
            className="w-full mt-2 py-3.5 bg-emerald-600 text-white hover:bg-emerald-500 rounded-2xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer text-center"
          >
            {saving ? "Saving Changes..." : "Save Profile Settings"}
          </button>
        </div>
      </div>
    );
  }

  function renderTrialsTab() {
    return (
      <div className="flex flex-col gap-6 text-left pb-16">
        <div className="flex items-center gap-2 lg:hidden px-1">
          <button 
            onClick={() => setActiveTab("menu")}
            className="p-1 hover:bg-slate-100 rounded-full transition-all text-slate cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft size={20} />
          </button>
          <h3 className="font-display font-bold text-sm text-ink">Back to Menu</h3>
        </div>

        <div className="bg-white border border-charcoal/5 rounded-3xl p-5 sm:p-6 shadow-sm text-left">
          <div className="mb-5">
            <h2 className="font-display font-extrabold text-base sm:text-lg text-black">Trial & Limits Settings</h2>
            <p className="text-xs text-slate mt-0.5">Configure global default trial durations, free inquiry tokens, and free listing slots by user role.</p>
          </div>

          <div className="flex flex-col gap-5 font-display">
            <span className="text-[11px] font-bold text-ink uppercase tracking-wider block border-b border-charcoal/5 pb-2">
              Role-Based Global Configuration
            </span>

            {/* OWNER CONFIGURATION */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#f8faf9] border border-charcoal/10 flex flex-col gap-3.5">
              <div className="flex items-center justify-between border-b border-charcoal/8 pb-2.5">
                <span className="text-xs sm:text-sm font-bold text-gray-900 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block shadow-xs"></span>
                  Owner Configuration
                </span>
                <span className="text-[10px] text-slate font-semibold uppercase tracking-wider">Property Owners</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate">Owner Trial (Days)</label>
                  <input
                    type="number"
                    placeholder="e.g. 5"
                    value={defaultTrialDaysOwner}
                    onChange={(e) => setDefaultTrialDaysOwner(Number(e.target.value))}
                    className="w-full rounded-xl border border-charcoal/10 bg-white px-3 py-2.5 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate">Free Inquiry</label>
                  <input
                    type="number"
                    placeholder="e.g. 15"
                    value={defaultFreeInquiriesOwner}
                    onChange={(e) => setDefaultFreeInquiriesOwner(Number(e.target.value))}
                    className="w-full rounded-xl border border-charcoal/10 bg-white px-3 py-2.5 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate">Free Listing</label>
                  <input
                    type="number"
                    placeholder="e.g. 1"
                    value={defaultFreeListingsOwner}
                    onChange={(e) => setDefaultFreeListingsOwner(Number(e.target.value))}
                    className="w-full rounded-xl border border-charcoal/10 bg-white px-3 py-2.5 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
                  />
                </div>
              </div>
            </div>

            {/* BROKER CONFIGURATION */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#f8faf9] border border-charcoal/10 flex flex-col gap-3.5">
              <div className="flex items-center justify-between border-b border-charcoal/8 pb-2.5">
                <span className="text-xs sm:text-sm font-bold text-gray-900 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block shadow-xs"></span>
                  Broker Configuration
                </span>
                <span className="text-[10px] text-slate font-semibold uppercase tracking-wider">Independent Brokers</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate">Broker Trial (Days)</label>
                  <input
                    type="number"
                    placeholder="e.g. 5"
                    value={defaultTrialDaysBroker}
                    onChange={(e) => setDefaultTrialDaysBroker(Number(e.target.value))}
                    className="w-full rounded-xl border border-charcoal/10 bg-white px-3 py-2.5 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate">Free Inquiry</label>
                  <input
                    type="number"
                    placeholder="e.g. 35"
                    value={defaultFreeInquiriesBroker}
                    onChange={(e) => setDefaultFreeInquiriesBroker(Number(e.target.value))}
                    className="w-full rounded-xl border border-charcoal/10 bg-white px-3 py-2.5 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate">Free Listing</label>
                  <input
                    type="number"
                    placeholder="e.g. 10"
                    value={defaultFreeListingsBroker}
                    onChange={(e) => setDefaultFreeListingsBroker(Number(e.target.value))}
                    className="w-full rounded-xl border border-charcoal/10 bg-white px-3 py-2.5 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
                  />
                </div>
              </div>
            </div>

            {/* AGENCY CONFIGURATION */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#f8faf9] border border-charcoal/10 flex flex-col gap-3.5">
              <div className="flex items-center justify-between border-b border-charcoal/8 pb-2.5">
                <span className="text-xs sm:text-sm font-bold text-gray-900 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500 inline-block shadow-xs"></span>
                  Agency Configuration
                </span>
                <span className="text-[10px] text-slate font-semibold uppercase tracking-wider">Corporate Real Estate Agencies</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate">Agency Trial (Days)</label>
                  <input
                    type="number"
                    placeholder="e.g. 3"
                    value={defaultTrialDaysAgency}
                    onChange={(e) => setDefaultTrialDaysAgency(Number(e.target.value))}
                    className="w-full rounded-xl border border-charcoal/10 bg-white px-3 py-2.5 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate">Free Inquiry</label>
                  <input
                    type="number"
                    placeholder="e.g. 100"
                    value={defaultFreeInquiriesAgency}
                    onChange={(e) => setDefaultFreeInquiriesAgency(Number(e.target.value))}
                    className="w-full rounded-xl border border-charcoal/10 bg-white px-3 py-2.5 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate">Free Listing</label>
                  <input
                    type="number"
                    placeholder="e.g. 15"
                    value={defaultFreeListingsAgency}
                    onChange={(e) => setDefaultFreeListingsAgency(Number(e.target.value))}
                    className="w-full rounded-xl border border-charcoal/10 bg-white px-3 py-2.5 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
                  />
                </div>
              </div>
            </div>

            {/* BUYER CONFIGURATION */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#f8faf9] border border-charcoal/10 flex flex-col gap-3.5">
              <div className="flex items-center justify-between border-b border-charcoal/8 pb-2.5">
                <span className="text-xs sm:text-sm font-bold text-gray-900 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block shadow-xs"></span>
                  Buyer Configuration
                </span>
                <span className="text-[10px] text-slate font-semibold uppercase tracking-wider">Property Seekers & Enquirers</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate">Buyer Trial (Days)</label>
                  <input
                    type="number"
                    placeholder="e.g. 30"
                    value={defaultTrialDaysUser}
                    onChange={(e) => setDefaultTrialDaysUser(Number(e.target.value))}
                    className="w-full rounded-xl border border-charcoal/10 bg-white px-3 py-2.5 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate">Buyer Free Inquiry Limit</label>
                  <input
                    type="number"
                    placeholder="e.g. 20"
                    value={defaultFreeInquiriesLimit}
                    onChange={(e) => setDefaultFreeInquiriesLimit(Number(e.target.value))}
                    className="w-full rounded-xl border border-charcoal/10 bg-white px-3 py-2.5 text-xs text-charcoal outline-none focus:border-emerald-600 shadow-sm font-semibold"
                  />
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={async () => {
              setSaving(true);
              try {
                const headers = {
                  "Content-Type": "application/json",
                  "x-admin-auth": localStorage.getItem("kerala_realty_admin_token") || ""
                };
                await Promise.all([
                  fetch(`${getApiUrl()}/api/admin/settings/default_trial_days`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: String(defaultTrialDaysOwner) })
                  }),
                  fetch(`${getApiUrl()}/api/admin/settings/default_free_inquiries_owner`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: String(defaultFreeInquiriesOwner) })
                  }),
                  fetch(`${getApiUrl()}/api/admin/settings/default_free_listings_owner`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: String(defaultFreeListingsOwner) })
                  }),
                  fetch(`${getApiUrl()}/api/admin/settings/default_trial_days_broker`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: String(defaultTrialDaysBroker) })
                  }),
                  fetch(`${getApiUrl()}/api/admin/settings/default_free_inquiries_broker`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: String(defaultFreeInquiriesBroker) })
                  }),
                  fetch(`${getApiUrl()}/api/admin/settings/default_free_listings_broker`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: String(defaultFreeListingsBroker) })
                  }),
                  fetch(`${getApiUrl()}/api/admin/settings/default_trial_days_agency`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: String(defaultTrialDaysAgency) })
                  }),
                  fetch(`${getApiUrl()}/api/admin/settings/default_free_inquiries_agency`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: String(defaultFreeInquiriesAgency) })
                  }),
                  fetch(`${getApiUrl()}/api/admin/settings/default_free_listings_agency`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: String(defaultFreeListingsAgency) })
                  }),
                  fetch(`${getApiUrl()}/api/admin/settings/default_trial_days_user`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: String(defaultTrialDaysUser) })
                  }),
                  fetch(`${getApiUrl()}/api/admin/settings/default_free_inquiries_limit`, {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({ value: String(defaultFreeInquiriesLimit) })
                  })
                ]);

                alert("Role-based trial, free inquiry, and listing settings updated successfully!");
                if (window.innerWidth < 1024) setActiveTab("menu");
              } catch (err: any) {
                alert(err.message || "Failed to update settings");
              } finally {
                setSaving(false);
              }
            }}
            disabled={saving}
            className="w-full mt-6 py-3.5 bg-emerald-600 text-white hover:bg-emerald-500 rounded-2xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer text-center"
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </div>
    );
  }

  function renderLandingTab() {
    return (
      <div className="flex flex-col gap-6 text-left pb-16">
        <div className="flex items-center gap-2 lg:hidden px-1">
          <button 
            onClick={() => setActiveTab("menu")}
            className="p-1 hover:bg-slate-100 rounded-full transition-all text-slate cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft size={20} />
          </button>
          <h3 className="font-display font-bold text-sm text-ink">Back to Menu</h3>
        </div>

        {/* 1. Hero Section Management */}
        <div className="bg-white border border-charcoal/5 rounded-3xl p-6 shadow-sm flex flex-col gap-4">
          <div>
            <h3 className="font-display font-extrabold text-base text-black">Hero Section Settings</h3>
            <p className="text-[10px] text-slate mt-0.5">Customize the main hero heading, description copy, and background cover image.</p>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-ink">Hero Title</label>
              <input 
                type="text" 
                value={landingHeroTitle} 
                onChange={(e) => setLandingHeroTitle(e.target.value)}
                className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none focus:border-forest/40 focus:bg-white transition-all w-full font-medium"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-ink">Hero Description</label>
              <textarea 
                rows={3}
                value={landingHeroDescription} 
                onChange={(e) => setLandingHeroDescription(e.target.value)}
                className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none focus:border-forest/40 focus:bg-white transition-all w-full font-medium resize-none leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div>
                <label className="text-xs font-bold text-ink">Hero Showcase Image</label>
                <p className="text-[10px] text-slate mt-0.5">Upload a new image file to replace the hero cover.</p>
                <input 
                  type="file" 
                  accept="image/*,.svg,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setHeroFile(file);
                      setHeroPreview(URL.createObjectURL(file));
                    }
                  }}
                  className="text-xs text-slate border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none w-full mt-2"
                />
              </div>
              <div className="relative h-28 rounded-2xl overflow-hidden border border-charcoal/10 bg-slate-100 flex items-center justify-center">
                {heroPreview || landingHeroImage ? (
                  <img 
                    src={heroPreview || mediaUrl(landingHeroImage)} 
                    alt="Hero Preview" 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[10px] text-slate">No Image Uploaded</span>
                )}
              </div>
            </div>

            <button
              onClick={handleSaveHeroSettings}
              disabled={saving}
              className="bg-forest hover:bg-emerald-800 text-cream px-5 py-3 rounded-2xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] disabled:opacity-50 mt-2 cursor-pointer w-max"
            >
              {saving ? "Saving..." : "Save Hero Settings"}
            </button>
          </div>
        </div>

        {/* 2. App Promo Section Management */}
        <div className="bg-white border border-charcoal/5 rounded-3xl p-6 shadow-sm flex flex-col gap-4">
          <div>
            <h3 className="font-display font-extrabold text-base text-black">Download App Promo Settings</h3>
            <p className="text-[10px] text-slate mt-0.5">Customize the headings, store URL, and QR code image for app downloads.</p>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-ink">Promo Header Title</label>
              <input 
                type="text" 
                value={landingAppTitle} 
                onChange={(e) => setLandingAppTitle(e.target.value)}
                className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none focus:border-forest/40 focus:bg-white transition-all w-full font-medium"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-ink">Promo Description</label>
              <textarea 
                rows={3}
                value={landingAppDescription} 
                onChange={(e) => setLandingAppDescription(e.target.value)}
                className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none focus:border-forest/40 focus:bg-white transition-all w-full font-medium resize-none leading-relaxed"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-ink">App Download / Register Link</label>
              <input 
                type="text" 
                value={landingAppDownloadUrl} 
                onChange={(e) => setLandingAppDownloadUrl(e.target.value)}
                className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none focus:border-forest/40 focus:bg-white transition-all w-full font-medium"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div>
                <label className="text-xs font-bold text-ink">App Store QR Image</label>
                <p className="text-[10px] text-slate mt-0.5">Upload a custom QR code (leaves blank to use standard vector SVG QR).</p>
                <input 
                  type="file" 
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setQrFile(file);
                      setQrPreview(URL.createObjectURL(file));
                    }
                  }}
                  className="text-xs text-slate border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none w-full mt-2"
                />
              </div>
              <div className="relative h-28 rounded-2xl overflow-hidden border border-charcoal/10 bg-slate-100 flex items-center justify-center p-2">
                {qrPreview || landingAppQrImage ? (
                  <img 
                    src={qrPreview || mediaUrl(landingAppQrImage)} 
                    alt="QR Preview" 
                    className="h-full object-contain"
                  />
                ) : (
                  <span className="text-[10px] text-slate">Using Default Vector SVG QR</span>
                )}
              </div>
            </div>

            <button
              onClick={handleSaveAppPromoSettings}
              disabled={saving}
              className="bg-forest hover:bg-emerald-800 text-cream px-5 py-3 rounded-2xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] disabled:opacity-50 mt-2 cursor-pointer w-max"
            >
              {saving ? "Saving..." : "Save App Promo"}
            </button>
          </div>
        </div>

        {/* 3. Platform Feature Cards Management */}
        <div className="bg-white border border-charcoal/5 rounded-3xl p-6 shadow-sm flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-display font-extrabold text-base text-black">Feature Cards Manager</h3>
              <p className="text-[10px] text-slate mt-0.5">Add, edit, or remove the highlights/features cards from the landing page.</p>
            </div>
            <button
              onClick={() => setEditingFeature({ title: "", description: "", icon: "CheckCircle2" })}
              className="bg-forest hover:bg-emerald-800 text-cream px-4 py-2 rounded-xl text-xs font-bold font-display shadow-sm flex items-center gap-1 cursor-pointer active:scale-95 transition-all"
            >
              <Sliders size={12} />
              <span>Add Card</span>
            </button>
          </div>

          {editingFeature && (
            <div className="p-5 border border-forest/10 bg-emerald-50/10 rounded-2xl flex flex-col gap-4">
              <div className="flex justify-between items-center border-b border-charcoal/5 pb-2">
                <span className="text-xs font-bold text-ink font-display">
                  {editingFeature.id ? "Edit Feature Card" : "New Feature Card"}
                </span>
                <button 
                  onClick={() => setEditingFeature(null)}
                  className="text-[10px] text-slate hover:text-charcoal font-bold"
                >
                  Cancel
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Card Title</label>
                <input 
                  type="text"
                  value={editingFeature.title}
                  onChange={(e) => setEditingFeature({ ...editingFeature, title: e.target.value })}
                  placeholder="e.g. Verified Listings"
                  className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-white focus:outline-none focus:border-forest/40 transition-all w-full font-medium"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Card Description</label>
                <textarea 
                  rows={2}
                  value={editingFeature.description}
                  onChange={(e) => setEditingFeature({ ...editingFeature, description: e.target.value })}
                  placeholder="Summarize this platform service..."
                  className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-white focus:outline-none focus:border-forest/40 transition-all w-full font-medium resize-none leading-relaxed"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Display Icon</label>
                <select
                  value={editingFeature.icon}
                  onChange={(e) => setEditingFeature({ ...editingFeature, icon: e.target.value })}
                  className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-white focus:outline-none focus:border-forest/40 transition-all w-full font-bold"
                >
                  <option value="CheckCircle2">CheckCircle (Verified Listings)</option>
                  <option value="Map">Map (Location & Districts)</option>
                  <option value="Shield">Shield (Direct Inquiry Trust)</option>
                  <option value="Star">Star (Premium Badge)</option>
                  <option value="Building2">Building (Real Estate)</option>
                  <option value="Smartphone">Smartphone (Mobile App)</option>
                </select>
              </div>

              <button
                onClick={handleSaveFeature}
                disabled={saving}
                className="bg-forest hover:bg-emerald-800 text-cream px-5 py-2.5 rounded-xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] cursor-pointer w-max"
              >
                Save Card Content
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
            {landingFeatures.map((feat) => (
              <div key={feat.id} className="bg-slate-50/50 border border-charcoal/5 rounded-2xl p-4 flex flex-col justify-between gap-3 text-left">
                <div className="flex flex-col gap-2">
                  <div className="text-[10px] font-bold text-gold flex items-center gap-1 uppercase tracking-wider">
                    <span>Icon: {feat.icon}</span>
                  </div>
                  <h4 className="font-display font-extrabold text-sm text-ink leading-tight">{feat.title}</h4>
                  <p className="text-[10px] text-slate leading-relaxed font-medium line-clamp-3">{feat.description}</p>
                </div>
                <div className="flex gap-2.5 border-t border-charcoal/5 pt-3 mt-1">
                  <button
                    onClick={() => setEditingFeature(feat)}
                    className="text-[10px] font-bold text-forest hover:text-emerald-800 transition-colors flex items-center gap-0.5 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteFeature(feat.id)}
                    className="text-[10px] font-bold text-rose-600 hover:text-rose-800 transition-colors flex items-center gap-0.5 ml-auto cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  function renderInterstitialTab() {
    if (!interstitialSettings) {
      return (
        <div className="bg-white border border-charcoal/5 rounded-3xl p-10 text-center shadow-sm">
          <div className="w-8 h-8 border-4 border-forest border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p className="text-xs text-slate font-bold">Loading share interstitial settings...</p>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-4 text-left">
        <div className="flex items-center gap-2 lg:hidden px-1">
          <button 
            onClick={() => {
              setActiveTab("menu");
              setInterstitialFile(null);
              setInterstitialPreview(null);
            }}
            className="p-1 hover:bg-slate-100 rounded-full transition-all text-slate cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft size={20} />
          </button>
          <h3 className="font-display font-bold text-sm text-ink">Back to Menu</h3>
        </div>

        <div className="bg-white border border-charcoal/5 rounded-3xl p-5 shadow-sm">
          <div className="mb-5">
            <h2 className="font-display font-extrabold text-base text-black">Share Interstitial Settings</h2>
            <p className="text-[10px] text-slate mt-0.5">Customize the mobile app redirect page displayed when non-logged-in users open property shared links.</p>
          </div>

          <form onSubmit={handleSaveInterstitialSettings} className="flex flex-col gap-4">
            
            {/* Logo Upload */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end border-b border-charcoal/5 pb-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Brand Logo Image</label>
                <p className="text-[10px] text-slate">Upload a transparent PNG/SVG logo to display at the top of the interstitial redirect screen.</p>
                <input 
                  type="file" 
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setInterstitialFile(file);
                      setInterstitialPreview(URL.createObjectURL(file));
                    }
                  }}
                  className="text-xs text-slate border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none w-full mt-1.5"
                />
              </div>
              <div className="h-24 rounded-2xl border border-charcoal/8 bg-[#FAF8F3] flex items-center justify-center p-4">
                {interstitialPreview || interstitialSettings.brand_logo_url ? (
                  <img 
                    src={interstitialPreview || mediaUrl(interstitialSettings.brand_logo_url)} 
                    alt="Logo Preview" 
                    className="h-full object-contain"
                  />
                ) : (
                  <span className="text-[10px] text-slate/60 font-bold">No Custom Logo Uploaded</span>
                )}
              </div>
            </div>

            {/* Brand Name & Tagline */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Brand Name</label>
                <input 
                  type="text"
                  required
                  value={interstitialSettings.brand_name}
                  onChange={(e) => setInterstitialSettings({ ...interstitialSettings, brand_name: e.target.value })}
                  placeholder="e.g. Kerala Realty"
                  className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-white focus:outline-none focus:border-forest/40 transition-all font-semibold font-display"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Tagline / Subtitle</label>
                <input 
                  type="text"
                  required
                  value={interstitialSettings.tagline}
                  onChange={(e) => setInterstitialSettings({ ...interstitialSettings, tagline: e.target.value })}
                  placeholder="e.g. Your trusted property partner in Kerala"
                  className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-white focus:outline-none focus:border-forest/40 transition-all font-semibold font-display"
                />
              </div>
            </div>

            {/* Illustration Upload */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end border-b border-charcoal/5 pb-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Center Illustration Graphic</label>
                <p className="text-[10px] text-slate">Upload a custom illustration image to display in the center of the mobile redirect landing screen.</p>
                <input 
                  type="file" 
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setIllustrationFile(file);
                      setIllustrationPreview(URL.createObjectURL(file));
                    }
                  }}
                  className="text-xs text-slate border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none w-full mt-1.5"
                />
              </div>
              <div className="h-24 rounded-2xl border border-charcoal/8 bg-[#FAF8F3] flex items-center justify-center p-4">
                {illustrationPreview || interstitialSettings.illustration_url ? (
                  <img 
                    src={illustrationPreview || mediaUrl(interstitialSettings.illustration_url)} 
                    alt="Illustration Preview" 
                    className="h-full object-contain rounded"
                  />
                ) : (
                  <span className="text-[10px] text-slate/60 font-bold">Using Default Vector Icon</span>
                )}
              </div>
            </div>

            {/* Page Background Image Upload */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end border-b border-charcoal/5 pb-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Page Background Image</label>
                <p className="text-[10px] text-slate">Upload a cover background image for the app install/redirect page.</p>
                <input 
                  type="file" 
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setInterstitialBgFile(file);
                      setInterstitialBgPreview(URL.createObjectURL(file));
                    }
                  }}
                  className="text-xs text-slate border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none w-full mt-1.5"
                />
              </div>
              <div className="h-24 rounded-2xl border border-charcoal/8 bg-[#FAF8F3] flex items-center justify-center p-4">
                {interstitialBgPreview || interstitialSettings.background_image_url ? (
                  <img 
                    src={interstitialBgPreview || mediaUrl(interstitialSettings.background_image_url)} 
                    alt="Background Preview" 
                    className="h-full object-contain rounded"
                  />
                ) : (
                  <span className="text-[10px] text-slate/60 font-bold">Using Default Background</span>
                )}
              </div>
            </div>

            {/* Quote Description & Button Text */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Main Description Quote</label>
                <input 
                  type="text"
                  required
                  value={interstitialSettings.description_quote}
                  onChange={(e) => setInterstitialSettings({ ...interstitialSettings, description_quote: e.target.value })}
                  placeholder="e.g. The best way to buy, sell and rent properties in Kerala."
                  className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-white focus:outline-none focus:border-forest/40 transition-all font-semibold font-display"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Download CTA Button Text</label>
                <input 
                  type="text"
                  required
                  value={interstitialSettings.button_text}
                  onChange={(e) => setInterstitialSettings({ ...interstitialSettings, button_text: e.target.value })}
                  placeholder="e.g. Download the App to continue"
                  className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-white focus:outline-none focus:border-forest/40 transition-all font-semibold font-display"
                />
              </div>
            </div>

            {/* Store Links */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Google Play Store Download URL</label>
                <input 
                  type="url"
                  required
                  value={interstitialSettings.google_play_url}
                  onChange={(e) => setInterstitialSettings({ ...interstitialSettings, google_play_url: e.target.value })}
                  placeholder="https://play.google.com/store/apps/details?id=..."
                  className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-white focus:outline-none focus:border-forest/40 transition-all font-medium font-display"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Apple App Store Download URL</label>
                <input 
                  type="url"
                  required
                  value={interstitialSettings.app_store_url}
                  onChange={(e) => setInterstitialSettings({ ...interstitialSettings, app_store_url: e.target.value })}
                  placeholder="https://apps.apple.com/us/app/..."
                  className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-white focus:outline-none focus:border-forest/40 transition-all font-medium font-display"
                />
              </div>
            </div>

            {/* Trust Badges: Safe & Secure */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-charcoal/5 pt-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Footer Trust Text</label>
                <input 
                  type="text"
                  required
                  value={interstitialSettings.trust_text}
                  onChange={(e) => setInterstitialSettings({ ...interstitialSettings, trust_text: e.target.value })}
                  placeholder="e.g. Secure. Trusted. Reliable."
                  className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-white focus:outline-none focus:border-forest/40 transition-all font-semibold font-display"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="bg-forest hover:bg-emerald-800 text-cream px-6 py-3.5 rounded-2xl text-xs font-black tracking-wide font-display shadow-md transition-all active:scale-[0.98] disabled:opacity-50 mt-4 cursor-pointer w-max"
            >
              {saving ? "Saving Changes..." : "Save Interstitial Settings"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  function renderDatabaseTab() {
    const handleExport = async () => {
      setSaving(true);
      try {
        const token = localStorage.getItem("kerala_realty_admin_token") || "";
        const apiUrl = getApiUrl();
        
        const response = await fetch(`${apiUrl}/api/admin/database/export`, {
          method: "GET",
          headers: {
            "x-admin-auth": token
          }
        });
        
        if (!response.ok) {
          throw new Error("Failed to download database export file.");
        }
        
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        
        const disposition = response.headers.get("content-disposition");
        let filename = "realestate_backup.sql";
        if (disposition && disposition.indexOf("filename=") !== -1) {
          const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
          const matches = filenameRegex.exec(disposition);
          if (matches != null && matches[1]) {
            filename = matches[1].replace(/['"]/g, "");
          }
        }
        
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      } catch (err: any) {
        alert(err.message || "Failed to export live database");
      } finally {
        setSaving(false);
      }
    };

    return (
      <div className="flex flex-col gap-4 text-left">
        <div className="flex items-center gap-2 lg:hidden px-1">
          <button 
            onClick={() => setActiveTab("menu")}
            className="p-1 hover:bg-slate-100 rounded-full transition-all text-slate cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft size={20} />
          </button>
          <h3 className="font-display font-bold text-sm text-ink">Back to Menu</h3>
        </div>

        <div className="bg-white border border-charcoal/5 rounded-3xl p-6 shadow-sm flex flex-col gap-4">
          <div>
            <h2 className="font-display font-extrabold text-base text-black">Database Backup & Export</h2>
            <p className="text-[10px] text-slate mt-0.5">Generate and download a complete, updated SQL dump file of your active MySQL database.</p>
          </div>

          <div className="p-4 bg-emerald-50 border border-emerald-500/10 rounded-2xl text-emerald-800 text-xs leading-relaxed flex flex-col gap-2 font-display">
            <span className="font-bold flex items-center gap-1">
              💾 Safe & Non-Destructive Backup
            </span>
            <span>
              This export connects directly to the running database instance, performs a complete read-only data dump, and prepares it for download as a clean standard SQL script. This operation will NOT modify or disrupt any live properties or registered user profiles.
            </span>
          </div>

          <button
            onClick={handleExport}
            disabled={saving}
            className="w-full mt-2 py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {saving ? "Generating SQL Dump File..." : "Download Live SQL Backup"}
          </button>
        </div>
      </div>
    );
  }

  function renderBrandLogosCard() {
    return (
      <div className="bg-white border border-charcoal/5 rounded-3xl p-5 sm:p-6 shadow-sm text-left">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-charcoal/5">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                <Image size={18} />
              </div>
              <h2 className="font-display font-extrabold text-base text-black">Website & App Brand Logos</h2>
            </div>
            <p className="text-[11px] text-slate mt-1">
              Upload brand logos stored directly in the database. Dynamic responsive routing serves desktop logo for screens &ge;1000px and app screen logo for screens &lt;1000px.
            </p>
          </div>

          {/* Contrast background toggle */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl self-start sm:self-auto">
            <span className="text-[9px] font-bold text-slate uppercase px-1.5">Canvas:</span>
            <button
              type="button"
              onClick={() => setLogoPreviewBg("checker")}
              className={`px-2 py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer ${logoPreviewBg === "checker" ? "bg-white text-ink shadow-xs" : "text-slate hover:text-ink"}`}
            >
              Checker
            </button>
            <button
              type="button"
              onClick={() => setLogoPreviewBg("light")}
              className={`px-2 py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer ${logoPreviewBg === "light" ? "bg-white text-ink shadow-xs" : "text-slate hover:text-ink"}`}
            >
              Light
            </button>
            <button
              type="button"
              onClick={() => setLogoPreviewBg("dark")}
              className={`px-2 py-1 text-[10px] font-bold rounded-lg transition-all cursor-pointer ${logoPreviewBg === "dark" ? "bg-slate-900 text-white shadow-xs" : "text-slate hover:text-ink"}`}
            >
              Dark
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">
          {/* DESKTOP LOGO CARD (>= 1000px) */}
          <div className="flex flex-col justify-between bg-slate-50/80 border border-charcoal/10 rounded-2xl p-4 sm:p-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Monitor size={16} className="text-emerald-700" />
                  <h3 className="font-display font-bold text-sm text-ink">Desktop Screen Logo</h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                  Width ≥ 1000px
                </span>
              </div>
              <p className="text-[10px] text-slate mb-3 leading-relaxed">
                Rendered on the desktop header navigation bar, desktop footer, wide screens, and tablet landscape displays.
              </p>

              {/* Preview Container */}
              <div 
                className={`relative h-28 rounded-xl border border-charcoal/10 flex items-center justify-center p-3 mb-3 overflow-hidden ${
                  logoPreviewBg === "checker" 
                    ? "bg-[linear-gradient(45deg,#f1f5f9_25%,transparent_25%),linear-gradient(-45deg,#f1f5f9_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f1f5f9_75%),linear-gradient(-45deg,transparent_75%,#f1f5f9_75%)] bg-[size:16px_16px] bg-[position:0_0,0_8px,8px_-8px,-8px_0] bg-white" 
                    : logoPreviewBg === "dark" 
                    ? "bg-slate-900" 
                    : "bg-white"
                }`}
              >
                <img 
                  src={mediaUrl(desktopLogoPreview || currentDesktopLogo)} 
                  alt="Desktop Logo Preview" 
                  className="max-h-20 max-w-[85%] object-contain drop-shadow-xs transition-all"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = "/brand_logo-web.png";
                  }}
                />
                <span className="absolute bottom-1.5 right-2 text-[9px] font-bold px-1.5 py-0.5 rounded bg-black/60 text-white backdrop-blur-xs">
                  {desktopLogoPreview ? "Previewing New" : currentDesktopLogo.startsWith("/uploads") ? "Database File" : "Default Asset"}
                </span>
              </div>

              {/* File Input */}
              <div className="flex flex-col gap-1.5 mb-3">
                <label className="text-[11px] font-bold text-ink">Choose Desktop Logo Image</label>
                <input 
                  type="file" 
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setDesktopLogoFile(file);
                      setDesktopLogoPreview(URL.createObjectURL(file));
                    }
                  }}
                  className="text-xs text-slate border border-charcoal/10 p-2 rounded-xl bg-white focus:outline-none w-full"
                />
                <p className="text-[9.5px] text-slate/70">Recommended: PNG / SVG with transparent background (Ratio ~3:1 or 4:1).</p>
              </div>
            </div>

            <div className="flex items-center gap-2 mt-2 pt-3 border-t border-charcoal/5">
              <button
                type="button"
                onClick={handleUploadDesktopLogo}
                disabled={savingDesktopLogo || !desktopLogoFile}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold font-display shadow-xs transition-all active:scale-[0.98] disabled:bg-slate/30 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload size={13} />
                <span>{savingDesktopLogo ? "Saving to DB..." : "Update Desktop Logo"}</span>
              </button>

              {currentDesktopLogo !== "/brand_logo-web.png" && (
                <button
                  type="button"
                  onClick={handleResetDesktopLogo}
                  disabled={savingDesktopLogo}
                  title="Reset to default logo"
                  className="p-2.5 bg-slate-200 hover:bg-slate-300 text-charcoal rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  <RotateCcw size={14} />
                </button>
              )}
            </div>
          </div>

          {/* APP SCREEN LOGO CARD (< 1000px) */}
          <div className="flex flex-col justify-between bg-slate-50/80 border border-charcoal/10 rounded-2xl p-4 sm:p-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Smartphone size={16} className="text-purple-600" />
                  <h3 className="font-display font-bold text-sm text-ink">App Screen Logo</h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider bg-purple-100 text-purple-800">
                  Width &lt; 1000px
                </span>
              </div>
              <p className="text-[10px] text-slate mb-3 leading-relaxed">
                Rendered on the mobile header navigation, login page backdrop, smartphone app views, and APK wrappers.
              </p>

              {/* Preview Container */}
              <div 
                className={`relative h-28 rounded-xl border border-charcoal/10 flex items-center justify-center p-3 mb-3 overflow-hidden ${
                  logoPreviewBg === "checker" 
                    ? "bg-[linear-gradient(45deg,#f1f5f9_25%,transparent_25%),linear-gradient(-45deg,#f1f5f9_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f1f5f9_75%),linear-gradient(-45deg,transparent_75%,#f1f5f9_75%)] bg-[size:16px_16px] bg-[position:0_0,0_8px,8px_-8px,-8px_0] bg-white" 
                    : logoPreviewBg === "dark" 
                    ? "bg-slate-900" 
                    : "bg-white"
                }`}
              >
                <img 
                  src={mediaUrl(mobileLogoPreview || currentMobileLogo)} 
                  alt="App Logo Preview" 
                  className="max-h-20 max-w-[85%] object-contain drop-shadow-xs transition-all"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = "/brand_logo.png";
                  }}
                />
                <span className="absolute bottom-1.5 right-2 text-[9px] font-bold px-1.5 py-0.5 rounded bg-black/60 text-white backdrop-blur-xs">
                  {mobileLogoPreview ? "Previewing New" : currentMobileLogo.startsWith("/uploads") ? "Database File" : "Default Asset"}
                </span>
              </div>

              {/* File Input */}
              <div className="flex flex-col gap-1.5 mb-3">
                <label className="text-[11px] font-bold text-ink">Choose App Screen Logo Image</label>
                <input 
                  type="file" 
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setMobileLogoFile(file);
                      setMobileLogoPreview(URL.createObjectURL(file));
                    }
                  }}
                  className="text-xs text-slate border border-charcoal/10 p-2 rounded-xl bg-white focus:outline-none w-full"
                />
                <p className="text-[9.5px] text-slate/70">Recommended: PNG / SVG with transparent background (Ratio ~1:1 or 2:1).</p>
              </div>
            </div>

            <div className="flex items-center gap-2 mt-2 pt-3 border-t border-charcoal/5">
              <button
                type="button"
                onClick={handleUploadMobileLogo}
                disabled={savingMobileLogo || !mobileLogoFile}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold font-display shadow-xs transition-all active:scale-[0.98] disabled:bg-slate/30 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload size={13} />
                <span>{savingMobileLogo ? "Saving to DB..." : "Update App Screen Logo"}</span>
              </button>

              {currentMobileLogo !== "/brand_logo.png" && (
                <button
                  type="button"
                  onClick={handleResetMobileLogo}
                  disabled={savingMobileLogo}
                  title="Reset to default logo"
                  className="p-2.5 bg-slate-200 hover:bg-slate-300 text-charcoal rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  <RotateCcw size={14} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Property Loading Icon Section */}
        <div className="mt-6 bg-slate-50 border border-charcoal/5 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-charcoal/5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-100/70 text-emerald-800 flex items-center justify-center shrink-0">
                <Sparkles size={16} />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-ink">Property Loading Icon</h4>
                <p className="text-[10px] text-slate font-medium">
                  Displays placeholder animation while property images load across Home, Search, and Property Details pages.
                </p>
              </div>
            </div>
            {currentPropertyLoadingIcon !== "/images/property_img.svg" && (
              <button
                type="button"
                onClick={handleResetPropertyLoadingIcon}
                disabled={savingPropertyLoadingIcon}
                className="px-2.5 py-1 text-[10px] font-bold text-slate hover:text-ink bg-white border border-charcoal/10 rounded-lg shadow-2xs hover:bg-slate-50 transition cursor-pointer flex items-center gap-1 self-start sm:self-auto"
              >
                <RotateCcw size={12} />
                <span>Reset to Default</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            {/* Live Interactive Property Card Preview */}
            <div className="md:col-span-5 flex flex-col items-center">
              <span className="text-[10px] font-bold text-slate/70 mb-1.5 uppercase tracking-wider">Preview in Property Card</span>
              <div className="relative aspect-[4/3] w-full max-w-[260px] rounded-2xl overflow-hidden bg-slate-100 border border-charcoal/10 shadow-xs flex flex-col items-center justify-center p-4">
                <img
                  src={mediaUrl(propertyLoadingIconPreview || currentPropertyLoadingIcon)}
                  alt="Property Loading Icon Preview"
                  className="w-14 h-14 object-contain drop-shadow-xs"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = "/images/property_img.svg";
                  }}
                />
                <span className="text-[10px] text-slate/60 font-semibold mt-2.5">
                  Loading property photo...
                </span>
                <span className="absolute bottom-2 right-2 text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-black/60 text-white backdrop-blur-xs">
                  {propertyLoadingIconPreview ? "New Preview" : currentPropertyLoadingIcon === "/images/property_img.svg" ? "images/property_img.svg" : "Custom Upload"}
                </span>
              </div>
            </div>

            {/* Upload Controls */}
            <div className="md:col-span-7 flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold text-ink">Upload Custom Loading Icon</label>
                <input
                  type="file"
                  accept="image/svg+xml,image/png,image/gif,image/webp,image/jpeg"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setPropertyLoadingIconFile(file);
                      setPropertyLoadingIconPreview(URL.createObjectURL(file));
                    }
                  }}
                  className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-[11px] file:font-bold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 text-slate cursor-pointer"
                />
                <p className="text-[9.5px] text-slate/70">
                  Recommended: SVG (animated or static), GIF, or transparent PNG. Default is <code className="font-mono text-emerald-800 bg-emerald-50 px-1 py-0.5 rounded">images/property_img.svg</code>.
                </p>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleUploadPropertyLoadingIcon}
                  disabled={savingPropertyLoadingIcon || !propertyLoadingIconFile}
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold font-display shadow-xs transition-all active:scale-[0.98] disabled:bg-slate/30 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload size={13} />
                  <span>{savingPropertyLoadingIcon ? "Saving to Database..." : "Update Property Loading Icon"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  function renderLogosTab() {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2 lg:hidden px-1">
          <button 
            onClick={() => setActiveTab("menu")}
            className="p-1 hover:bg-slate-100 rounded-full transition-all text-slate cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft size={20} />
          </button>
          <h3 className="font-display font-bold text-sm text-ink">Back to Menu</h3>
        </div>

        {renderBrandLogosCard()}
      </div>
    );
  }

  function renderMobileWelcomeBannerCard() {
    const isVideo = isVideoBanner(welcomeBannerPreview || currentBanner);

    return (
      <div className="bg-white border border-charcoal/5 rounded-3xl p-5 sm:p-6 shadow-sm text-left flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal/5 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shadow-xs shrink-0">
              <Smartphone size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-extrabold text-base text-black">Mobile Welcome Banner</h2>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  enableWelcomeBanner ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                }`}>
                  {enableWelcomeBanner ? "Active on Home" : "Hidden"}
                </span>
              </div>
              <p className="text-[10px] text-slate mt-0.5">
                Upload a cover image/video, edit the title & description displayed above Top Locations on the mobile welcome page.
              </p>
            </div>
          </div>

          {/* Enable / Disable Switch Toggle Button */}
          <div className="flex items-center gap-3 bg-slate-50 border border-charcoal/10 px-3.5 py-2 rounded-2xl shrink-0 self-start sm:self-auto">
            <span className="text-xs font-bold text-ink">Visibility:</span>
            <button
              type="button"
              onClick={handleToggleWelcomeBanner}
              disabled={togglingWelcomeBanner}
              className={`px-3.5 py-1.5 rounded-xl text-[11px] font-bold font-display cursor-pointer transition-all flex items-center gap-1.5 ${
                enableWelcomeBanner 
                  ? "bg-emerald-600 text-white shadow-xs hover:bg-emerald-500" 
                  : "bg-slate-200 text-slate-700 hover:bg-slate-300"
              }`}
            >
              {togglingWelcomeBanner ? (
                <>
                  <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  <span>Updating...</span>
                </>
              ) : enableWelcomeBanner ? (
                <>
                  <CheckCircle2 size={13} />
                  <span>Enabled</span>
                </>
              ) : (
                <>
                  <EyeOff size={13} />
                  <span>Disabled</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Mobile Banner Preview */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-slate uppercase tracking-wider">
              Live Mobile Preview (Exact mobile view)
            </span>
            <span className="text-[9px] font-bold text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-full">
              Real-time
            </span>
          </div>

          <div className="w-full max-w-md mx-auto bg-slate-50/80 p-3 sm:p-4 rounded-2xl border border-charcoal/10">
            <div className="relative h-[11rem] rounded-2xl overflow-hidden border border-charcoal/5 shadow-sm bg-slate-100 flex items-center">
              {isVideo ? (
                <video 
                  src={welcomeBannerPreview || mediaUrl(currentBanner)} 
                  autoPlay 
                  loop 
                  muted 
                  playsInline 
                  className="absolute inset-0 w-full h-full object-cover brightness-[0.7]"
                />
              ) : (
                <img 
                  src={welcomeBannerPreview || mediaUrl(currentBanner)} 
                  alt="Welcome Banner Preview" 
                  className="absolute inset-0 w-full h-full object-cover brightness-[0.7]"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = "/kerala_house_banner.jpg";
                  }}
                />
              )}
              <div className="absolute inset-0 flex flex-col justify-end p-5 bg-gradient-to-t from-black/80 via-black/30 to-transparent">
                <h3 className="font-display font-extrabold text-[15px] text-white leading-tight">
                  {welcomeBannerTitle || "Find homes, villas, lands & escapes"}
                </h3>
                <p className="text-white/80 text-[10px] mt-1 leading-snug">
                  {welcomeBannerSubtitle || "Discover unique properties that match your lifestyle."}
                </p>
              </div>
            </div>
            {!enableWelcomeBanner && (
              <div className="mt-2 text-center">
                <span className="text-[10px] text-rose-600 font-bold bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg inline-block">
                  ✕ Banner is currently Disabled — it will not be shown on the mobile welcome page.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Form Inputs */}
        <form onSubmit={handleSaveWelcomeBanner} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">
              Upload Cover Image / Video
            </label>
            <p className="text-[10px] text-slate">
              Supports SVG, PNG, JPG, JPEG, WebP, MP4, WebM. Recommended: 800x400 or 16:9 ratio.
            </p>
            <input 
              type="file" 
              accept="image/*,video/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setWelcomeBannerFile(file);
                  setWelcomeBannerPreview(URL.createObjectURL(file));
                }
              }}
              className="text-xs text-slate border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none w-full"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">Banner Title</label>
            <input 
              type="text"
              required
              value={welcomeBannerTitle}
              onChange={(e) => setWelcomeBannerTitle(e.target.value)}
              placeholder="e.g. Find homes, villas, lands & escapes"
              className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none focus:border-forest/40 focus:bg-white transition-all w-full font-semibold font-display"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">Banner Subtitle / Description</label>
            <textarea 
              rows={2}
              required
              value={welcomeBannerSubtitle}
              onChange={(e) => setWelcomeBannerSubtitle(e.target.value)}
              placeholder="e.g. Discover unique properties that match your lifestyle."
              className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none focus:border-forest/40 focus:bg-white transition-all w-full font-semibold"
            />
          </div>

          {welcomeBannerMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>{welcomeBannerMessage}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <button
              type="submit"
              disabled={savingWelcomeBanner}
              className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] disabled:bg-slate/30 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer text-center"
            >
              <Upload size={14} />
              <span>{savingWelcomeBanner ? "Saving..." : "Save Welcome Banner"}</span>
            </button>

            <button
              type="button"
              onClick={handleResetWelcomeBanner}
              disabled={savingWelcomeBanner}
              title="Reset banner image, title and description to defaults"
              className="px-4 py-3 bg-slate-100 text-charcoal hover:bg-slate-200 rounded-2xl text-xs font-bold font-display transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw size={14} />
              <span>Reset to Default</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  function renderPcWelcomeBannerCard() {
    const isVideo = homeHeroBannerFile
      ? homeHeroBannerFile.type.startsWith("video/")
      : isVideoBanner(currentHomeHeroBanner);
    const previewSrc = homeHeroBannerPreview || mediaUrl(currentHomeHeroBanner || "/images/home-hero.png");

    return (
      <div className="bg-white border border-charcoal/5 rounded-3xl p-5 sm:p-6 shadow-sm text-left flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal/5 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center shadow-xs shrink-0">
              <Monitor size={20} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display font-extrabold text-base text-black">Welcome PC Banner</h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/70">
                  Big Screen ≥ 1000px
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  enableHomeHeroBanner ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                }`}>
                  {enableHomeHeroBanner ? "Active on Home" : "Hidden"}
                </span>
              </div>
              <p className="text-[10px] text-slate mt-0.5">
                Upload the desktop banner image/video displayed on the home page for screens 1000px and wider.
              </p>
            </div>
          </div>

          {/* Enable / Disable Switch Toggle Button */}
          <div className="flex items-center gap-3 bg-slate-50 border border-charcoal/10 px-3.5 py-2 rounded-2xl shrink-0 self-start sm:self-auto">
            <span className="text-xs font-bold text-ink">Visibility:</span>
            <button
              type="button"
              onClick={handleToggleHomeHeroBanner}
              disabled={togglingHomeHeroBanner}
              className={`px-3.5 py-1.5 rounded-xl text-[11px] font-bold font-display cursor-pointer transition-all flex items-center gap-1.5 ${
                enableHomeHeroBanner
                  ? "bg-emerald-600 text-white shadow-xs hover:bg-emerald-500"
                  : "bg-slate-200 text-slate-700 hover:bg-slate-300"
              }`}
            >
              {togglingHomeHeroBanner ? (
                <>
                  <div className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  <span>Updating...</span>
                </>
              ) : enableHomeHeroBanner ? (
                <>
                  <CheckCircle2 size={13} />
                  <span>Enabled</span>
                </>
              ) : (
                <>
                  <EyeOff size={13} />
                  <span>Disabled</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live PC Banner Preview */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-slate uppercase tracking-wider">
              Live PC Preview (Desktop ≥ 1000px Home Page)
            </span>
            <span className="text-[9px] font-bold text-blue-800 bg-blue-100/80 px-2 py-0.5 rounded-full">
              Real-time
            </span>
          </div>

          <div className="w-full bg-slate-50/80 p-3 sm:p-4 rounded-2xl border border-charcoal/10">
            <div className="w-full overflow-hidden rounded-2xl shadow-xs border border-gray-200/80 bg-white">
              {isVideo ? (
                <video
                  src={previewSrc}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-auto max-h-72 object-cover block"
                />
              ) : (
                <img
                  src={previewSrc}
                  alt="Welcome PC Banner Preview"
                  className="w-full h-auto max-h-72 object-cover block"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = "/images/home-hero.png";
                  }}
                />
              )}
            </div>
            {!enableHomeHeroBanner && (
              <div className="mt-2 text-center">
                <span className="text-[10px] text-rose-600 font-bold bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg inline-block">
                  ✕ Banner is currently Disabled — it will not be shown on the desktop home page.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Upload Form */}
        <form onSubmit={handleSaveHomeHeroBanner} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="pc-welcome-banner-file" className="text-xs font-bold text-ink">
              Upload PC Banner Image / Video
            </label>
            <p className="text-[10px] text-slate">
              Supports SVG, PNG, JPG, JPEG, WebP, MP4, WebM. Recommended: Wide desktop banner (e.g. 1600×400 or SVG).
            </p>
            <input
              key={homeHeroBannerInputKey}
              id="pc-welcome-banner-file"
              type="file"
              accept="image/*,video/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setHomeHeroBannerFile(file);
                  setHomeHeroBannerPreview(URL.createObjectURL(file));
                }
              }}
              className="text-xs text-slate border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none w-full"
            />
          </div>

          {homeHeroBannerMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>{homeHeroBannerMessage}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <button
              type="submit"
              disabled={savingHomeHeroBanner || !homeHeroBannerFile}
              className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] disabled:bg-slate/30 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer text-center"
            >
              <Upload size={14} />
              <span>{savingHomeHeroBanner ? "Saving..." : "Save Welcome PC Banner"}</span>
            </button>

            <button
              type="button"
              onClick={handleResetHomeHeroBanner}
              disabled={savingHomeHeroBanner}
              title="Reset desktop banner image to default"
              className="px-4 py-3 bg-slate-100 text-charcoal hover:bg-slate-200 rounded-2xl text-xs font-bold font-display transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw size={14} />
              <span>Reset to Default</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  function renderSiteTab() {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-2 lg:hidden px-1">
          <button 
            onClick={() => {
              setActiveTab("menu");
              setSelectedFile(null);
              setPreviewUrl(null);
            }}
            className="p-1 hover:bg-slate-100 rounded-full transition-all text-slate cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft size={20} />
          </button>
          <h3 className="font-display font-bold text-sm text-ink">Back to Menu</h3>
        </div>

        {/* 1. Mobile Welcome Banner (Find homes, villas, lands & escapes) */}
        {renderMobileWelcomeBannerCard()}

        {/* 2. Welcome PC Banner (Big Screen >= 1000px Home Hero Banner) */}
        {renderPcWelcomeBannerCard()}

        {/* 3. Mobile Top Locations Management */}
        {renderTopLocationsSection()}

        {/* 3. Brand Logos Management Section */}
        {renderBrandLogosCard()}

        {/* Facebook Page Auto-Post Integration Card */}
        <div className="bg-white border border-charcoal/5 rounded-3xl p-5 shadow-sm text-left">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#1877F2] text-white flex items-center justify-center shadow-xs">
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display font-extrabold text-base text-black">Facebook Page Auto-Post Integration</h2>
                  <span className="text-[10px] bg-blue-100 text-[#1877F2] font-bold px-2 py-0.5 rounded-full">1-Click Auto Post</span>
                </div>
                <p className="text-[10px] text-slate mt-0.5">Publish listings and photos directly to your Facebook Page with one click without logging in.</p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveFacebookConfig} className="space-y-4">
            <div>
              <label className="text-[11px] font-bold text-slate uppercase tracking-wider block mb-1">
                Facebook Page ID
              </label>
              <input
                type="text"
                value={fbPageId}
                onChange={(e) => setFbPageId(e.target.value)}
                placeholder="e.g. 1385544157967865"
                className="w-full px-3.5 py-2.5 rounded-xl border border-charcoal/10 text-xs font-semibold focus:outline-emerald-500"
                required
              />
              <p className="text-[10px] text-slate-400 mt-1">Your AiraProperties Facebook Page ID</p>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate uppercase tracking-wider block mb-1">
                Page Access Token
              </label>
              <textarea
                rows={3}
                value={fbAccessToken}
                onChange={(e) => setFbAccessToken(e.target.value)}
                placeholder="Leave blank to use the system environment token, or paste an updated Page Access Token here"
                className="w-full px-3.5 py-2.5 rounded-xl border border-charcoal/10 text-xs font-mono focus:outline-emerald-500"
              />
              <p className="text-[10px] text-slate-400 mt-1">Requires pages_manage_posts and pages_read_engagement permissions.</p>
            </div>

            {fbSaveMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>{fbSaveMessage}</span>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingFbConfig}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                {savingFbConfig ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Facebook Settings</span>
                )}
              </button>
            </div>
          </form>
        </div>

        <div className="bg-white border border-charcoal/5 rounded-3xl p-5 shadow-sm text-left">
          <div className="mb-4">
            <h2 className="font-display font-extrabold text-base text-black">Site Graphic Assets</h2>
            <p className="text-[10px] text-slate mt-0.5">Customize website background graphics and loading screen.</p>
          </div>

          <div>
            {/* Live Loading Screen Preview */}
            <div className="mb-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold text-slate uppercase tracking-wider">
                  Loading Screen Preview
                </span>
                <span className="text-[9px] font-bold text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-full">
                  Live preview
                </span>
              </div>
              {/* Mirrors the real loading screen: color on sides, uploaded BG image in center if set, logo on top */}
              <div
                className="relative h-48 rounded-2xl overflow-hidden border border-charcoal/10 shadow-inner flex justify-center items-center"
                style={{ backgroundColor: loadingBgColor }}
              >
                <div
                  className="h-full w-full max-w-sm flex items-center justify-center relative"
                  style={
                    (previewUrl || currentLoadingBanner)
                      ? { backgroundImage: `url(${previewUrl || mediaUrl(currentLoadingBanner)})`, backgroundSize: "cover", backgroundPosition: "center" }
                      : undefined
                  }
                >
                  <img
                    src={loadingLogoPreview || (currentLoadingLogo ? mediaUrl(currentLoadingLogo) : (currentDesktopLogo ? mediaUrl(currentDesktopLogo) : "/brand_logo.png"))}
                    alt="Loading logo preview"
                    className="w-48 max-h-16 object-contain select-none animate-pulse"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = "/brand_logo.png";
                    }}
                  />
                </div>
              </div>
              <p className="text-[10px] text-slate mt-1.5">
                Background color is active. Background image appears only if uploaded.
              </p>
            </div>

            {/* 1. Loading screen background color */}
            <div className="flex flex-col gap-2.5 pb-5 border-b border-charcoal/10">
              <div>
                <label htmlFor="loading-bg-color" className="text-xs font-bold text-ink">Loading Screen Background Color</label>
                <p className="text-[10px] text-slate mt-0.5">Fills the screen (and the whole screen if no Loading BG image is set).</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="loading-bg-color"
                  type="color"
                  value={loadingBgColor}
                  onChange={(e) => setLoadingBgColor(e.target.value.toUpperCase())}
                  className="h-11 w-14 shrink-0 cursor-pointer rounded-xl border border-charcoal/10 bg-white p-1"
                  aria-label="Pick loading screen background color"
                />
                <input
                  type="text"
                  value={loadingBgColor}
                  onChange={(e) => {
                    const v = e.target.value.trim();
                    setLoadingBgColor(v.startsWith("#") ? v : `#${v}`);
                  }}
                  maxLength={7}
                  spellCheck={false}
                  className="w-28 text-xs font-mono text-ink border border-charcoal/10 px-3 py-3 rounded-2xl bg-slate-50/50 focus:outline-none focus:border-emerald-500"
                  aria-label="Loading screen background color hex value"
                />
                <button
                  type="button"
                  onClick={() => handleSaveLoadingBgColor(loadingBgColor)}
                  disabled={savingLoadingColor || loadingBgColor === savedLoadingBgColor || !/^#[0-9a-fA-F]{6}$/.test(loadingBgColor)}
                  className="flex-1 py-3 bg-emerald-600 text-white hover:bg-emerald-500 rounded-2xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] disabled:bg-slate/30 disabled:cursor-not-allowed cursor-pointer"
                >
                  {savingLoadingColor ? "Saving..." : "Save Color"}
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveLoadingBgColor("")}
                  disabled={savingLoadingColor}
                  title="Reset to default navy (#0D2436)"
                  className="px-4 py-3 bg-slate-100 text-charcoal hover:bg-slate-200 rounded-2xl text-xs font-bold font-display transition-all active:scale-[0.98] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={14} />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {/* 2. Loading Screen Background Image */}
            <div className="flex flex-col gap-2.5 py-5 border-b border-charcoal/10">
              <div>
                <label className="text-xs font-bold text-ink">Loading BG Image (Optional)</label>
                <p className="text-[10px] text-slate mt-0.5">
                  {currentLoadingBanner ? "A custom background image is currently active." : "No background image is set. Only background color will be shown."} Supports SVG, PNG, JPG, JPEG, WebP.
                </p>
              </div>
              <input 
                type="file" 
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setSelectedFile(file);
                    setPreviewUrl(URL.createObjectURL(file));
                  }
                }}
                className="text-xs text-slate border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none w-full"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleUploadBanner}
                  disabled={saving || !selectedFile}
                  className="flex-1 py-3.5 bg-emerald-600 text-white hover:bg-emerald-500 rounded-2xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] disabled:bg-slate/30 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer text-center"
                >
                  <Upload size={14} />
                  <span>{saving ? "Saving..." : "Update Loading BG"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetBanner}
                  disabled={saving || (!currentLoadingBanner && !selectedFile)}
                  title="Remove loading background image"
                  className="px-4 py-3.5 bg-slate-100 text-charcoal hover:bg-slate-200 rounded-2xl text-xs font-bold font-display transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={14} />
                  <span>Remove Image</span>
                </button>
              </div>
            </div>

            {/* 3. Loading Screen Logo */}
            <div className="flex flex-col gap-2.5 pt-5">
              <div>
                <label htmlFor="loading-logo-file" className="text-xs font-bold text-ink">Loading Screen Logo</label>
                <p className="text-[10px] text-slate mt-0.5">
                  {currentLoadingLogo ? "A custom logo is set for the loading screen." : "Not set — the main site logo is shown."} PNG or SVG with transparent background works best.
                </p>
              </div>
              <input
                id="loading-logo-file"
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setLoadingLogoFile(file);
                    setLoadingLogoPreview(URL.createObjectURL(file));
                  }
                }}
                className="text-xs text-slate border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none w-full"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleUploadLoadingLogo}
                  disabled={savingLoadingLogo || !loadingLogoFile}
                  className="flex-1 py-3.5 bg-emerald-600 text-white hover:bg-emerald-500 rounded-2xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] disabled:bg-slate/30 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload size={14} />
                  <span>{savingLoadingLogo ? "Saving..." : "Update Loading Logo"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetLoadingLogo}
                  disabled={savingLoadingLogo || (!currentLoadingLogo && !loadingLogoFile)}
                  title="Use the main site logo on the loading screen"
                  className="px-4 py-3.5 bg-slate-100 text-charcoal hover:bg-slate-200 rounded-2xl text-xs font-bold font-display transition-all active:scale-[0.98] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={14} />
                  <span>Reset Logo</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Feature Flags & Controls */}
        <div className="bg-white border border-charcoal/5 rounded-3xl p-5 shadow-sm text-left">
          <div className="mb-4">
            <h2 className="font-display font-extrabold text-base text-black">Feature Flags & Toggle Controls</h2>
            <p className="text-[10px] text-slate mt-0.5">Toggle system features on or off dynamically.</p>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between bg-slate-50 border border-charcoal/5 p-4 rounded-2xl">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-bold text-ink">Desktop Hero Banner Visibility</span>
                <p className="text-[9.5px] text-slate leading-normal max-w-[340px]">
                  {enableHomeHeroBanner
                    ? "Hero banner is currently visible on the desktop homepage."
                    : "Hero banner is currently hidden on the desktop homepage."}
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleHomeHeroBanner}
                disabled={togglingHomeHeroBanner}
                className={`px-4 py-2 rounded-xl text-[10px] font-bold font-display cursor-pointer transition-all ${
                  enableHomeHeroBanner
                    ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                    : "bg-slate-100 text-slate hover:bg-slate-200"
                }`}
              >
                {enableHomeHeroBanner ? "Enabled" : "Disabled"}
              </button>
            </div>

            <div className="flex items-center justify-between bg-slate-50 border border-charcoal/5 p-4 rounded-2xl">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-bold text-ink">Schedule Tour / Visit Option</span>
                <p className="text-[9.5px] text-slate leading-normal max-w-[340px]">
                  When disabled, the "Schedule Visit" calendar booking option will be completely hidden from the public property details screen.
                </p>
              </div>
              
              <button
                onClick={handleToggleScheduleVisit}
                disabled={saving}
                className={`px-4 py-2 rounded-xl text-[10px] font-bold font-display cursor-pointer transition-all ${
                  enableScheduleVisit 
                    ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200" 
                    : "bg-slate-100 text-slate hover:bg-slate-200"
                }`}
              >
                {enableScheduleVisit ? "Enabled" : "Disabled"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  function renderTopLocationsSection() {
    return (
      <div className="flex flex-col gap-6">
        {/* Add Location Form Card */}
        <form onSubmit={handleAddLocation} className="bg-white border border-charcoal/5 rounded-3xl p-5 shadow-sm text-left flex flex-col gap-4">
          <div>
            <div className="flex items-center gap-2">
              <MapPin size={18} className="text-emerald-700" />
              <h2 className="font-display font-extrabold text-base text-black">Add New Top Location</h2>
            </div>
            <p className="text-[10px] text-slate mt-0.5">Upload a cover image and name a new popular location to show on the mobile welcome page.</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">Location Name (City / District)</label>
            <input 
              type="text"
              required
              value={newLocationName}
              onChange={(e) => setNewLocationName(e.target.value)}
              placeholder="e.g. Kozhikode, Bangalore, Wayanad"
              className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none focus:border-forest/40 focus:bg-white transition-all w-full font-semibold font-display"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">State Name</label>
            <select
              value={newLocationState}
              onChange={(e) => setNewLocationState(e.target.value)}
              className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none focus:border-forest/40 focus:bg-white transition-all w-full font-semibold font-display cursor-pointer"
            >
              {INDIAN_STATES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">Cover Image</label>
            <input 
              type="file" 
              accept="image/*"
              required
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setNewLocationFile(file);
                  setNewLocationPreview(URL.createObjectURL(file));
                }
              }}
              className="text-xs text-slate border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none w-full"
            />
            {newLocationPreview && (
              <div className="relative h-32 rounded-2xl overflow-hidden border border-charcoal/10 shadow-inner bg-slate-100 mt-2 max-w-xs">
                <img 
                  src={newLocationPreview} 
                  alt="Location Preview" 
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] disabled:bg-slate/30 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer text-center"
          >
            <span>{saving ? "Adding..." : "Add Location"}</span>
          </button>
        </form>

        {/* Existing Locations List Card */}
        <div className="bg-white border border-charcoal/5 rounded-3xl p-5 shadow-sm text-left">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-charcoal/5 pb-4 mb-4">
            <div>
              <h2 className="font-display font-extrabold text-base text-black">Current Top Locations</h2>
              <p className="text-[10px] text-slate mt-0.5">Manage existing locations listed on the popular locations slider.</p>
            </div>

            {/* Enable/Disable Entire Popular Locations Section */}
            <div className="flex items-center gap-3 bg-slate-50/80 border border-charcoal/10 px-3.5 py-2.5 rounded-2xl shrink-0">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={enablePopularLocations}
                  onChange={handleTogglePopularLocations}
                  disabled={togglingPopularLocations}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-charcoal/20 cursor-pointer accent-emerald-600"
                />
                <div className="flex flex-col">
                  <span className="text-[11px] font-bold text-ink">Popular Locations Slider</span>
                  <span className={"text-[9px] font-bold " + (enablePopularLocations ? "text-emerald-700" : "text-rose-600")}>
                    {togglingPopularLocations ? "Updating..." : enablePopularLocations ? "✓ Enabled (Visible on Home)" : "✕ Disabled (Hidden on Home)"}
                  </span>
                </div>
              </label>
            </div>
          </div>

          {loadingLocations ? (
            <div className="py-8 flex items-center justify-center">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-emerald-600" />
            </div>
          ) : locationsList.length === 0 ? (
            <p className="text-xs text-slate py-4 text-center">No locations added yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {locationsList.map((loc) => (
                <div key={loc.id} className="flex items-center gap-3 border border-charcoal/5 p-3 rounded-2xl shadow-sm bg-slate-50/50">
                  <img 
                    src={mediaUrl(loc.image_url)} 
                    alt={loc.name} 
                    className="w-14 h-14 rounded-xl object-cover border border-charcoal/5"
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold text-ink truncate block">{loc.name}</span>
                    <span className="text-[10px] text-emerald-700 font-semibold block truncate">{loc.state || "Kerala"}</span>
                    <span className="text-[9px] text-slate block truncate">ID: {loc.id}</span>
                  </div>
                  <button
                    onClick={() => handleDeleteLocation(loc.id)}
                    disabled={saving}
                    className="px-2.5 py-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-lg text-[10px] font-bold transition-all cursor-pointer select-none"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Manage Property Types Quick Card below Top Locations */}
        <div className="bg-gradient-to-r from-blue-50/70 to-indigo-50/70 border border-blue-200/80 rounded-3xl p-5 shadow-sm text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Building2 className="text-blue-600" size={20} />
              <h3 className="font-display font-extrabold text-sm text-ink">Add & Manage Property Types</h3>
            </div>
            <p className="text-[11px] text-slate mt-1">
              Add new property types (e.g. Penthouse, Duplex, Warehouse, Farmhouse) to reflect in Add Property page, filters, and searches.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("property-types")}
            className="py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl text-xs font-bold font-display shadow-sm transition-all active:scale-[0.98] shrink-0 cursor-pointer"
          >
            Manage Property Types →
          </button>
        </div>
      </div>
    );
  }

  function renderLocationsTab() {
    return (
      <div className="flex flex-col gap-4">
        {/* Back button for mobile view */}
        <div className="flex items-center gap-2 lg:hidden px-1 text-left">
          <button 
            onClick={() => {
              setActiveTab("menu");
              setNewLocationFile(null);
              setNewLocationPreview(null);
            }}
            className="p-1 hover:bg-slate-100 rounded-full transition-all text-slate cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft size={20} />
          </button>
          <h3 className="font-display font-bold text-sm text-ink">Back to Menu</h3>
        </div>

        {/* Quick link banner to Mobile Welcome Banner */}
        <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/80 rounded-3xl p-5 shadow-sm text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Smartphone size={20} />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-sm text-ink">Mobile Welcome Banner</h3>
              <p className="text-[11px] text-slate mt-0.5">
                Edit the header cover image, title ("Find homes, villas..."), and description displayed directly above these locations on mobile.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("site")}
            className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-xs font-bold font-display shadow-xs transition-all active:scale-[0.98] shrink-0 cursor-pointer"
          >
            Edit Welcome Banner →
          </button>
        </div>

        {renderTopLocationsSection()}
      </div>
    );
  }

  function renderPropertyTypesTab() {
    return (
      <div className="flex flex-col gap-6 text-left">
        <div className="flex items-center gap-2 lg:hidden px-1">
          <button 
            onClick={() => setActiveTab("menu")}
            className="p-1 hover:bg-slate-100 rounded-full transition-all text-slate cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft size={20} />
          </button>
          <h3 className="font-display font-bold text-sm text-ink">Back to Menu</h3>
        </div>

        {/* Add Property Type Form Card - Designed as per user mockup Image 2 */}
        <form onSubmit={handleAddPropertyType} className="bg-white border border-charcoal/5 rounded-3xl p-6 shadow-sm flex flex-col gap-5">
          <div className="border-b border-charcoal/5 pb-4">
            <div className="flex items-center gap-2">
              <Building2 className="text-blue-600" size={20} />
              <h2 className="font-display font-extrabold text-base text-black">Add Property Type</h2>
            </div>
            <p className="text-[11px] text-slate mt-1">
              Create a new property type to display on post-property forms, search filters, and browse categories.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Left: Property Type Name */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-ink">Property Type Name</label>
              <input 
                type="text"
                placeholder="e.g. Independent House / Villa"
                value={newTypeName}
                onChange={(e) => setNewTypeName(e.target.value)}
                className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none focus:border-blue-500 transition-colors"
                required
              />
            </div>

            {/* Right: Upload SVG or PNG Icon */}
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold text-ink">Upload SVG or PNG Icon</label>
              <div className="flex items-center gap-3">
                <input 
                  type="file"
                  accept=".svg,.png,image/svg+xml,image/png"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setNewTypeIconFile(file);
                      setNewTypeIconPreview(URL.createObjectURL(file));
                    }
                  }}
                  className="text-xs text-slate file:mr-2.5 file:py-2 file:px-3.5 file:rounded-xl file:border file:border-slate-200 file:text-xs file:font-semibold file:bg-slate-50 file:text-ink hover:file:bg-slate-100 cursor-pointer border border-charcoal/10 rounded-2xl p-1.5 flex-1 bg-slate-50/50"
                />
                <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-50 border border-charcoal/10 shrink-0 overflow-hidden shadow-xs">
                  <img 
                    src={newTypeIconPreview || "/images/villa.svg"} 
                    alt="Icon preview" 
                    className="w-6 h-6 object-contain" 
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Show In Frontend Checkboxes */}
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold text-ink">Show In frontend</label>
            <div className="flex items-center gap-6 p-3 bg-slate-50/50 border border-charcoal/10 rounded-2xl">
              <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={newTypeShowPc}
                  onChange={(e) => setNewTypeShowPc(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 accent-blue-600 cursor-pointer"
                />
                <span>Show PC header</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={newTypeShowMobile}
                  onChange={(e) => setNewTypeShowMobile(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 accent-blue-600 cursor-pointer"
                />
                <span>Show Mobile Header</span>
              </label>
            </div>
          </div>

          {/* Collapsible/Advanced Category options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-semibold text-slate">Property Category</label>
              <select
                value={newTypeCategory}
                onChange={(e) => setNewTypeCategory(e.target.value as any)}
                className="text-xs text-ink border border-charcoal/10 p-2.5 rounded-xl bg-slate-50/50 focus:outline-none focus:border-blue-500 transition-colors"
              >
                <option value="Residential">Residential</option>
                <option value="Commercial">Commercial</option>
                <option value="Both">Both (Residential & Commercial)</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-semibold text-slate">Available For</label>
              <div className="flex items-center gap-4 p-2 bg-slate-50/50 border border-charcoal/10 rounded-xl">
                <label className="flex items-center gap-1.5 text-xs font-medium text-ink cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newTypeForSale}
                    onChange={(e) => setNewTypeForSale(e.target.checked)}
                    className="w-3.5 h-3.5 rounded text-blue-600 accent-blue-600 cursor-pointer"
                  />
                  <span>Sale</span>
                </label>
                <label className="flex items-center gap-1.5 text-xs font-medium text-ink cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newTypeForRent}
                    onChange={(e) => setNewTypeForRent(e.target.checked)}
                    className="w-3.5 h-3.5 rounded text-blue-600 accent-blue-600 cursor-pointer"
                  />
                  <span>Rent / Lease</span>
                </label>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPropertyType}
            className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] disabled:bg-slate/30 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer text-center"
          >
            <span>{savingPropertyType ? "Adding Property Type..." : "Add Property Type"}</span>
          </button>
        </form>

        {/* Current Property Types List Card - Matching user mockup Image 2 with Drag & Reorder */}
        <div className="bg-white border border-charcoal/5 rounded-3xl p-6 shadow-sm text-left">
          <div className="flex items-center justify-between border-b border-charcoal/5 pb-4 mb-4 gap-2 flex-wrap">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-extrabold text-base text-black">Current Property Types</h2>
                {orderSavedMsg && (
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full border border-emerald-300 animate-fade-in">
                    ✓ Order Saved!
                  </span>
                )}
                {reordering && (
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full border border-blue-200 animate-pulse">
                    Saving Order...
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate mt-0.5">
                Drag cards or click arrows (▲ / ▼) to set the order shown on frontend (PC & Mobile header).
              </p>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full border border-blue-200">
              {propertyTypesList.length} Active in System
            </span>
          </div>

          {loadingPropertyTypes ? (
            <div className="py-8 flex items-center justify-center">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600" />
            </div>
          ) : propertyTypesList.length === 0 ? (
            <p className="text-xs text-slate py-4 text-center">No property types found.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {propertyTypesList.map((t, index) => (
                <div 
                  key={t.id}
                  draggable={true}
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDrop={(e) => handleDrop(e, index)}
                  className={`flex items-center justify-between p-3 rounded-2xl border transition-all group select-none ${
                    draggedIndex === index
                      ? "opacity-40 border-dashed border-blue-500 bg-blue-50/40"
                      : "border-charcoal/10 bg-white shadow-xs hover:border-blue-300 hover:shadow-sm"
                  }`}
                >
                  {/* Left: Drag Handle + Order Arrows + Index */}
                  <div className="flex items-center gap-1.5 mr-2">
                    <div 
                      className="cursor-grab active:cursor-grabbing text-slate/40 hover:text-slate p-0.5 rounded transition-colors"
                      title="Drag to reorder"
                    >
                      <GripVertical size={16} />
                    </div>
                    <div className="flex flex-col">
                      <button
                        type="button"
                        onClick={() => handleMoveType(index, "up")}
                        disabled={index === 0 || reordering}
                        className="p-0.5 hover:bg-slate-100 rounded text-slate/50 hover:text-slate disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
                        title="Move Up"
                      >
                        <ArrowUp size={10} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveType(index, "down")}
                        disabled={index === propertyTypesList.length - 1 || reordering}
                        className="p-0.5 hover:bg-slate-100 rounded text-slate/50 hover:text-slate disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed transition-colors"
                        title="Move Down"
                      >
                        <ArrowDown size={10} />
                      </button>
                    </div>
                    <span className="text-[10px] font-bold text-slate/50 w-3 text-center">
                      {index + 1}
                    </span>
                  </div>

                  {/* Middle: Name + Action buttons + Header tags */}
                  <div className="flex flex-col min-w-0 flex-1 pr-2">
                    <span className="text-xs font-bold text-ink truncate block">{t.name}</span>
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => openEditPropertyType(t)}
                        className="px-2 py-0.5 bg-[#E8F5E9] text-[#2E7D32] hover:bg-[#C8E6C9] rounded-md text-[11px] font-semibold transition-all cursor-pointer border border-[#A5D6A7]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePropertyType(t.id, t.name)}
                        disabled={savingPropertyType}
                        className="px-2 py-0.5 bg-[#FFEBEE] text-[#C62828] hover:bg-[#FFCDD2] rounded-md text-[11px] font-semibold transition-all cursor-pointer border border-[#EF9A9A]"
                      >
                        Delete
                      </button>
                    </div>
                    {/* Header tags */}
                    <div className="flex items-center gap-1 mt-1.5">
                      {Boolean(t.show_pc_header) && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 bg-blue-50 text-blue-700 border border-blue-200 rounded">
                          PC Header
                        </span>
                      )}
                      {Boolean(t.show_mobile_header) && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
                          Mobile
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right: Icon Thumbnail */}
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-50 border border-charcoal/5 shrink-0 overflow-hidden p-1">
                    <img 
                      src={getPropertyTypeIconSrc(t.icon_url)} 
                      alt={t.name} 
                      className="w-7 h-7 object-contain"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Edit Property Type Modal */}
        {editingType && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-xl border border-charcoal/10 flex flex-col gap-4 animate-scale-up">
              <div className="flex items-center justify-between border-b border-charcoal/5 pb-3">
                <h3 className="font-display font-bold text-base text-ink">Edit Property Type</h3>
                <button 
                  onClick={() => setEditingType(null)}
                  className="text-slate hover:text-ink text-sm font-bold cursor-pointer p-1"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSaveEditPropertyType} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-ink">Property Type Name</label>
                  <input 
                    type="text"
                    value={editTypeName}
                    onChange={(e) => setEditTypeName(e.target.value)}
                    className="text-xs text-ink border border-charcoal/10 p-3 rounded-2xl bg-slate-50/50 focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-ink">Change SVG or PNG Icon</label>
                  <div className="flex items-center gap-3">
                    <input 
                      type="file"
                      accept=".svg,.png,image/svg+xml,image/png"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setEditTypeIconFile(file);
                          setEditTypeIconPreview(URL.createObjectURL(file));
                        }
                      }}
                      className="text-xs text-slate file:mr-2.5 file:py-2 file:px-3.5 file:rounded-xl file:border file:border-slate-200 file:text-xs file:font-semibold file:bg-slate-50 file:text-ink hover:file:bg-slate-100 cursor-pointer border border-charcoal/10 rounded-2xl p-1.5 flex-1 bg-slate-50/50"
                    />
                    <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-50 border border-charcoal/10 shrink-0 overflow-hidden shadow-xs">
                      <img 
                        src={editTypeIconPreview ? (editTypeIconPreview.startsWith("blob:") ? editTypeIconPreview : getPropertyTypeIconSrc(editTypeIconPreview)) : "/images/villa.svg"} 
                        alt="Icon preview" 
                        className="w-6 h-6 object-contain" 
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-ink">Show In Frontend</label>
                  <div className="flex items-center gap-6 p-3 bg-slate-50/50 border border-charcoal/10 rounded-2xl">
                    <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={editTypeShowPc}
                        onChange={(e) => setEditTypeShowPc(e.target.checked)}
                        className="w-4 h-4 rounded text-blue-600 accent-blue-600 cursor-pointer"
                      />
                      <span>Show PC header</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-ink cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={editTypeShowMobile}
                        onChange={(e) => setEditTypeShowMobile(e.target.checked)}
                        className="w-4 h-4 rounded text-blue-600 accent-blue-600 cursor-pointer"
                      />
                      <span>Show Mobile Header</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-semibold text-slate">Category</label>
                    <select
                      value={editTypeCategory}
                      onChange={(e) => setEditTypeCategory(e.target.value as any)}
                      className="text-xs text-ink border border-charcoal/10 p-2.5 rounded-xl bg-slate-50/50 focus:outline-none focus:border-blue-500"
                    >
                      <option value="Residential">Residential</option>
                      <option value="Commercial">Commercial</option>
                      <option value="Both">Both</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-semibold text-slate">Available For</label>
                    <div className="flex items-center gap-3 p-2 bg-slate-50/50 border border-charcoal/10 rounded-xl">
                      <label className="flex items-center gap-1 text-xs font-medium text-ink cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editTypeForSale}
                          onChange={(e) => setEditTypeForSale(e.target.checked)}
                          className="w-3.5 h-3.5 rounded text-blue-600 accent-blue-600"
                        />
                        <span>Sale</span>
                      </label>
                      <label className="flex items-center gap-1 text-xs font-medium text-ink cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={editTypeForRent}
                          onChange={(e) => setEditTypeForRent(e.target.checked)}
                          className="w-3.5 h-3.5 rounded text-blue-600 accent-blue-600"
                        />
                        <span>Rent</span>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingType(null)}
                    className="px-4 py-2 text-xs font-bold text-slate hover:bg-slate-100 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingPropertyType}
                    className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-xl shadow-md cursor-pointer disabled:opacity-50"
                  >
                    {savingPropertyType ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  function renderPaymentTab() {
    const isLive = razorpayKeyId.startsWith("rzp_live_");
    const isTest = razorpayKeyId.startsWith("rzp_test_");
    const isConfigured = Boolean(razorpayKeyId && razorpayKeySecret);

    return (
      <div className="flex flex-col gap-5 text-left">
        <div className="flex items-center gap-2 lg:hidden px-1">
          <button 
            onClick={() => setActiveTab("menu")}
            className="p-1 hover:bg-slate-100 rounded-full transition-all text-slate cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft size={20} />
          </button>
          <h3 className="font-display font-bold text-sm text-ink">Back to Menu</h3>
        </div>

        <div className="bg-white border border-charcoal/5 rounded-3xl p-6 shadow-sm flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-charcoal/5 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <CreditCard className="text-emerald-600" size={22} />
                <h2 className="font-display font-extrabold text-lg text-black">Payment Gateway (Razorpay)</h2>
              </div>
              <p className="text-xs text-slate mt-1">Configure your Razorpay API credentials for subscriptions, contact reveals, and featured listings.</p>
            </div>

            <div className="flex items-center gap-2">
              {isLive ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  Live Production
                </span>
              ) : isTest ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                  Test Mode (Sandbox)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                  <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                  Not Configured
                </span>
              )}
            </div>
          </div>

          {paymentSaveMessage && (
            <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs font-semibold">
              <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0" />
              <span>{paymentSaveMessage}</span>
            </div>
          )}

          {loadingPaymentConfig ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2">
              <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-xs text-slate font-medium">Loading payment configuration...</p>
            </div>
          ) : (
            <form onSubmit={handleSavePaymentConfig} className="flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <Key size={14} className="text-slate" />
                  Razorpay Key ID
                </label>
                <input
                  type="text"
                  value={razorpayKeyId}
                  onChange={(e) => setRazorpayKeyId(e.target.value)}
                  placeholder="rzp_test_... or rzp_live_..."
                  className="w-full px-4 py-3 bg-slate-50 border border-charcoal/10 rounded-2xl text-sm font-mono text-ink focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                  required
                />
                <span className="text-[11px] text-slate">
                  Found in Razorpay Dashboard under Settings → API Keys.
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink flex items-center gap-1.5">
                  <Lock size={14} className="text-slate" />
                  Razorpay Key Secret
                </label>
                <div className="relative">
                  <input
                    type={showSecret ? "text" : "password"}
                    value={razorpayKeySecret}
                    onChange={(e) => setRazorpayKeySecret(e.target.value)}
                    placeholder="Enter your Razorpay Key Secret"
                    className="w-full px-4 py-3 pr-11 bg-slate-50 border border-charcoal/10 rounded-2xl text-sm font-mono text-ink focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret(!showSecret)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate hover:text-ink p-1 cursor-pointer"
                    title={showSecret ? "Hide secret" : "Show secret"}
                  >
                    {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <span className="text-[11px] text-slate">
                  Secret used to securely verify cryptographic HMAC-SHA256 signatures on the server.
                </span>
              </div>

              <div className="bg-slate-50 border border-charcoal/5 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-ink">Need your Razorpay API Keys?</span>
                  <span className="text-[11px] text-slate">Generate or copy your Key ID and Secret directly from the dashboard.</span>
                </div>
                <a
                  href="https://dashboard.razorpay.com/app/keys"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-charcoal/10 hover:border-emerald-500 hover:text-emerald-700 text-xs font-bold rounded-xl shadow-xs transition-all text-slate"
                >
                  Razorpay Dashboard <ExternalLink size={13} />
                </a>
              </div>

              <div className="bg-emerald-50/50 border border-emerald-100 rounded-2xl p-4 text-xs text-slate leading-relaxed">
                <h4 className="font-bold text-emerald-900 mb-1">Testing Information</h4>
                <p className="text-[11px] mb-2">When using Test Mode (`rzp_test_...`), you can test payments safely with dummy cards:</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px] text-slate-700">
                  <div className="bg-white/80 p-2 rounded-lg border border-emerald-100">
                    <span className="text-slate-400 block text-[10px] font-sans">Card Number</span>
                    4111 1111 1111 1111
                  </div>
                  <div className="bg-white/80 p-2 rounded-lg border border-emerald-100">
                    <span className="text-slate-400 block text-[10px] font-sans">Expiry</span>
                    Any future (e.g. 12/28)
                  </div>
                  <div className="bg-white/80 p-2 rounded-lg border border-emerald-100">
                    <span className="text-slate-400 block text-[10px] font-sans">CVV / OTP</span>
                    123 / Any OTP
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-charcoal/5">
                <button
                  type="submit"
                  disabled={savingPaymentConfig}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {savingPaymentConfig && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>}
                  {savingPaymentConfig ? "Saving Keys..." : "Save Credentials"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  function renderPagesTab() {
    const pageTabs: { id: "privacy" | "terms" | "data_deletion" | "refund" | "contact"; label: string }[] = [
      { id: "privacy", label: "Privacy Policy" },
      { id: "terms", label: "Terms & Conditions" },
      { id: "data_deletion", label: "Data Deletion" },
      { id: "refund", label: "Cancellation & Refund" },
      { id: "contact", label: "Contact Us" },
    ];

    return (
      <div className="flex flex-col gap-4 text-left">
        <div className="flex items-center gap-2 lg:hidden px-1">
          <button 
            onClick={() => setActiveTab("menu")}
            className="p-1 hover:bg-slate-100 rounded-full transition-all text-slate cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft size={20} />
          </button>
          <h3 className="font-display font-bold text-sm text-ink">Back to Menu</h3>
        </div>

        <div className="bg-white border border-charcoal/5 rounded-3xl p-5 shadow-sm flex flex-col gap-5">
          <div>
            <h2 className="font-display font-extrabold text-base text-black">Page Settings</h2>
            <p className="text-[10px] text-slate mt-0.5">Manage and edit title, text content, and contact details displayed on public legal and support pages.</p>
          </div>

          {/* Sub-tab navigation */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-charcoal/5">
            {pageTabs.map((ptab) => (
              <button
                key={ptab.id}
                type="button"
                onClick={() => setSelectedPageId(ptab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  selectedPageId === ptab.id
                    ? "bg-purple-600 text-white shadow-sm"
                    : "bg-slate-100/70 text-slate hover:bg-slate-200/70"
                }`}
              >
                {ptab.label}
              </button>
            ))}
          </div>

          {loadingPageSetting ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600" />
              <span className="text-xs text-slate font-medium">Loading page data...</span>
            </div>
          ) : (
            <form onSubmit={handleSavePageSettings} className="flex flex-col gap-4">
              {selectedPageId === "contact" ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-ink">Contact Email</label>
                    <input
                      type="email"
                      value={pageContactEmail}
                      onChange={(e) => setPageContactEmail(e.target.value)}
                      placeholder="e.g. support@airaproperties.in"
                      className="w-full rounded-xl border border-charcoal/10 bg-white px-3.5 py-2.5 text-xs text-charcoal outline-none focus:border-purple-600 shadow-sm font-semibold"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-ink">Contact Phone Number & Working Hours</label>
                    <input
                      type="text"
                      value={pageContactPhone}
                      onChange={(e) => setPageContactPhone(e.target.value)}
                      placeholder="e.g. +91 484 2901234 (10 AM - 6 PM)"
                      className="w-full rounded-xl border border-charcoal/10 bg-white px-3.5 py-2.5 text-xs text-charcoal outline-none focus:border-purple-600 shadow-sm font-semibold"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-ink">Physical / Corporate Address</label>
                    <textarea
                      rows={4}
                      value={pageContactAddress}
                      onChange={(e) => setPageContactAddress(e.target.value)}
                      placeholder="Enter company address..."
                      className="w-full rounded-xl border border-charcoal/10 bg-white p-3 text-xs text-charcoal outline-none focus:border-purple-600 shadow-sm font-medium leading-relaxed"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-ink">Page Display Title</label>
                    <input
                      type="text"
                      value={pageTitle}
                      onChange={(e) => setPageTitle(e.target.value)}
                      placeholder="e.g. Privacy Policy"
                      className="w-full rounded-xl border border-charcoal/10 bg-white px-3.5 py-2.5 text-xs text-charcoal outline-none focus:border-purple-600 shadow-sm font-semibold"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-ink">Page Content (HTML / Markdown supported)</label>
                    <textarea
                      rows={14}
                      value={pageContent}
                      onChange={(e) => setPageContent(e.target.value)}
                      placeholder="Enter page content here..."
                      className="w-full rounded-xl border border-charcoal/10 bg-white p-3.5 text-xs text-charcoal outline-none focus:border-purple-600 shadow-sm font-normal leading-relaxed font-mono"
                    />
                  </div>
                </>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] disabled:bg-slate/30 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
                >
                  {saving ? "Saving Changes..." : "Save Page Settings"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }
  function renderCustomCodeTab() {
    return (
      <div className="flex flex-col gap-4 text-left">
        <div className="flex items-center gap-2 lg:hidden px-1">
          <button 
            onClick={() => setActiveTab("menu")}
            className="p-1 hover:bg-slate-100 rounded-full transition-all text-slate cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft size={20} />
          </button>
          <h3 className="font-display font-bold text-sm text-ink">Back to Menu</h3>
        </div>

        <div className="bg-white border border-charcoal/5 rounded-3xl p-5 sm:p-7 shadow-sm flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal/5 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="p-2 bg-violet-50 text-violet-600 rounded-xl">
                  <Code size={18} />
                </div>
                <h2 className="font-display font-extrabold text-base text-black">Custom Code & Analytics</h2>
              </div>
              <p className="text-[11px] text-slate mt-1">
                Inject custom CSS, JavaScript, Google Analytics (gtag.js), Google Search Console verification, and SEO meta tags across all public website pages.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Site-Wide Injection Active
              </span>
            </div>
          </div>

          {customCodeNotice && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in duration-200">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>{customCodeNotice}</span>
            </div>
          )}

          {loadingCustomCode ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2">
              <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-violet-600" />
              <span className="text-xs text-slate font-medium">Loading custom code configurations...</span>
            </div>
          ) : (
            <form onSubmit={handleSaveCustomCode} className="flex flex-col gap-6">
              {/* Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-charcoal/5">
                {[
                  { id: "all", label: "All Settings" },
                  { id: "seo", label: "SEO & Search Console" },
                  { id: "head", label: "Header Scripts (<head>)" },
                  { id: "css", label: "Custom CSS (<style>)" },
                  { id: "footer", label: "Footer Scripts (</body>)" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCustomCodeFilter(tab.id as any)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                      customCodeFilter === tab.id
                        ? "bg-violet-600 text-white shadow-sm"
                        : "bg-slate-100/70 text-slate hover:bg-slate-200/70"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* SECTION 1: Google Search Console & SEO Meta */}
              {(customCodeFilter === "all" || customCodeFilter === "seo") && (
                <div className="flex flex-col gap-4 p-4 sm:p-5 rounded-2xl bg-[#FAF8F3]/60 border border-charcoal/5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-display font-bold text-xs text-ink uppercase tracking-wider flex items-center gap-1.5">
                        <Sparkles size={14} className="text-amber-500" />
                        Google Search Console & Meta Tags
                      </h3>
                      <p className="text-[10px] text-slate mt-0.5">
                        Define search engine verification and default metadata for Google, Bing, and web crawlers.
                      </p>
                    </div>
                  </div>

                  {/* Google Verification */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-ink flex items-center justify-between">
                      <span>Google Search Console Verification Token</span>
                      <span className="text-[10px] text-slate font-normal font-mono">meta[name="google-site-verification"]</span>
                    </label>
                    <input
                      type="text"
                      value={customGoogleVerification}
                      onChange={(e) => setCustomGoogleVerification(e.target.value)}
                      placeholder='e.g. 4x8Z9q... or <meta name="google-site-verification" content="..." />'
                      className="w-full rounded-xl border border-charcoal/10 bg-white px-3.5 py-2.5 text-xs text-charcoal outline-none focus:border-violet-600 shadow-sm font-mono"
                    />
                    <p className="text-[10px] text-slate">
                      Paste your HTML verification tag code or verification token string. Automatically inserted in &lt;head&gt;.
                    </p>
                  </div>

                  {/* Meta Description */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-ink">
                        Global Meta Description (&lt;meta name="description" content="..." /&gt;)
                      </label>
                      <span className={`text-[10px] font-mono font-medium ${
                        customMetaDescription.length > 160 ? "text-amber-600" : "text-slate"
                      }`}>
                        {customMetaDescription.length} / 160 chars recommended
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      value={customMetaDescription}
                      onChange={(e) => setCustomMetaDescription(e.target.value)}
                      placeholder="e.g. Find verified houses, villas, apartments, and land plots for sale and rent across Kerala on Aira Properties. Direct owner, broker, and agency contacts."
                      className="w-full rounded-xl border border-charcoal/10 bg-white p-3 text-xs text-charcoal outline-none focus:border-violet-600 shadow-sm font-medium leading-relaxed"
                    />
                    <p className="text-[10px] text-slate">
                      This summary appears under your site title in Google search results across all public pages.
                    </p>
                  </div>

                  {/* Meta Keywords */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-bold text-ink">
                      Global Meta Keywords (&lt;meta name="keywords" content="..." /&gt;)
                    </label>
                    <input
                      type="text"
                      value={customMetaKeywords}
                      onChange={(e) => setCustomMetaKeywords(e.target.value)}
                      placeholder="e.g. kerala properties, buy house in wayanad, villas in kochi, plots for sale kerala, aira properties"
                      className="w-full rounded-xl border border-charcoal/10 bg-white px-3.5 py-2.5 text-xs text-charcoal outline-none focus:border-violet-600 shadow-sm font-medium"
                    />
                    <p className="text-[10px] text-slate">
                      Comma-separated list of keywords that describe your website for search engines.
                    </p>
                  </div>
                </div>
              )}

              {/* SECTION 2: Header Custom Code (<head>) */}
              {(customCodeFilter === "all" || customCodeFilter === "head") && (
                <div className="flex flex-col gap-3 p-4 sm:p-5 rounded-2xl bg-[#FAF8F3]/60 border border-charcoal/5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-xs text-ink uppercase tracking-wider flex items-center gap-1.5">
                        <Code size={14} className="text-emerald-600" />
                        Header Custom Code (&lt;head&gt;)
                      </h3>
                      <p className="text-[10px] text-slate mt-0.5">
                        Inserted into &lt;head&gt; of all pages. Perfect for Google Analytics 4 (gtag.js), Google Tag Manager, Meta Pixel, or custom scripts.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={handleInsertGaTemplate}
                        className="px-2.5 py-1 text-[10px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg border border-emerald-200/70 transition-all cursor-pointer"
                      >
                        + GA4 Template
                      </button>
                      <button
                        type="button"
                        onClick={handleInsertMetaPixelTemplate}
                        className="px-2.5 py-1 text-[10px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg border border-blue-200/70 transition-all cursor-pointer"
                      >
                        + Meta Pixel
                      </button>
                    </div>
                  </div>

                  <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-[#0F172A] shadow-inner">
                    <div className="flex items-center justify-between px-3 py-1.5 bg-[#1E293B] border-b border-slate-700 text-[10px] font-mono text-slate-400">
                      <span>HTML / JavaScript (&lt;head&gt;)</span>
                      <span>Scripts execute automatically</span>
                    </div>
                    <textarea
                      rows={8}
                      value={customHeaderCode}
                      onChange={(e) => setCustomHeaderCode(e.target.value)}
                      placeholder='<!-- Paste your Google Analytics (gtag.js) or GTM tag here -->&#10;<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"></script>&#10;<script>&#10;  window.dataLayer = window.dataLayer || [];&#10;  function gtag(){dataLayer.push(arguments);}&#10;  gtag("js", new Date());&#10;  gtag("config", "G-XXXXXXXXXX");&#10;</script>'
                      className="w-full bg-[#0F172A] text-emerald-400 font-mono text-xs p-3.5 outline-none leading-relaxed resize-y placeholder:text-slate-600"
                    />
                  </div>
                </div>
              )}

              {/* SECTION 3: Custom CSS (<style>) */}
              {(customCodeFilter === "all" || customCodeFilter === "css") && (
                <div className="flex flex-col gap-3 p-4 sm:p-5 rounded-2xl bg-[#FAF8F3]/60 border border-charcoal/5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-xs text-ink uppercase tracking-wider flex items-center gap-1.5">
                        <Code size={14} className="text-sky-600" />
                        Custom CSS Styles (&lt;style&gt;)
                      </h3>
                      <p className="text-[10px] text-slate mt-0.5">
                        Write raw CSS styles to customize typography, colors, branding or layout site-wide. No &lt;style&gt; tags needed.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleInsertCssTemplate}
                      className="px-2.5 py-1 text-[10px] font-bold bg-sky-50 hover:bg-sky-100 text-sky-700 rounded-lg border border-sky-200/70 transition-all cursor-pointer self-start sm:self-auto"
                    >
                      + Sample CSS
                    </button>
                  </div>

                  <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-[#0F172A] shadow-inner">
                    <div className="flex items-center justify-between px-3 py-1.5 bg-[#1E293B] border-b border-slate-700 text-[10px] font-mono text-slate-400">
                      <span>CSS Stylesheet</span>
                      <span>Applies site-wide</span>
                    </div>
                    <textarea
                      rows={7}
                      value={customCss}
                      onChange={(e) => setCustomCss(e.target.value)}
                      placeholder='/* Custom CSS rules */&#10;:root {&#10;  --brand-primary: #059669;&#10;}&#10;&#10;/* Example: Customize badge styles */&#10;.property-card {&#10;  transition: transform 0.2s ease;&#10;}'
                      className="w-full bg-[#0F172A] text-sky-300 font-mono text-xs p-3.5 outline-none leading-relaxed resize-y placeholder:text-slate-600"
                    />
                  </div>
                </div>
              )}

              {/* SECTION 4: Footer / Body End Code (</body>) */}
              {(customCodeFilter === "all" || customCodeFilter === "footer") && (
                <div className="flex flex-col gap-3 p-4 sm:p-5 rounded-2xl bg-[#FAF8F3]/60 border border-charcoal/5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-xs text-ink uppercase tracking-wider flex items-center gap-1.5">
                        <Code size={14} className="text-amber-600" />
                        Body-End / Footer Scripts (&lt;/body&gt;)
                      </h3>
                      <p className="text-[10px] text-slate mt-0.5">
                        Inserted right before the closing &lt;/body&gt; tag. Ideal for live chat widgets (Tawk.to, Crisp), WhatsApp widgets, or conversion tracking.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleInsertChatTemplate}
                      className="px-2.5 py-1 text-[10px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg border border-amber-200/70 transition-all cursor-pointer self-start sm:self-auto"
                    >
                      + Sample Script
                    </button>
                  </div>

                  <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-[#0F172A] shadow-inner">
                    <div className="flex items-center justify-between px-3 py-1.5 bg-[#1E293B] border-b border-slate-700 text-[10px] font-mono text-slate-400">
                      <span>HTML / JavaScript (&lt;/body&gt;)</span>
                      <span>Loads at end of DOM</span>
                    </div>
                    <textarea
                      rows={6}
                      value={customFooterCode}
                      onChange={(e) => setCustomFooterCode(e.target.value)}
                      placeholder='<!-- Chat widget, WhatsApp floating button, or conversion scripts -->&#10;<script>&#10;  console.log("Aira Properties custom body script initialized.");&#10;</script>'
                      className="w-full bg-[#0F172A] text-amber-300 font-mono text-xs p-3.5 outline-none leading-relaxed resize-y placeholder:text-slate-600"
                    />
                  </div>
                </div>
              )}

              {/* Action Bar */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-charcoal/5">
                <button
                  type="button"
                  onClick={loadCustomCodeSettings}
                  disabled={loadingCustomCode || savingCustomCode}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-charcoal/10 hover:bg-slate-50 text-slate text-xs font-bold transition-all cursor-pointer"
                >
                  Reload from Database
                </button>
                <button
                  type="submit"
                  disabled={savingCustomCode}
                  className="w-full sm:w-auto px-6 py-2.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-bold font-display shadow-md transition-all active:scale-[0.98] disabled:bg-slate/30 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
                >
                  {savingCustomCode ? (
                    <>
                      <div className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-white" />
                      <span>Saving & Deploying...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      <span>Save & Deploy Custom Code</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }


  return (
    <div className="px-4 py-5 flex flex-col gap-5">
      <div>
        <h2 className="font-display font-extrabold text-xl text-black">System Settings</h2>
        <p className="text-xs text-slate mt-0.5">Define site configurations and moderator rules.</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Column - Navigation List */}
        <div className={`w-full lg:w-80 shrink-0 flex flex-col gap-5 ${activeTab !== "menu" ? "hidden lg:flex" : "flex"}`}>
          {sections.map((sec) => (
            <div key={sec.title} className="flex flex-col gap-2.5">
              <span className="text-[10px] font-bold text-slate uppercase tracking-wider pl-1">
                {sec.title}
              </span>
              <div className="bg-white border border-charcoal/5 rounded-3xl p-3 flex flex-col shadow-sm">
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  const isSelected = activeTab === item.key;
                  return (
                    <button
                      key={item.label}
                      onClick={() => {
                        if (item.key === "logos") {
                          setActiveTab("logos");
                        } else if (item.key === "site") {
                          setActiveTab("site");
                        } else if (item.key === "trials") {
                          setActiveTab("trials");
                        } else if (item.key === "profile") {
                          setActiveTab("profile");
                        } else if (item.key === "payment") {
                          setActiveTab("payment");
                        } else if (item.key === "custom-code") {
                          setActiveTab("custom-code");
                        } else if (item.key === "database") {
                          setActiveTab("database");
                        } else if (item.key === "landing") {
                          setActiveTab("landing");
                        } else if (item.key === "interstitial") {
                          setActiveTab("interstitial");
                        } else if (item.key === "locations") {
                          setActiveTab("locations");
                        } else if (item.key === "property-types") {
                          setActiveTab("property-types");
                        } else if (item.key === "pages") {
                          setActiveTab("pages");
                        } else {
                          alert(`${item.label} configurations loaded successfully.`);
                        }
                      }}
                      className={`flex items-center justify-between p-2.5 rounded-2xl transition-all border-b border-charcoal/4 last:border-0 text-left cursor-pointer ${
                        isSelected ? "bg-emerald-50 text-emerald-700 font-bold" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`p-2.5 rounded-xl shrink-0 ${isSelected ? "bg-emerald-100/50 text-emerald-700" : item.color}`}>
                          <Icon size={16} />
                        </div>
                        <div className="min-w-0">
                          <span className={`text-xs font-bold block ${isSelected ? "text-emerald-800" : "text-ink"}`}>{item.label}</span>
                          <span className="text-[10px] text-slate mt-0.5 block truncate">
                            {item.desc}
                          </span>
                        </div>
                      </div>
                      <ChevronRight size={16} className={`shrink-0 ml-2 ${isSelected ? "text-emerald-500" : "text-slate/30"}`} />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Right Column - Active Panel Form */}
        <div className={`flex-1 w-full ${activeTab === "menu" ? "hidden lg:block" : "block"}`}>
          {activeTab === "menu" && (
            <div className="bg-white border border-charcoal/5 rounded-3xl p-10 shadow-sm flex flex-col items-center justify-center text-center h-[320px]">
              <div className="p-4 bg-emerald-50 text-emerald-600 rounded-full mb-3 shadow-inner">
                <Sliders size={32} />
              </div>
              <h3 className="font-display font-extrabold text-sm text-ink">System Config Workspace</h3>
              <p className="text-[10px] text-slate mt-1 max-w-[240px]">Select a settings panel from the left sidebar to manage system assets, SMTP, and gateway rules.</p>
            </div>
          )}

          {activeTab === "logos" && renderLogosTab()}
          {activeTab === "site" && renderSiteTab()}
          {activeTab === "trials" && renderTrialsTab()}
          {activeTab === "profile" && renderProfileTab()}
          {activeTab === "payment" && renderPaymentTab()}
          {activeTab === "database" && renderDatabaseTab()}
          {activeTab === "landing" && renderLandingTab()}
          {activeTab === "interstitial" && renderInterstitialTab()}
          {activeTab === "locations" && renderLocationsTab()}
          {activeTab === "property-types" && renderPropertyTypesTab()}
          {activeTab === "pages" && renderPagesTab()}
          {activeTab === "custom-code" && renderCustomCodeTab()}
        </div>
      </div>
    </div>
  );
}
