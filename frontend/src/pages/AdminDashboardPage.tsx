import React, { useEffect, useState } from "react";
import { ShieldAlert, Users, Sprout, Settings, Bell, CheckCircle2 } from "lucide-react";
import { apiFetch } from "../utils/api";

export const AdminDashboardPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<"users" | "community" | "crops" | "settings">("users");
  const [broadcast, setBroadcast] = useState({ title: "", message: "" });
  const [newCrop, setNewCrop] = useState({
    crop_name: "",
    water_per_acre_liters: 40000,
    budget_per_acre_inr: 5000,
    optimal_temp_range: "20°C - 30°C",
    sensitive_stages: "Flowering",
    drought_tolerance: "Medium",
    notes: "",
  });
  const [msg, setMsg] = useState("");

  const load = () => {
    apiFetch("/api/admin/overview").then(setData);
  };

  useEffect(() => {
    load();
  }, []);

  const toggleUser = async (id: number) => {
    await apiFetch(`/api/admin/users/${id}/toggle-active`, { method: "POST" });
    load();
  };

  const togglePost = async (id: number) => {
    await apiFetch(`/api/admin/posts/${id}/toggle-moderate`, { method: "POST" });
    load();
  };

  const toggleReview = async (id: number) => {
    await apiFetch(`/api/admin/reviews/${id}/toggle-approve`, { method: "POST" });
    load();
  };

  const verifyReview = async (id: number) => {
    await apiFetch(`/api/admin/reviews/${id}/verify-outcome`, { method: "POST" });
    load();
  };

  const saveCropInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/admin/crop-knowledge", {
      method: "POST",
      body: JSON.stringify(newCrop),
    });
    setMsg("Crop Knowledge Base updated.");
    setNewCrop({ ...newCrop, crop_name: "" });
    load();
  };

  const updateSetting = async (key: string, value: string) => {
    await apiFetch("/api/admin/settings", {
      method: "POST",
      body: JSON.stringify({ key, value }),
    });
    setMsg(`Updated setting '${key}'.`);
    load();
  };

  const sendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch(
      `/api/admin/broadcast?title=${encodeURIComponent(broadcast.title)}&message=${encodeURIComponent(broadcast.message)}`,
      { method: "POST" }
    );
    setBroadcast({ title: "", message: "" });
    setMsg("Broadcast notification sent to all farmers.");
  };

  if (!data) return <div className="p-6 text-sm text-[#55715E]">Loading Admin Command Centre...</div>;

  const { stats, users, posts, reviews, crop_knowledge, settings } = data;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider bg-amber-100 text-amber-900 px-3 py-1 rounded-full">
            Administrator Control Panel
          </span>
          <h1 className="text-2xl font-extrabold text-[#174F35] mt-2 flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-[#287A4B]" />
            <span>Platform Governance & Analytics</span>
          </h1>
        </div>
        {msg && (
          <div className="bg-[#E8F3EA] border border-[#b4d6bc] text-[#174F35] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> {msg}
          </div>
        )}
      </div>

      {/* System Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          { label: "Farmers", value: stats.total_farmers },
          { label: "Experts", value: stats.total_experts },
          { label: "Crop Scans", value: stats.total_scans },
          { label: "LP Plans", value: stats.total_plans },
          { label: "Pending Reviews", value: stats.pending_expert_reviews },
          { label: "Community Posts", value: stats.community_posts },
          { label: "User Reviews", value: stats.total_reviews },
        ].map((st) => (
          <div key={st.label} className="bg-white rounded-2xl p-3.5 border border-[#dce8de] text-center shadow-2xs">
            <p className="text-[11px] text-[#55715E] font-semibold">{st.label}</p>
            <p className="text-xl font-extrabold text-[#174F35] mt-1">{st.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "users", label: "Manage Farmers & Experts", icon: Users },
          { id: "community", label: "Moderate Posts & Reviews", icon: ShieldAlert },
          { id: "crops", label: "Crop Knowledge Base", icon: Sprout },
          { id: "settings", label: "Settings & Broadcast", icon: Settings },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                tab === t.id ? "bg-[#174F35] text-white border-[#174F35]" : "bg-white border-[#cfe0d2] text-[#174F35]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "users" && (
        <div className="bg-white rounded-2xl p-5 border border-[#dce8de] overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-[#E8F3EA] text-[#174F35]">
                <th className="p-2.5 rounded-l-xl">Name</th>
                <th className="p-2.5">Mobile</th>
                <th className="p-2.5">Role</th>
                <th className="p-2.5">Location</th>
                <th className="p-2.5">Land</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5 rounded-r-xl">Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u: any) => (
                <tr key={u.id} className="border-b border-[#edf4ee]">
                  <td className="p-2.5 font-bold text-[#174F35]">{u.full_name}</td>
                  <td className="p-2.5">{u.mobile_number}</td>
                  <td className="p-2.5 uppercase font-bold">{u.role}</td>
                  <td className="p-2.5">{u.location}</td>
                  <td className="p-2.5">{u.total_land_area} ac</td>
                  <td className="p-2.5">
                    <span className={`px-2 py-0.5 rounded-full font-bold ${u.is_active ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                      {u.is_active ? "Active" : "Suspended"}
                    </span>
                  </td>
                  <td className="p-2.5">
                    <button
                      onClick={() => toggleUser(u.id)}
                      className="text-xs font-bold text-[#174F35] underline cursor-pointer"
                    >
                      {u.is_active ? "Suspend" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "community" && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl p-5 border border-[#dce8de] space-y-3">
            <h2 className="font-extrabold text-sm text-[#174F35]">Community Posts</h2>
            {posts.map((p: any) => (
              <div key={p.id} className="p-3 rounded-xl bg-[#F7FAF7] border border-[#e3eee5] flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-[#174F35] truncate">{p.title}</p>
                  <p className="text-[#55715E]">{p.crop_name} • {p.category}</p>
                </div>
                <button
                  onClick={() => togglePost(p.id)}
                  className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                    p.is_moderated ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {p.is_moderated ? "Hidden" : "Visible"}
                </button>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl p-5 border border-[#dce8de] space-y-3">
            <h2 className="font-extrabold text-sm text-[#174F35]">Reviews & Outcome Verification</h2>
            {reviews.map((r: any) => (
              <div key={r.id} className="p-3 rounded-xl bg-[#F7FAF7] border border-[#e3eee5] space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#174F35]">{r.target_type} ({r.rating}★)</span>
                  <div className="flex gap-2">
                    <button onClick={() => verifyReview(r.id)} className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-bold cursor-pointer">
                      {r.expert_verified ? "Verified ✓" : "Verify Outcome"}
                    </button>
                    <button onClick={() => toggleReview(r.id)} className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-bold cursor-pointer">
                      {r.is_approved ? "Approved" : "Hidden"}
                    </button>
                  </div>
                </div>
                <p className="text-[#395141]">{r.comment}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "crops" && (
        <div className="bg-white rounded-2xl p-5 border border-[#dce8de] space-y-4">
          <h2 className="font-extrabold text-base text-[#174F35]">Crop Agronomic Reference Table</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#E8F3EA] text-[#174F35]">
                  <th className="p-2 rounded-l-lg">Crop</th>
                  <th className="p-2">Water/Acre (L)</th>
                  <th className="p-2">Budget/Acre (₹)</th>
                  <th className="p-2">Optimal Temp</th>
                  <th className="p-2 rounded-r-lg">Drought Tolerance</th>
                </tr>
              </thead>
              <tbody>
                {crop_knowledge.map((k: any) => (
                  <tr key={k.id} className="border-b border-[#edf4ee]">
                    <td className="p-2 font-bold text-[#174F35]">{k.crop_name}</td>
                    <td className="p-2">{k.water_per_acre_liters.toLocaleString()}</td>
                    <td className="p-2">₹{k.budget_per_acre_inr.toLocaleString()}</td>
                    <td className="p-2">{k.optimal_temp_range}</td>
                    <td className="p-2">{k.drought_tolerance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form onSubmit={saveCropInfo} className="grid sm:grid-cols-5 gap-2.5 pt-3 border-t border-[#e3eee5] text-xs items-end">
            <input required placeholder="Crop Name" value={newCrop.crop_name} onChange={(e) => setNewCrop({ ...newCrop, crop_name: e.target.value })} className="px-3 py-2 rounded-xl border border-[#cfe0d2]" />
            <input type="number" required placeholder="Water/acre" value={newCrop.water_per_acre_liters} onChange={(e) => setNewCrop({ ...newCrop, water_per_acre_liters: Number(e.target.value) })} className="px-3 py-2 rounded-xl border border-[#cfe0d2]" />
            <input type="number" required placeholder="Budget/acre" value={newCrop.budget_per_acre_inr} onChange={(e) => setNewCrop({ ...newCrop, budget_per_acre_inr: Number(e.target.value) })} className="px-3 py-2 rounded-xl border border-[#cfe0d2]" />
            <input placeholder="Drought Tolerance" value={newCrop.drought_tolerance} onChange={(e) => setNewCrop({ ...newCrop, drought_tolerance: e.target.value })} className="px-3 py-2 rounded-xl border border-[#cfe0d2]" />
            <button type="submit" className="bg-[#174F35] text-white font-bold px-4 py-2 rounded-xl cursor-pointer">Save Crop Info</button>
          </form>
        </div>
      )}

      {tab === "settings" && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl p-5 border border-[#dce8de] space-y-3 text-xs">
            <h2 className="font-extrabold text-sm text-[#174F35]">Application Settings</h2>
            {settings.map((s: any) => (
              <div key={s.key} className="p-3 rounded-xl bg-[#F7FAF7] border border-[#e3eee5] space-y-1">
                <p className="font-bold text-[#174F35]">{s.key}</p>
                <p className="text-[#55715E]">{s.description}</p>
                <div className="flex gap-2 pt-1">
                  <input
                    defaultValue={s.value}
                    onBlur={(e) => updateSetting(s.key, e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#cfe0d2] bg-white"
                  />
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={sendBroadcast} className="bg-white rounded-2xl p-5 border border-[#dce8de] space-y-3 text-xs">
            <h2 className="font-extrabold text-sm text-[#174F35] flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[#E99A36]" /> Broadcast Farmer Alert
            </h2>
            <input
              required
              placeholder="Alert Title"
              value={broadcast.title}
              onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
            <textarea
              required
              rows={3}
              placeholder="Advisory message for all registered farmers..."
              value={broadcast.message}
              onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
            <button type="submit" className="bg-[#174F35] text-white font-bold px-4 py-2 rounded-xl cursor-pointer">
              Send Broadcast
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
