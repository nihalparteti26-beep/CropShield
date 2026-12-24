import React, { useState } from "react";
import { HelpCircle } from "lucide-react";

interface InfoTooltipProps {
  title: string;
  description: string;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({ title, description }) => {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex items-center align-middle ml-1"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        aria-label={`${title}: ${description}`}
        className="text-[#4D6354] hover:text-[#174F35] cursor-pointer focus:outline-none"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="z-50 absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-60 rounded-xl bg-[#17281D] text-white p-2.5 text-[11px] font-normal leading-relaxed shadow-xl pointer-events-none"
        >
          <strong className="block text-[#E99A36] mb-0.5">{title}</strong>
          {description}
        </span>
      )}
    </span>
  );
};

export const SATISFACTION_COLOR = {
  text: (pct: number) =>
    pct >= 85 ? "text-emerald-700" : pct >= 50 ? "text-amber-700" : "text-rose-700",
  badge: (pct: number) =>
    pct >= 85
      ? "bg-emerald-100 text-emerald-800 border-emerald-200"
      : pct >= 50
      ? "bg-amber-100 text-amber-900 border-amber-200"
      : "bg-rose-100 text-rose-800 border-rose-200",
  bar: (pct: number) =>
    pct >= 85 ? "bg-emerald-600" : pct >= 50 ? "bg-amber-500" : "bg-rose-600",
  hex: (pct: number) =>
    pct >= 85 ? "#15803d" : pct >= 50 ? "#d97706" : "#dc2626",
};
