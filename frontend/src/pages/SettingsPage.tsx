import React, { useState } from "react";
import { Settings, Save, CheckCircle2 } from "lucide-react";
import { AuthUser, Language } from "../types";
import { apiFetch } from "../utils/api";
import { useI18n } from "../i18n/I18nContext";

interface SettingsPageProps {
  user: AuthUser;
  onUserUpdated: (user: AuthUser) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ user, onUserUpdated }) => {
  const { setLang } = useI18n();
  const [form, setForm] = useState({
    full_name: user.full_name,
    email: user.email || "",
    state: user.state,
    district: user.district,
    village: user.village,
    preferred_language: user.preferred_language as Language,
    total_land_area: String(user.total_land_area),
    soil_type: user.soil_type,
  });
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ user: AuthUser }>("/api/auth/profile", {
      method: "PUT",
      body: JSON.stringify({
        ...form,
        email: form.email.trim() || null,
        total_land_area: parseFloat(form.total_land_area) || 1.0,
      }),
    });
    setLang(res.user.preferred_language);
    onUserUpdated(res.user);
    setSaved(true);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto space-y-5 animate-fadeIn">
      <h1 className="text-2xl font-extrabold text-[#174F35] flex items-center gap-2">
        <Settings className="w-6 h-6 text-[#287A4B]" />
        <span>Profile & Settings</span>
      </h1>

      <form onSubmit={handleSave} className="bg-white rounded-3xl p-6 border border-[#dce8de] shadow-xs space-y-4 text-xs">
        {saved && (
          <div className="p-3 rounded-xl bg-[#E8F3EA] border border-[#b4d6bc] text-[#174F35] font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> Profile updated successfully!
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-3.5">
          <div>
            <label className="font-bold text-[#174F35] block mb-1">Full Name</label>
            <input
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>
          <div>
            <label className="font-bold text-[#174F35] block mb-1">Email</label>
            <input
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>
          <div>
            <label className="font-bold text-[#174F35] block mb-1">State</label>
            <input
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>
          <div>
            <label className="font-bold text-[#174F35] block mb-1">District</label>
            <input
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>
          <div>
            <label className="font-bold text-[#174F35] block mb-1">Village</label>
            <input
              value={form.village}
              onChange={(e) => setForm({ ...form, village: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>
          <div>
            <label className="font-bold text-[#174F35] block mb-1">Preferred Language</label>
            <select
              value={form.preferred_language}
              onChange={(e) => setForm({ ...form, preferred_language: e.target.value as Language })}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] bg-white"
            >
              <option value="en">English</option>
              <option value="hi">Hindi (हिन्दी)</option>
              <option value="malwi">Malwi (मालवी)</option>
            </select>
          </div>
          <div>
            <label className="font-bold text-[#174F35] block mb-1">Total Land Area (Acres)</label>
            <input
              type="number"
              step="0.1"
              value={form.total_land_area}
              onChange={(e) => setForm({ ...form, total_land_area: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>
          <div>
            <label className="font-bold text-[#174F35] block mb-1">Soil Type</label>
            <input
              value={form.soil_type}
              onChange={(e) => setForm({ ...form, soil_type: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>
        </div>

        <button type="submit" className="inline-flex items-center gap-1.5 bg-[#174F35] text-white font-bold px-5 py-2.5 rounded-xl cursor-pointer">
          <Save className="w-4 h-4" /> Save Profile
        </button>
      </form>
    </div>
  );
};
