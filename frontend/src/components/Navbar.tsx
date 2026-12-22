import React, { useState } from "react";
import {
  ShieldCheck,
  Globe,
  Menu,
  X,
  User,
  LogIn,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { AuthUser, Language } from "../types";
import { useI18n } from "../i18n/I18nContext";

interface NavbarProps {
  user: AuthUser | null;
  currentPage: string;
  onNavigate: (page: string) => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user,
  currentPage,
  onNavigate,
  sidebarCollapsed,
  onToggleSidebar,
}) => {
  const { lang, setLang, t } = useI18n();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { id: "home", label: t("navHome") },
    { id: "cropsense", label: t("navCropSense") },
    { id: "agribalance", label: t("navAgriBalance") },
    { id: "assistant", label: t("navKisanSaathi") },
    { id: "weather", label: t("navWeather") },
    { id: "community", label: t("navCommunity") },
    { id: "about", label: t("navAbout") },
  ];

  const handleLinkClick = (id: string) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="bg-[#174F35] text-white border-b border-[#113C28] sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">
        {/* Left: Sidebar toggle (when logged in) + Logo */}
        <div className="flex items-center gap-2.5 flex-shrink-0">
          {user && (
            <button
              onClick={onToggleSidebar}
              className="p-2 rounded-xl bg-[#1F6343] hover:bg-[#287A4B] text-[#E8F3EA] transition-colors cursor-pointer"
              title="Toggle Sidebar"
              aria-label="Toggle Sidebar"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          )}

          <button
            onClick={() => handleLinkClick("home")}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-sm border border-[#BFE0C7] flex-shrink-0">
              <ShieldCheck className="w-6 h-6 text-[#174F35]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                  CropShield
                </span>
                {user && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#287A4B] text-[#E8F3EA] border border-[#3E9363] uppercase tracking-wider">
                    {user.role}
                  </span>
                )}
              </div>
              <p className="text-[10.5px] text-[#BFE0C7] hidden sm:block leading-none mt-0.5">
                {t("tagline")}
              </p>
            </div>
          </button>
        </div>

        {/* Center Navigation Links (Desktop) */}
        <nav className="hidden xl:flex items-center gap-1 bg-[#12402B] p-1 rounded-2xl border border-[#236947]">
          {navLinks.map((link) => {
            const active = currentPage === link.id;
            return (
              <button
                key={link.id}
                onClick={() => handleLinkClick(link.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-white text-[#174F35] shadow-xs font-bold"
                    : "text-[#DCF0E0] hover:bg-[#1E5D3F]"
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Language Selector + Profile / Login + Mobile Toggle */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Language Selector */}
          <div className="relative flex items-center bg-[#12402B] border border-[#287A4B] rounded-xl px-2 py-1">
            <Globe className="w-3.5 h-3.5 text-[#E99A36] mr-1.5 shrink-0" />
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as Language)}
              aria-label="Language Selector"
              className="bg-transparent text-xs font-semibold text-white outline-none cursor-pointer pr-1"
            >
              <option value="en" className="text-[#243329]">English</option>
              <option value="hi" className="text-[#243329]">हिन्दी (Hindi)</option>
              <option value="malwi" className="text-[#243329]">मालवी (Malwi)</option>
            </select>
            <ChevronDown className="w-3 h-3 text-[#BFE0C7] pointer-events-none" />
          </div>

          {user ? (
            <button
              onClick={() =>
                handleLinkClick(
                  user.role === "expert"
                    ? "expert_dashboard"
                    : user.role === "admin"
                    ? "admin_dashboard"
                    : "dashboard"
                )
              }
              className="flex items-center gap-2 bg-[#287A4B] hover:bg-[#328E59] text-white px-3 py-1.5 rounded-xl text-xs font-bold border border-[#3FA36A] transition-all cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-[#E99A36]" />
              <span className="hidden sm:inline max-w-[120px] truncate">{user.full_name}</span>
              <span className="sm:hidden">{t("navProfile")}</span>
            </button>
          ) : (
            <button
              onClick={() => handleLinkClick("login")}
              className="flex items-center gap-1.5 bg-[#E99A36] hover:bg-[#d88926] text-[#14261B] px-3.5 py-1.5 rounded-xl text-xs font-extrabold shadow-xs transition-all cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t("navLogin")}</span>
            </button>
          )}

          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="xl:hidden p-2 rounded-xl bg-[#1F6343] hover:bg-[#287A4B] text-white cursor-pointer"
            aria-label="Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Nav Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden bg-[#12402B] border-t border-[#236947] px-4 py-3 flex flex-wrap gap-2 animate-fadeIn">
          {navLinks.map((link) => (
            <button
              key={link.id}
              onClick={() => handleLinkClick(link.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                currentPage === link.id
                  ? "bg-white text-[#174F35] font-bold"
                  : "bg-[#195338] text-[#E8F3EA]"
              }`}
            >
              {link.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
};
