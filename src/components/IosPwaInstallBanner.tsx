import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { PlusSquare, X } from "lucide-react";

const DISMISSED_KEY = "aira_ios_pwa_banner_dismissed_at";
const DISMISS_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours

interface IosNavigator extends Navigator {
  standalone?: boolean;
}

function isIosPhoneOrDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  // Explicitly exclude Android
  if (/Android/i.test(ua)) return false;

  const isIosUA = /iPhone|iPad|iPod/i.test(ua);
  const isIpadDesktopMode =
    navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;

  return isIosUA || isIpadDesktopMode;
}

function isRunningAsInstalledPwa(): boolean {
  if (typeof window === "undefined") return true;
  const nav = navigator as IosNavigator;
  if (nav.standalone === true) return true;

  if (
    typeof window.matchMedia === "function" &&
    (window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches ||
      window.matchMedia("(display-mode: minimal-ui)").matches)
  ) {
    return true;
  }

  return false;
}

export default function IosPwaInstallBanner() {
  const location = useLocation();
  const [visible, setVisible] = useState(false);

  const isExcludedRoute =
    location.pathname.startsWith("/admin") ||
    location.pathname === "/app" ||
    location.pathname.startsWith("/app/") ||
    location.pathname === "/myapp" ||
    location.pathname.startsWith("/myapp/") ||
    location.pathname === "/download" ||
    location.pathname === "/download-app";

  useEffect(() => {
    if (isExcludedRoute) {
      setVisible(false);
      return;
    }

    // 1. Show PWA install notification ONLY on iPhone / iOS devices
    if (!isIosPhoneOrDevice()) return;

    // 2. Hide if already installed and opened from Home Screen
    if (isRunningAsInstalledPwa()) return;

    // 3. Respect 24-hour dismissal
    try {
      const dismissedAt = localStorage.getItem(DISMISSED_KEY);
      if (dismissedAt) {
        const elapsed = Date.now() - parseInt(dismissedAt, 10);
        if (!Number.isNaN(elapsed) && elapsed < DISMISS_COOLDOWN_MS) {
          return;
        }
      }
    } catch {
      // Ignore storage errors
    }

    const timer = setTimeout(() => {
      if (!isRunningAsInstalledPwa()) {
        setVisible(true);
      }
    }, 700);

    return () => clearTimeout(timer);
  }, [isExcludedRoute]);

  const handleClose = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, Date.now().toString());
    } catch {
      // Ignore storage errors
    }
    setVisible(false);
  };

  if (!visible || isExcludedRoute) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Install Aira Properties Web App on iPhone"
      className="fixed top-0 left-0 right-0 z-[110] px-2.5 pt-2.5 pointer-events-none"
    >
      <div className="pointer-events-auto relative mx-auto w-full max-w-[460px] bg-white rounded-[12px] shadow-[0_8px_28px_rgba(15,23,42,0.18)] border border-slate-200/90 px-3.5 py-3.5 sm:px-4 sm:py-4 animate-fade-in-down font-sans">
        {/* Green Square Close Button (top-right) */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close iOS install notification"
          className="absolute top-2 right-2 z-20 w-7 h-7 bg-[#38A852] hover:bg-[#2f9446] active:scale-95 text-white rounded-[2px] flex items-center justify-center transition-all cursor-pointer shadow-xs"
        >
          <X size={16} strokeWidth={2.2} />
        </button>

        <div className="flex items-center gap-3.5">
          {/* App Icon */}
          <div className="shrink-0 w-[76px] h-[76px] sm:w-[84px] sm:h-[84px] rounded-[18px] bg-[#eef9fe] shadow-[0_2px_10px_rgba(15,23,42,0.10)] border border-sky-100/80 overflow-hidden">
            <img
              src="/app-icon.png"
              alt="Aira Properties"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/app-icon.svg";
              }}
            />
          </div>

          {/* App Info & iOS Add to Home Screen Instructions */}
          <div className="flex-1 min-w-0 text-left">
            <h3 className="text-[19px] sm:text-[21px] font-semibold text-[#202124] leading-[1.15] tracking-[-0.015em] pr-8 truncate">
              Aira Properties
            </h3>

            <p className="mt-0.5 text-[12px] font-medium text-[#01875F] leading-snug">
              Install Web App on iPhone
            </p>

            {/* Step-by-step iOS Safari Add to Home Screen hint */}
            <div className="mt-2 rounded-[8px] bg-[#f4fbf6] border border-[#d7f0de] px-2.5 py-1.5 text-[11.5px] text-[#202124] leading-snug space-y-1">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-[#01875F]">1.</span>
                <span>Tap</span>
                <span
                  className="inline-flex items-center justify-center w-5 h-5 rounded bg-white border border-slate-200 text-[#007AFF] shrink-0"
                  aria-label="Share icon"
                >
                  {/* Authentic iOS Share icon */}
                  <svg
                    viewBox="0 0 24 24"
                    className="w-3.5 h-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 3v12" />
                    <path d="m8 7 4-4 4 4" />
                    <path d="M4 13v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" />
                  </svg>
                </span>
                <span className="font-semibold">Share</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-[#01875F]">2.</span>
                <span>Tap</span>
                <PlusSquare
                  size={14}
                  className="text-[#01875F] shrink-0"
                  aria-hidden="true"
                />
                <span className="font-semibold">Add to Home Screen</span>
              </div>
            </div>

            <p className="mt-1.5 text-[11px] text-[#3c4e66] leading-[1.3]">
              Discover, Buy, Sell, and Lease properties across India.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
