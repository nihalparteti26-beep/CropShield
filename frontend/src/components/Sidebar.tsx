import React from "react";
import {
  LayoutDashboard,
  Sprout,
  ScanSearch,
  History,
  SlidersHorizontal,
  GitCompare,
  Bot,
  CloudSun,
  Users,
  Star,
  Award,
  Bell,
  Settings,
  LogOut,
  Stethoscope,
  ShieldAlert,
  CheckCircle2,
  User,
} from "lucide-react";
import { AuthUser } from "../types";
import { useI18n } from "../i18n/I18nContext";

interface SidebarProps {
  user: AuthUser;
  currentPage: string;
  collapsed: boolean;
  unreadNotifications: number;
  onNavigate: (page: string) => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  currentPage,
  collapsed,
  unreadNotifications,
  onNavigate,
  onLogout,
}) => {
  const { t } = useI18n();

  const items = [
    ...(user.role === "expert"
      ? [{ id: "expert_dashboard", label: t("sideExpertPanel"), icon: Stethoscope, badge: "EXPERT" }]
      : []),
    ...(user.role === "admin"
      ? [{ id: "admin_dashboard", label: t("sideAdminPanel"), icon: ShieldAlert, badge: "ADMIN" }]
      : []),
    { id: "dashboard", label: t("sideDashboard"), icon: LayoutDashboard },
    { id: "my_farm", label: t("sideMyFarm"), icon: Sprout },
    { id: "cropsense", label: t("sideScanner"), icon: ScanSearch, badge: "AI" },
    { id: "history", label: t("sideHistory"), icon: History },
    { id: "agribalance", label: t("sideOptimizer"), icon: SlidersHorizontal, badge: "LP" },
    { id: "simulator", label: t("sideSimulator"), icon: GitCompare },
    { id: "assistant", label: t("sideAssistant"), icon: Bot },
    { id: "weather", label: t("sideWeather"), icon: CloudSun },
    { id: "community", label: t("sideCommunity"), icon: Users },
    { id: "reviews", label: t("sideReviews"), icon: Star },
    { id: "rewards", label: t("sideRewards"), icon: Award },
    {
      id: "notifications",
      label: t("sideNotifications"),
      icon: Bell,
      badge: unreadNotifications > 0 ? String(unreadNotifications) : undefined,
    },
    { id: "settings", label: t("sideSettings"), icon: Settings },
  ];

  if (collapsed) {
    return (
      <aside className="hidden md:flex w-16 bg-[#f8faf8] border-r border-[#dce8de] py-4 flex-col items-center gap-2 shrink-0">
        {items.map((item) => {
          const Icon = item.icon;
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              title={item.label}
              className={`p-2.5 rounded-xl transition-all cursor-pointer relative ${
                active
                  ? "bg-[#174F35] text-white shadow-xs"
                  : "text-[#355A43] hover:bg-[#E8F3EA]"
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.badge && unreadNotifications > 0 && item.id === "notifications" && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#E99A36] text-[9px] font-bold text-[#174F35] flex items-center justify-center">
                  {unreadNotifications}
                </span>
              )}
            </button>
          );
        })}
        <button
          onClick={onLogout}
          title={t("sideLogout")}
          className="mt-auto p-2.5 rounded-xl text-red-700 hover:bg-red-50 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside className="w-full md:w-64 bg-[#f8faf8] border-r border-[#dce8de] p-3.5 flex flex-col gap-3 shrink-0">
      {/* User Profile Card matching AnnDwar */}
      <div className="bg-white rounded-2xl p-3 border border-[#d6e4d9] shadow-2xs">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-full bg-[#E8F3EA] border border-[#b6d8be] flex items-center justify-center text-[#174F35] shrink-0">
            <User className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <span className="font-bold text-sm text-[#174F35] truncate">{user.full_name}</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-[#287A4B] shrink-0" />
            </div>
            <p className="text-[11px] text-[#55715E] truncate">
              {user.village}, {user.district}
            </p>
          </div>
        </div>
        {user.role === "farmer" && (
          <div className="mt-2.5 pt-2 border-t border-[#ebf2ec] flex items-center justify-between text-[11px]">
            <span className="text-[#55715E] font-medium">Green Points</span>
            <span className="font-extrabold text-[#174F35] bg-[#E8F3EA] px-2 py-0.5 rounded-full">
              🌱 {user.green_points} pts
            </span>
          </div>
        )}
      </div>

      {/* Menu */}
      <nav className="flex flex-col gap-1" aria-label="Dashboard Sidebar">
        {items.map((item) => {
          const Icon = item.icon;
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
                active
                  ? "bg-[#174F35] text-white shadow-xs"
                  : "text-[#294937] hover:bg-[#E8F3EA] hover:text-[#174F35]"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#E99A36]" : "text-[#287A4B]"}`} />
                <span className="truncate">{item.label}</span>
              </div>
              {item.badge && (
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${
                    active
                      ? "bg-[#287A4B] text-[#E8F3EA]"
                      : "bg-[#E8F3EA] text-[#174F35] border border-[#c3dfc9]"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        <button
          onClick={onLogout}
          className="mt-2 w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-700 hover:bg-red-50 transition-all text-left cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>{t("sideLogout")}</span>
        </button>
      </nav>

      {/* CropShield USP Banner */}
      <div className="mt-auto bg-[#E8F3EA] border border-[#c3dfc9] rounded-2xl p-3 text-[11px] text-[#174F35]">
        <p className="font-bold mb-1">Crop-to-Resource Loop</p>
        <p className="text-[#345c44] leading-relaxed">
          Scan crops in CropSense AI and directly optimise water & budget in AgriBalance.
        </p>
      </div>
    </aside>
  );
};
