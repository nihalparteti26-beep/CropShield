import React, { useEffect, useState } from "react";
import {
  MapPin,
  Calendar,
  Droplets,
  IndianRupee,
  Sprout,
  ScanSearch,
  SlidersHorizontal,
  Bell,
  Bot,
  History,
  CloudSun,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Sparkles,
  GitCompare,
} from "lucide-react";
import { AuthUser } from "../types";
import { apiFetch } from "../utils/api";
import { useI18n } from "../i18n/I18nContext";

interface FarmerDashboardProps {
  user: AuthUser;
  onNavigate: (page: string, params?: any) => void;
}

export const FarmerDashboard: React.FC<FarmerDashboardProps> = ({ user, onNavigate }) => {
  const { t } = useI18n();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    apiFetch("/api/farm/dashboard")
      .then((res) => {
        if (mounted) setData(res);
      })
      .catch((err) => {
        if (mounted) setError(err.message || "Failed to load dashboard.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="p-6 max-w-6xl mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-24 bg-[#E8F3EA] rounded-3xl" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 bg-white rounded-2xl border border-[#dce8de]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-800">{error}</div>
      </div>
    );
  }

  const { farm, stats, weather, recent_scans, recent_plans, notifications, recommendations } = data;
  const todayStr = new Date().toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#174F35] to-[#287A4B] text-white rounded-3xl p-5 sm:p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[#E99A36] uppercase tracking-wider mb-1">
            {t("dashboardGreeting")}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{user.full_name}</h1>
          <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-[#DCEEE0]">
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#E99A36]" />
              {farm.location}
            </span>
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#E99A36]" />
              {todayStr}
            </span>
            <span className="flex items-center gap-1 bg-white/15 px-2.5 py-0.5 rounded-full font-semibold">
              <CloudSun className="w-3.5 h-3.5 text-[#E99A36]" />
              {weather.temperature_c}°C • {weather.condition_text}
              {!weather.is_live && " (Demo)"}
            </span>
          </div>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onNavigate("simulator", { autoRunDemo: true })}
            className="flex items-center gap-1.5 bg-[#E99A36] hover:bg-[#d88926] text-[#17281D] font-extrabold px-3.5 py-2 rounded-xl text-xs shadow-xs cursor-pointer"
          >
            <GitCompare className="w-4 h-4" />
            <span>Run Live Demo</span>
          </button>
          <button
            onClick={() => onNavigate("cropsense")}
            className="flex items-center gap-1.5 bg-[#123D29] hover:bg-[#0D2E1E] text-white font-bold px-3.5 py-2 rounded-xl text-xs border border-[#3FA36A] cursor-pointer"
          >
            <ScanSearch className="w-4 h-4 text-[#E99A36]" />
            <span>{t("qaScan")}</span>
          </button>
          <button
            onClick={() => onNavigate("agribalance")}
            className="flex items-center gap-1.5 bg-white hover:bg-[#E8F3EA] text-[#174F35] font-extrabold px-3.5 py-2 rounded-xl text-xs shadow-xs cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>{t("qaOptimise")}</span>
          </button>
          <button
            onClick={() => onNavigate("assistant")}
            className="flex items-center gap-1.5 bg-[#123D29] hover:bg-[#0D2E1E] text-white font-bold px-3.5 py-2 rounded-xl text-xs border border-[#3FA36A] cursor-pointer"
          >
            <Bot className="w-4 h-4 text-[#E99A36]" />
            <span>{t("qaChat")}</span>
          </button>
          <button
            onClick={() => onNavigate("history")}
            className="flex items-center gap-1.5 bg-[#123D29] hover:bg-[#0D2E1E] text-white font-bold px-3.5 py-2 rounded-xl text-xs border border-[#3FA36A] cursor-pointer"
          >
            <History className="w-4 h-4" />
            <span>{t("qaHistory")}</span>
          </button>
        </div>
      </div>

      {/* 8 Dashboard Statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { label: t("statLand"), value: `${stats.total_cultivated_land} Acres`, icon: Sprout, tone: "bg-[#E8F3EA] text-[#174F35]" },
          { label: t("statCrops"), value: `${stats.registered_crops_count} Crops`, icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700" },
          { label: t("statWater"), value: `${Number(stats.available_water_liters).toLocaleString()} L`, icon: Droplets, tone: "bg-sky-50 text-sky-700" },
          { label: t("statBudget"), value: `₹${Number(stats.remaining_budget_inr).toLocaleString()}`, icon: IndianRupee, tone: "bg-amber-50 text-amber-800" },
          { label: t("statHealth"), value: stats.crop_health_status, icon: AlertTriangle, tone: "bg-orange-50 text-orange-800" },
          { label: t("statScans"), value: `${stats.total_crop_scans} Scans`, icon: ScanSearch, tone: "bg-[#E8F3EA] text-[#174F35]" },
          { label: t("statPlans"), value: `${stats.active_allocation_plans} Plans`, icon: SlidersHorizontal, tone: "bg-teal-50 text-teal-800" },
          { label: t("statAlerts"), value: `${stats.pending_alerts} Unread`, icon: Bell, tone: "bg-rose-50 text-rose-700" },
        ].map((st) => {
          const Icon = st.icon;
          return (
            <div key={st.label} className="bg-white rounded-2xl p-4 border border-[#dce8de] shadow-2xs flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#55715E] truncate">{st.label}</p>
                <p className="text-base sm:text-lg font-extrabold text-[#174F35] mt-1 truncate">{st.value}</p>
              </div>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${st.tone}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </div>

      {/* 8 Dashboard Cards (2-column structured grid) */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* 1. Crop Health Overview */}
        <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-extrabold text-base text-[#174F35]">1. Crop Health Overview</h2>
            <button onClick={() => onNavigate("my_farm")} className="text-xs font-bold text-[#287A4B] hover:underline cursor-pointer">
              Manage Crops →
            </button>
          </div>
          <div className="space-y-2">
            {data.crops.map((c: any) => (
              <div key={c.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#F7FAF7] border border-[#e3eee5] text-xs">
                <div>
                  <span className="font-bold text-[#174F35]">{c.crop_name}</span>
                  <span className="text-[#55715E] ml-2">({c.area_acres} ac • {c.growth_stage})</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                    c.health_status?.toLowerCase().includes("healthy")
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {c.health_status}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Weather Snapshot */}
        <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-extrabold text-base text-[#174F35]">2. Weather Snapshot</h2>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${weather.is_live ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>
              {weather.is_live ? "Live API" : "Demo Fallback"}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2.5 text-center mb-3">
            <div className="bg-[#F7FAF7] p-2.5 rounded-xl border border-[#e3eee5]">
              <p className="text-[11px] text-[#55715E]">Temp</p>
              <p className="text-base font-extrabold text-[#174F35]">{weather.temperature_c}°C</p>
            </div>
            <div className="bg-[#F7FAF7] p-2.5 rounded-xl border border-[#e3eee5]">
              <p className="text-[11px] text-[#55715E]">Humidity</p>
              <p className="text-base font-extrabold text-[#174F35]">{weather.humidity_pct}%</p>
            </div>
            <div className="bg-[#F7FAF7] p-2.5 rounded-xl border border-[#e3eee5]">
              <p className="text-[11px] text-[#55715E]">Rain Prob</p>
              <p className="text-base font-extrabold text-sky-700">{weather.rainfall_probability_pct}%</p>
            </div>
          </div>
          <p className="text-[11px] text-[#4D6354]">{weather.status_message}</p>
          <button onClick={() => onNavigate("weather")} className="mt-3 text-xs font-bold text-[#287A4B] hover:underline cursor-pointer">
            View 5-Day Forecast →
          </button>
        </div>

        {/* 3. Water Availability & 4. Budget Overview */}
        <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs">
          <h2 className="font-extrabold text-base text-[#174F35] mb-3">3. Water Availability</h2>
          <p className="text-2xl font-extrabold text-sky-700">{Number(farm.available_water_liters).toLocaleString()} Liters</p>
          <p className="text-xs text-[#55715E] mt-1">Source: {farm.irrigation_source}</p>
          <div className="mt-3 bg-sky-50 border border-sky-200 rounded-xl p-3 text-xs text-sky-900">
            AgriBalance protects Flowering & Grain Filling stages first so scarce water yields maximum crop survival.
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs">
          <h2 className="font-extrabold text-base text-[#174F35] mb-3">4. Budget Overview</h2>
          <p className="text-2xl font-extrabold text-[#B86A0F]">₹{Number(farm.remaining_budget_inr).toLocaleString()}</p>
          <p className="text-xs text-[#55715E] mt-1">Available seasonal operating budget</p>
          <div className="mt-3 bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
            <span>Compare Normal vs Drought & Low Budget scenarios live.</span>
            <button
              onClick={() => onNavigate("simulator", { autoRunDemo: true })}
              className="bg-[#E99A36] hover:bg-[#d88926] text-[#17281D] font-extrabold px-3 py-1.5 rounded-lg text-[11px] cursor-pointer shrink-0"
            >
              Open Scenario Demo →
            </button>
          </div>
        </div>

        {/* 5. Recent Crop Scans */}
        <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-extrabold text-base text-[#174F35]">5. Recent Crop Scans</h2>
            <button onClick={() => onNavigate("history")} className="text-xs font-bold text-[#287A4B] hover:underline cursor-pointer">
              All Scans →
            </button>
          </div>
          {recent_scans.length === 0 ? (
            <p className="text-xs text-[#55715E]">No scans recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recent_scans.map((s: any) => (
                <div key={s.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F7FAF7] border border-[#e3eee5]">
                  <img src={s.image_path} alt={s.crop_name} className="w-12 h-12 rounded-xl object-cover border border-[#cfe0d2]" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-xs text-[#174F35]">{s.crop_name}</span>
                      {s.is_demo && <span className="text-[9px] bg-amber-100 text-amber-900 px-1.5 rounded font-bold">DEMO</span>}
                      {s.is_uncertain && <span className="text-[9px] bg-rose-100 text-rose-800 px-1.5 rounded font-bold">UNCERTAIN</span>}
                    </div>
                    <p className="text-[11px] text-[#4D6354] truncate">
                      {s.primary_cause} ({s.primary_confidence}%)
                    </p>
                  </div>
                  <button
                    onClick={() => onNavigate("agribalance", { linkedScanId: s.id })}
                    className="text-[11px] font-bold bg-[#174F35] text-white px-2.5 py-1.5 rounded-lg cursor-pointer shrink-0"
                  >
                    Optimise →
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 6. Recent Allocation Plans */}
        <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-extrabold text-base text-[#174F35]">6. Recent Allocation Plans</h2>
            <button onClick={() => onNavigate("agribalance")} className="text-xs font-bold text-[#287A4B] hover:underline cursor-pointer">
              New Plan →
            </button>
          </div>
          {recent_plans.length === 0 ? (
            <p className="text-xs text-[#55715E]">No allocation plans saved yet.</p>
          ) : (
            <div className="space-y-2.5">
              {recent_plans.map((p: any) => (
                <div key={p.id} className="p-3 rounded-xl bg-[#F7FAF7] border border-[#e3eee5] text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#174F35]">{p.scenario_name}</span>
                    {p.is_demo && <span className="text-[9px] bg-amber-100 text-amber-900 px-1.5 rounded font-bold">DEMO</span>}
                  </div>
                  <p className="text-[11px] text-[#4D6354] mt-1">
                    Water Used: {Number(p.total_water_used).toLocaleString()} / {Number(p.total_water_available).toLocaleString()} L •
                    Budget: ₹{Number(p.total_budget_used).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 7. Important Notifications */}
        <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-extrabold text-base text-[#174F35]">7. Important Notifications</h2>
            <button onClick={() => onNavigate("notifications")} className="text-xs font-bold text-[#287A4B] hover:underline cursor-pointer">
              View All →
            </button>
          </div>
          <div className="space-y-2">
            {notifications.slice(0, 4).map((n: any) => (
              <div key={n.id} className={`p-2.5 rounded-xl border text-xs ${n.is_read ? "bg-[#F7FAF7] border-[#e3eee5]" : "bg-[#FFF8EE] border-[#f6d098]"}`}>
                <p className="font-bold text-[#174F35]">{n.title}</p>
                <p className="text-[11px] text-[#4D6354] mt-0.5">{n.message}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 8. Farming Recommendations */}
        <div className="bg-[#E8F3EA] rounded-2xl p-5 border border-[#b4d6bc] shadow-2xs">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-5 h-5 text-[#174F35]" />
            <h2 className="font-extrabold text-base text-[#174F35]">8. Smart Farming Recommendations</h2>
          </div>
          <div className="space-y-2.5">
            {recommendations.map((rec: string, i: number) => (
              <div key={i} className="bg-white rounded-xl p-3 border border-[#c3dfc9] text-xs text-[#243329] leading-relaxed flex items-start gap-2">
                <ArrowRight className="w-4 h-4 text-[#287A4B] shrink-0 mt-0.5" />
                <span>{rec}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
