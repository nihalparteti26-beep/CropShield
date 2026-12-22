import React, { useEffect, useState } from "react";
import { Stethoscope, CheckCircle2, AlertTriangle, Send } from "lucide-react";
import { apiFetch, apiAssetUrl } from "../utils/api";

export const ExpertDashboardPage: React.FC = () => {
  const [cases, setCases] = useState<any[]>([]);
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<any | null>(null);
  const [form, setForm] = useState({
    status: "verified",
    verified_diagnosis: "",
    expert_comments: "",
    recommended_actions: "",
    resource_adjustment_advice: "",
  });
  const [msg, setMsg] = useState("");

  const loadCases = () => {
    apiFetch<{ cases: any[] }>(`/api/expert/cases?status_filter=${filter}`).then((res) => {
      setCases(res.cases || []);
      if (!selected && res.cases?.length > 0) {
        selectCase(res.cases[0]);
      }
    });
  };

  useEffect(() => {
    loadCases();
  }, [filter]);

  const selectCase = (c: any) => {
    setSelected(c);
    setMsg("");
    setForm({
      status: c.status === "pending" ? "verified" : c.status,
      verified_diagnosis: c.verified_diagnosis || c.ai_prediction?.primary_cause || "",
      expert_comments: c.expert_comments || "",
      recommended_actions: c.recommended_actions || "",
      resource_adjustment_advice: c.resource_adjustment_advice || "",
    });
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    await apiFetch(`/api/expert/cases/${selected.scan_id}/review`, {
      method: "POST",
      body: JSON.stringify(form),
    });
    setMsg("Verification & farmer recommendation submitted!");
    loadCases();
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider bg-sky-100 text-sky-900 px-3 py-1 rounded-full">
            Agricultural Expert Desk
          </span>
          <h1 className="text-2xl font-extrabold text-[#174F35] mt-2 flex items-center gap-2">
            <Stethoscope className="w-6 h-6 text-[#287A4B]" />
            <span>Pending Diagnosis Reviews & Uncertain Cases</span>
          </h1>
        </div>

        <div className="flex gap-2 text-xs">
          {["all", "pending", "verified", "needs_info"].map((st) => (
            <button
              key={st}
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 rounded-xl font-bold border cursor-pointer capitalize ${
                filter === st ? "bg-[#174F35] text-white border-[#174F35]" : "bg-white border-[#cfe0d2]"
              }`}
            >
              {st.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Case List */}
        <div className="lg:col-span-5 space-y-3">
          {cases.map((c) => (
            <button
              key={c.verification_id}
              onClick={() => selectCase(c)}
              className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-center gap-3 ${
                selected?.scan_id === c.scan_id
                  ? "bg-[#E8F3EA] border-[#174F35] shadow-xs"
                  : "bg-white border-[#dce8de] hover:border-[#287A4B]"
              }`}
            >
              <img
                src={apiAssetUrl(c.scan.image_path)}
                alt={c.scan.crop_name}
                className="w-16 h-16 rounded-xl object-cover border border-[#cfe0d2] shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-sm text-[#174F35]">{c.scan.crop_name}</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                      c.status === "pending"
                        ? "bg-amber-100 text-amber-900"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
                <p className="text-xs text-[#4D6354] truncate">
                  Farmer: {c.farmer.name} ({c.farmer.location})
                </p>
                <p className="text-[11px] text-[#174F35] font-semibold mt-0.5">
                  AI: {c.ai_prediction?.primary_cause} ({c.ai_prediction?.primary_confidence}%)
                  {c.ai_prediction?.is_uncertain && " ⚠️ Uncertain"}
                </p>
              </div>
            </button>
          ))}
        </div>

        {/* Case Inspection & Review Form */}
        <div className="lg:col-span-7">
          {!selected ? (
            <div className="bg-white rounded-2xl p-8 border border-[#dce8de] text-center text-sm text-[#55715E]">
              Select a crop case to inspect and submit verification.
            </div>
          ) : (
            <div className="bg-white rounded-3xl p-6 border border-[#dce8de] shadow-xs space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <img
                  src={apiAssetUrl(selected.scan.image_path)}
                  alt={selected.scan.crop_name}
                  className="w-full h-48 rounded-2xl object-cover border border-[#cfe0d2]"
                />
                <div className="text-xs space-y-1.5">
                  <h3 className="font-extrabold text-base text-[#174F35]">
                    {selected.scan.crop_name} ({selected.scan.plant_part})
                  </h3>
                  <p><strong>Farmer:</strong> {selected.farmer.name} ({selected.farmer.location})</p>
                  <p><strong>Growth Stage:</strong> {selected.scan.growth_stage}</p>
                  <p><strong>Weather:</strong> {selected.scan.weather_conditions} | Rain: {selected.scan.recent_rainfall_mm} mm</p>
                  <p><strong>Soil:</strong> {selected.soil.soil_type} (pH {selected.soil.ph_level ?? "N/A"}, N: {selected.soil.nitrogen_level ?? "N/A"})</p>
                  <p><strong>Symptoms:</strong> {selected.scan.visible_symptoms || "None stated"}</p>
                </div>
              </div>

              {selected.ai_prediction?.is_uncertain && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <strong>Uncertainty Reasons:</strong> {selected.ai_prediction.uncertainty_reasons?.join(" ")}
                  </div>
                </div>
              )}

              {msg && (
                <div className="p-3 rounded-xl bg-[#E8F3EA] border border-[#b4d6bc] text-xs font-bold text-[#174F35] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> {msg}
                </div>
              )}

              <form onSubmit={submitReview} className="space-y-3 text-xs pt-2 border-t border-[#e5efe7]">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-[#174F35] block mb-1">Verification Status</label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm({ ...form, status: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] bg-white"
                    >
                      <option value="verified">Verified</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="needs_info">Needs More Info / Photo</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-[#174F35] block mb-1">Verified Diagnosis *</label>
                    <input
                      required
                      value={form.verified_diagnosis}
                      onChange={(e) => setForm({ ...form, verified_diagnosis: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-[#174F35] block mb-1">Expert Comments *</label>
                  <textarea
                    required
                    rows={2}
                    value={form.expert_comments}
                    onChange={(e) => setForm({ ...form, expert_comments: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#174F35] block mb-1">Safe Recommended Actions *</label>
                  <textarea
                    required
                    rows={2}
                    value={form.recommended_actions}
                    onChange={(e) => setForm({ ...form, recommended_actions: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#174F35] block mb-1">Water & Resource Adjustment Advice</label>
                  <input
                    value={form.resource_adjustment_advice}
                    onChange={(e) => setForm({ ...form, resource_adjustment_advice: e.target.value })}
                    placeholder="e.g., Moderate irrigation and apply mulching"
                    className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 bg-[#174F35] hover:bg-[#287A4B] text-white font-bold px-5 py-2.5 rounded-xl cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Submit Verification & Notify Farmer
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
