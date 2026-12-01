import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { api } from "@/lib/api";

interface SupportChatPopupProps {
  onClose: () => void;
}

export default function SupportChatPopup({ onClose }: SupportChatPopupProps) {
  const [phone, setPhone] = useState("+91 9495126132");
  const [email, setEmail] = useState("support@airaproperties.in");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch contact details from admin settings
    Promise.all([
      api.fetchSetting("admin_contact_number").catch(() => null),
      api.fetchSetting("contact_email").catch(() => null),
    ]).then(([phoneRes, emailRes]) => {
      if (phoneRes?.value) setPhone(phoneRes.value);
      if (emailRes?.value) setEmail(emailRes.value);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  // Raw digits for tel/wa links
  const rawPhone = phone.replace(/\D/g, "");
  const waMessage = encodeURIComponent("Hi Aira Properties! I need support.");
  const waUrl = `https://wa.me/${rawPhone}?text=${waMessage}`;

  return (
    <div
      className="fixed inset-0 z-[999] flex flex-col overflow-y-auto"
      style={{
        background: "linear-gradient(160deg, #dff1fe 0%, #e0d8fe 52%, #f8e5f5 100%)",
      }}
    >
      {/* Close button */}
      <div className="flex justify-end px-5 pt-5 pt-safe">
        <button
          onClick={onClose}
          className="w-11 h-11 rounded-full bg-white/95 backdrop-blur flex items-center justify-center shadow-[0_4px_14px_rgba(15,23,42,0.1)] active:scale-95 transition-all cursor-pointer"
          aria-label="Close support"
        >
          <X size={20} strokeWidth={2} className="text-[#1f2937]" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 pb-14 gap-6">
        {/* Banner illustration */}
        <div className="w-full max-w-[260px] flex justify-center">
          <img
            src="/support_bnner.svg"
            alt="Support"
            className="w-full h-48 object-contain drop-shadow-xs"
          />
        </div>

        {/* Title & Subtitle */}
        <div className="text-center mt-1">
          <h2 className="text-[26px] leading-tight tracking-tight font-display">
            <span className="font-extrabold text-[#1e293b]">We're</span>
            <span className="font-normal text-[#34a853] ml-2">Here to Help!</span>
          </h2>
          <p className="text-[13.5px] text-[#64748b] mt-2 font-medium">
            Reach us anytime through any channel below
          </p>
        </div>

        {/* Unified Single White Card for all 3 Contact Options */}
        <div className="w-full max-w-[340px] bg-white/95 backdrop-blur-sm rounded-[18px] px-5 py-6 shadow-[0_10px_30px_-8px_rgba(100,116,139,0.16)] border border-white/80 flex flex-col gap-5 mt-1">
          {/* Phone — 24/7 Support */}
          <a
            href={`tel:${rawPhone}`}
            className="flex items-center gap-4 rounded-xl p-1 -m-1 active:scale-[0.98] transition-all cursor-pointer hover:bg-slate-50/80"
          >
            <div className="w-[52px] h-[52px] rounded-2xl bg-[#f4fbf6] border border-[#e7f6ec] flex items-center justify-center shrink-0">
              <img src="/online-chat.svg" alt="24/7 Support" className="w-8 h-8 object-contain" />
            </div>
            <div className="min-w-0 text-left">
              <p className="text-[11px] font-bold text-[#8e96a4] uppercase tracking-[0.04em] leading-tight">
                24/7 SUPPORT
              </p>
              <p className="font-medium text-[#28a75a] text-[15px] mt-0.5 leading-snug truncate">
                {loading ? "Loading..." : phone}
              </p>
            </div>
          </a>

          {/* WhatsApp */}
          <a
            href={waUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-4 rounded-xl p-1 -m-1 active:scale-[0.98] transition-all cursor-pointer hover:bg-slate-50/80"
          >
            <div className="w-[52px] h-[52px] rounded-2xl bg-[#f4fbf6] border border-[#e7f6ec] flex items-center justify-center shrink-0">
              <img src="/whatsapp.svg" alt="WhatsApp" className="w-8 h-8 object-contain" />
            </div>
            <div className="min-w-0 text-left">
              <p className="text-[11px] font-bold text-[#8e96a4] uppercase tracking-[0.04em] leading-tight">
                WHATSAPP
              </p>
              <p className="font-medium text-[#28a75a] text-[15px] mt-0.5 leading-snug">
                Support Available
              </p>
            </div>
          </a>

          {/* Email Us */}
          <a
            href={`mailto:${email}`}
            className="flex items-center gap-4 rounded-xl p-1 -m-1 active:scale-[0.98] transition-all cursor-pointer hover:bg-slate-50/80"
          >
            <div className="w-[52px] h-[52px] rounded-2xl bg-[#f8f5ff] border border-[#eee7fc] flex items-center justify-center shrink-0">
              <img src="/message.svg" alt="Email Us" className="w-8 h-8 object-contain" />
            </div>
            <div className="min-w-0 text-left">
              <p className="text-[11px] font-bold text-[#8e96a4] uppercase tracking-[0.04em] leading-tight">
                EMAIL US
              </p>
              <p className="font-medium text-[#2b65d9] text-[15px] mt-0.5 leading-snug truncate">
                {loading ? "Loading..." : email}
              </p>
            </div>
          </a>
        </div>
      </div>
    </div>
  );
}
