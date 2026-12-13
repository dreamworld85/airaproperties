import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Share2, X } from "lucide-react";

const PLAY_STORE_PACKAGE_ID = "airaproperties.in";
const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE_ID}`;
const DISMISSED_KEY = "aira_android_app_banner_dismissed_at";
const DISMISS_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours

interface RelatedApplication {
  id?: string;
  platform?: string;
  url?: string;
}

interface NavigatorWithExtensions extends Navigator {
  userAgentData?: {
    platform?: string;
  };
  getInstalledRelatedApps?: () => Promise<RelatedApplication[]>;
}

interface AiraWindow extends Window {
  AiraNativeApp?: {
    isNativeApp?: () => boolean;
  };
  __airaNativeChannel?: unknown;
  __AIRA_NATIVE_FCM_TOKEN?: string;
}

function isAndroidDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as NavigatorWithExtensions;
  const ua = nav.userAgent || "";
  const platform = nav.userAgentData?.platform || "";
  return /Android/i.test(ua) || /Android/i.test(platform);
}

function isRunningInsideInstalledApp(): boolean {
  if (typeof window === "undefined") return true;
  const win = window as AiraWindow;

  if (
    win.AiraNativeApp ||
    win.__airaNativeChannel ||
    win.__AIRA_NATIVE_FCM_TOKEN
  ) {
    return true;
  }

  if (
    typeof document !== "undefined" &&
    (document.referrer.startsWith(`android-app://${PLAY_STORE_PACKAGE_ID}`) ||
      document.referrer.startsWith("android-app://com.airaproperties.admin"))
  ) {
    return true;
  }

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

export default function AndroidAppInstallBanner() {
  const location = useLocation();
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);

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

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function evaluateBannerEligibility() {
      // 1. Only show on Android phones / Android browsers
      if (!isAndroidDevice()) return;

      // 2. Never show if already running inside the native Android app or standalone PWA
      if (isRunningInsideInstalledApp()) return;

      // 3. Respect recent user dismissal (24 hours)
      try {
        const dismissedAt = localStorage.getItem(DISMISSED_KEY);
        if (dismissedAt) {
          const elapsed = Date.now() - parseInt(dismissedAt, 10);
          if (!Number.isNaN(elapsed) && elapsed < DISMISS_COOLDOWN_MS) {
            return;
          }
        }
      } catch {
        // Ignore storage restrictions
      }

      // 4. Use Chrome's Installed Related Apps API to hide when the Play Store app is already installed
      const nav = navigator as NavigatorWithExtensions;
      if (typeof nav.getInstalledRelatedApps === "function") {
        try {
          const relatedApps = await nav.getInstalledRelatedApps();
          const alreadyInstalled = relatedApps.some(
            (app) =>
              app.id === PLAY_STORE_PACKAGE_ID ||
              (app.platform === "play" &&
                typeof app.url === "string" &&
                app.url.includes(PLAY_STORE_PACKAGE_ID)) ||
              app.platform === "webapp"
          );
          if (alreadyInstalled) return;
        } catch {
          // API unavailable or blocked; fall through to showing the banner
        }
      }

      if (cancelled) return;

      // Short delay so the initial loader clears and any WebView bridge injection settles
      timer = setTimeout(() => {
        if (!cancelled && !isRunningInsideInstalledApp()) {
          setVisible(true);
        }
      }, 700);
    }

    evaluateBannerEligibility();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [isExcludedRoute]);

  const handleClose = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, Date.now().toString());
    } catch {
      // Ignore storage errors
    }
    setVisible(false);
  };

  const handleShare = async () => {
    const shareData = {
      title: "Aira Properties",
      text: "Discover, Buy, Sell, and Lease properties across India. Download the Aira Properties app on Google Play:",
      url: PLAY_STORE_URL,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(PLAY_STORE_URL);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Ignore clipboard failures
    }
  };

  if (!visible || isExcludedRoute) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Install Aira Properties Android App"
      className="fixed top-0 left-0 right-0 z-[110] px-2.5 pt-2.5 pointer-events-none"
    >
      <div className="pointer-events-auto relative mx-auto w-full max-w-[460px] bg-white rounded-[12px] shadow-[0_8px_28px_rgba(15,23,42,0.18)] border border-slate-200/90 animate-fade-in-down font-sans overflow-hidden">
        {/* Full Notification Card Clickable Link to Google Play Store */}
        <a
          href={PLAY_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Install Aira Properties on Google Play"
          className="flex items-center gap-3.5 px-3.5 py-3.5 sm:px-4 sm:py-4 no-underline cursor-pointer active:bg-slate-50/80 transition-colors"
        >
          {/* App Icon */}
          <div className="shrink-0 w-[78px] h-[78px] sm:w-[88px] sm:h-[88px] rounded-[20px] bg-[#eef9fe] shadow-[0_2px_10px_rgba(15,23,42,0.10)] border border-sky-100/80 overflow-hidden">
            <img
              src="/app-icon.png"
              alt="Aira Properties"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/app-icon.svg";
              }}
            />
          </div>

          {/* App Info & Actions */}
          <div className="flex-1 min-w-0 text-left">
            <h3 className="text-[20px] sm:text-[22px] font-semibold text-[#202124] leading-[1.15] tracking-[-0.015em] pr-8 truncate">
              Aira Properties
            </h3>

            {/* Google Play Badge Row */}
            <div className="mt-1 flex items-center gap-1.5">
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4 shrink-0"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M3.609 1.814L13.792 12 3.61 22.186a1.75 1.75 0 0 1-.61-1.335V3.149c0-.517.224-.998.609-1.335z"
                />
                <path
                  fill="#34A853"
                  d="M17.27 8.522L13.792 12 3.609 1.814c.385-.336.93-.47 1.473-.285l.093.038 12.095 6.955z"
                />
                <path
                  fill="#FBBC04"
                  d="M20.43 10.34c1.093.628 1.093 2.692 0 3.32l-3.16 1.818L13.792 12l3.478-3.478 3.16 1.818z"
                />
                <path
                  fill="#EA4335"
                  d="M13.792 12l3.478 3.478-12.095 6.955-.093.038a1.55 1.55 0 0 1-1.473-.285L13.792 12z"
                />
              </svg>
              <span className="text-[13px] font-normal text-[#5F6368] leading-none">
                Google Play
              </span>
            </div>

            {/* Install + Share Action Row */}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center justify-center bg-[#01875F] hover:bg-[#01704F] active:scale-[0.98] text-white text-[12.5px] font-semibold px-4 py-1.5 rounded-[6px] shadow-xs transition-all">
                Install App
              </span>

              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleShare();
                }}
                className="relative z-10 inline-flex items-center gap-1.5 text-[#01875F] hover:text-[#01704F] active:scale-95 text-[12px] font-semibold py-1 cursor-pointer transition-all bg-transparent border-0"
              >
                <Share2 size={14} strokeWidth={2.2} />
                <span>{copied ? "Copied!" : "Share"}</span>
              </button>
            </div>

            {/* Tagline */}
            <p className="mt-2 text-[11.5px] sm:text-[12.5px] text-[#3c4e66] leading-[1.35] font-normal">
              Discover, Buy, Sell, and Lease properties across India.
            </p>
          </div>
        </a>

        {/* Green Square Close Button (top-right, matching reference) */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close app install notification"
          className="absolute top-2 right-2 z-20 w-7 h-7 bg-[#38A852] hover:bg-[#2f9446] active:scale-95 text-white rounded-[2px] flex items-center justify-center transition-all cursor-pointer shadow-xs"
        >
          <X size={16} strokeWidth={2.2} />
        </button>
      </div>
    </div>
  );
}
