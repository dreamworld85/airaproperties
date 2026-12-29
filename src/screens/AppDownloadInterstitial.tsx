import { useEffect, useState } from "react";
import { ShieldCheck, Smartphone, Download, X } from "lucide-react";
import { api, ApiMobileShareSettings, mediaUrl } from "@/lib/api";

interface AppDownloadInterstitialProps {
  propertyTitle?: string;
  onMaybeLater: () => void;
}

const FALLBACK_LOGO = (
  <div className="w-10 h-10 bg-forest rounded-2xl flex items-center justify-center text-white shadow-md">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
  </div>
);

export default function AppDownloadInterstitial({ propertyTitle, onMaybeLater }: AppDownloadInterstitialProps) {
  const [settings, setSettings] = useState<ApiMobileShareSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPromptModal, setShowPromptModal] = useState(false);

  useEffect(() => {
    api.fetchMobileShareSettings()
      .then((data) => setSettings(data))
      .catch((err) => console.error("Failed to fetch settings:", err))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !settings) {
    return (
      <div className="h-screen w-full max-w-[420px] mx-auto bg-[#FAF8F3] flex items-center justify-center p-6 shadow-md">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-forest border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-bold text-slate">Loading preview details...</p>
        </div>
      </div>
    );
  }

  const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=airaproperties.in";

  const handleStoreRedirect = () => {
    const isAndroid = /Android/i.test(navigator.userAgent);
    const storeUrl = isAndroid ? (settings.google_play_url || PLAY_STORE_URL) : settings.app_store_url;
    window.open(storeUrl || PLAY_STORE_URL, "_blank");
  };

  return (
    <div 
      className="h-screen w-full max-w-[420px] mx-auto flex flex-col justify-between p-6 select-none shadow-md overflow-hidden relative font-display"
      style={{ 
        backgroundImage: `url('${mediaUrl(settings.background_image_url || "/share_interstitial_bg.png")}')`,
        backgroundSize: "cover",
        backgroundPosition: "center"
      }}
    >
      {/* Dark overlay to ensure text readability */}
      <div className="absolute inset-0 bg-black/60 z-0" />
      
      {/* 1. TOP SECTION: Brand Logo/Text & Tagline */}
      <div className="flex flex-col items-center text-center mt-3 animate-fadeIn relative z-10">
        <div className="mb-3">
          {settings.brand_logo_url ? (
            <div className="h-16 px-5 py-2.5 bg-forest rounded-2xl flex items-center justify-center shadow-md relative overflow-hidden">
              <img 
                src={mediaUrl(settings.brand_logo_url)} 
                alt={settings.brand_name} 
                className="h-full w-auto object-contain animate-pulse-subtle"
              />
            </div>
          ) : (
            FALLBACK_LOGO
          )}
        </div>

        <h1 className="text-xl font-extrabold text-white tracking-tight leading-none drop-shadow">
          {settings.brand_name}
        </h1>
        <p className="text-[10px] text-cream/75 font-bold tracking-wider mt-1.5 uppercase">
          {settings.tagline}
        </p>

        {propertyTitle && (
          <div className="mt-3 bg-white/10 text-white text-[9px] font-black px-3 py-1.5 rounded-full border border-white/15 shadow-sm inline-flex items-center gap-1.5 backdrop-blur-sm">
            <span className="w-1.5 h-1.5 bg-[#25D366] rounded-full animate-ping" />
            <span>Shared Listing: {propertyTitle}</span>
          </div>
        )}
      </div>

      {/* 2. MIDDLE SECTION: Center Quote only (Illustration removed as requested) */}
      <div className="flex flex-col items-center text-center my-auto py-6 relative z-10">
        <p className="text-xs text-cream/95 font-bold max-w-[280px] leading-relaxed bg-black/30 p-4.5 rounded-3xl border border-white/5 backdrop-blur-sm shadow-sm">
          {settings.description_quote}
        </p>
      </div>

      {/* 3. BOTTOM SECTION: Primary CTA Button & Trust Badge */}
      <div className="flex flex-col items-center text-center mb-3 w-full relative z-10">
        <button 
          onClick={() => setShowPromptModal(true)}
          className="w-full bg-forest hover:bg-forest/90 text-cream py-3.5 rounded-2xl text-xs font-black tracking-wide shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 border border-emerald-500/10"
        >
          <Download size={14} className="stroke-[3]" />
          <span>{settings.button_text}</span>
        </button>

        <div className="text-[10px] font-bold text-white/90 mt-3.5 flex items-center justify-center gap-1.5 bg-black/45 border border-white/10 px-4 py-1.5 rounded-full shadow-sm backdrop-blur-sm">
          <ShieldCheck size={12} className="text-[#25D366] stroke-[2.5]" />
          <span>{settings.trust_text}</span>
        </div>
      </div>

      {/* ============================================================== */}
      {/* BOTTOM SHEET INTERACTIVE MODAL OVERLAY (DIMMED & BLURRED BACKDROP) */}
      {/* ============================================================== */}
      {showPromptModal && (
        <div className="absolute inset-0 z-40 bg-black/40 backdrop-blur-[2px] flex flex-col justify-end animate-fadeIn">
          {/* Backdrop Touch Dismiss handler */}
          <div 
            onClick={() => setShowPromptModal(false)}
            className="flex-1 cursor-pointer"
          />
          
          {/* Bottom Sheet wrapper */}
          <div className="bg-white rounded-t-[28px] p-6 shadow-[0_-10px_35px_rgb(0,0,0,0.22)] pb-8 flex flex-col gap-4 relative animate-slideUp border-t border-slate-100">
            
            {/* Sheet Handle */}
            <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto" />

            {/* Close Button */}
            <button 
              onClick={() => setShowPromptModal(false)}
              className="absolute right-5 top-5 p-1 rounded-full hover:bg-slate-50 transition-colors text-slate-400 hover:text-ink cursor-pointer"
            >
              <X size={16} className="stroke-[2.5]" />
            </button>

            {/* Prompt Icon Circle */}
            <div className="w-12 h-12 rounded-full bg-forest/10 text-forest flex items-center justify-center mx-auto mt-2 shadow-inner">
              <Download size={20} className="stroke-[3]" />
            </div>

            {/* Modal Heading & Subtext */}
            <div className="text-center px-1">
              <h3 className="text-sm font-extrabold text-ink leading-tight font-display">
                Open this property in {settings.brand_name} App
              </h3>
              <p className="text-[10px] text-slate/75 mt-2 font-semibold leading-relaxed font-display max-w-[280px] mx-auto">
                For the best experience and to view all property details, download the {settings.brand_name} app.
              </p>
            </div>

            {/* Official Store Badge buttons */}
            <div className="flex flex-col items-center gap-3 mt-3 px-2">
              {/* Google Play Store Button */}
              <a 
                href={PLAY_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-4 bg-[#01875F] hover:bg-[#01704F] text-white rounded-xl shadow-md active:scale-95 transition-all flex items-center justify-center gap-2.5 font-sans"
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                  <path fill="#ffffff" d="M3.609 1.814L13.792 12 3.61 22.186a1.75 1.75 0 0 1-.61-1.335V3.149c0-.517.224-.998.609-1.335z" />
                  <path fill="#e2f7ec" d="M17.27 8.522L13.792 12 3.609 1.814c.385-.336.93-.47 1.473-.285l.093.038 12.095 6.955z" />
                  <path fill="#fef3c7" d="M20.43 10.34c1.093.628 1.093 2.692 0 3.32l-3.16 1.818L13.792 12l3.478-3.478 3.16 1.818z" />
                  <path fill="#fde2e2" d="M13.792 12l3.478 3.478-12.095 6.955-.093.038a1.55 1.55 0 0 1-1.473-.285L13.792 12z" />
                </svg>
                <span className="text-xs font-black tracking-wide">
                  Get it on Google Play
                </span>
              </a>

              {/* Apple App Store Badge Button */}
              <a 
                href={settings.app_store_url}
                target="_blank"
                rel="noreferrer"
                onClick={handleStoreRedirect}
                className="w-full flex justify-center active:scale-95 transition-all"
              >
                <img 
                  src="https://upload.wikimedia.org/wikipedia/commons/3/3c/Download_on_the_App_Store_Badge.svg" 
                  alt="Download on the App Store" 
                  className="h-[40px] w-[135px] object-contain shadow-sm rounded-lg hover:shadow transition-shadow"
                />
              </a>

            </div>

            {/* Maybe Later link to close and continue */}
            <button 
              onClick={() => {
                setShowPromptModal(false);
                onMaybeLater();
              }}
              className="text-[10px] font-black text-slate-500 hover:text-ink text-center underline mt-3.5 transition-colors cursor-pointer"
            >
              Maybe later
            </button>

          </div>
        </div>
      )}

    </div>
  );
}
