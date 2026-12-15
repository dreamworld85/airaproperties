interface SocialLinksProps {
  size?: "sm" | "md";
  className?: string;
}

const SOCIAL_ITEMS = [
  {
    name: "Facebook",
    href: "https://www.facebook.com/AiraPropertiesin/",
    icon: "/images/facebook.svg",
    scaleClass: "",
  },
  {
    name: "Instagram",
    href: "https://www.instagram.com/aira._properties/",
    icon: "/images/instagram.svg",
    scaleClass: "scale-[1.14]",
  },
  {
    name: "YouTube",
    href: "https://www.youtube.com/@AiraProperties",
    icon: "/images/youtube.svg",
    scaleClass: "",
  },
];

export default function SocialLinks({ size = "sm", className = "" }: SocialLinksProps) {
  const iconBoxClass = size === "md" ? "w-9 h-9" : "w-7 h-7";
  const gapClass = size === "md" ? "gap-4" : "gap-3";

  return (
    <div className={`flex flex-nowrap items-center ${gapClass} ${className}`}>
      {SOCIAL_ITEMS.map((item) => (
        <a
          key={item.name}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.name}
          title={item.name}
          className={`${iconBoxClass} rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center transition-transform duration-200 hover:scale-110 active:scale-95`}
        >
          <img
            src={item.icon}
            alt={item.name}
            className={`w-full h-full object-contain ${item.scaleClass}`}
          />
        </a>
      ))}
    </div>
  );
}
