import { ChevronLeft } from "lucide-react";
import { ReactNode } from "react";
import { useNavigate } from "react-router-dom";

interface HeaderProps {
  title: string;
  showBack?: boolean;
  onBack?: () => void;
  backTo?: string;
  trailing?: ReactNode;
}

export default function Header({ title, showBack, onBack, backTo, trailing }: HeaderProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (backTo) {
      navigate(backTo);
    } else {
      navigate(-1);
    }
  };

  return (
    <header 
      className="sticky top-0 z-10 px-4 transition-all"
      style={{
        display: "block",
        paddingTop: "15px",
        paddingBottom: "15px",
        background: "rgb(96 169 99 / var(--tw-text-opacity, 1))",
        marginBottom: "10px",
        color: "#fff"
      }}
    >
      <div className="flex items-center justify-between w-full">
        <div 
          className={`flex items-center gap-1.5 -ml-1 ${showBack ? "cursor-pointer active:opacity-75 transition-opacity" : ""}`}
          onClick={showBack ? handleBack : undefined}
        >
          {showBack && (
            <button type="button" aria-label="Go back" className="p-0.5 active:scale-95 transition-all text-white">
              <ChevronLeft size={22} className="text-white" />
            </button>
          )}
          <h1 className="font-display font-medium text-[15px] sm:text-base text-white">{title}</h1>
        </div>
        {trailing && <div className="text-white flex items-center">{trailing}</div>}
      </div>
    </header>
  );
}
