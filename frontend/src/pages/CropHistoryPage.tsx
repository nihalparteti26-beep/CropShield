import React, { useEffect, useState } from "react";
import { History, ArrowRight, CheckCircle2, ShieldAlert, MessageSquare } from "lucide-react";
import { apiFetch, apiAssetUrl } from "../utils/api";
import { CropScanRecord } from "../types";

interface CropHistoryPageProps {
  onNavigate: (page: string, params?: any) => void;
}

export const CropHistoryPage: React.FC<CropHistoryPageProps> = ({ onNavigate }) => {
  const [scans, setScans] = useState<CropScanRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackMap, setFeedbackMap] = useState<Record<number, string>>({});
  const [savedId, setSavedId] = useState<number | null>(null);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ scans: CropScanRecord[] }>("/api/cropsense/history");
      setScans(res.scans || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const saveFeedback = async (scanId: number) => {
    const text = feedbackMap[scanId];
    if (!text?.trim()) return;
    await apiFetch(`/api/cropsense/history/${scanId}/feedback`, {
      method: "POST",
      body: JSON.stringify({ farmer_feedback: text }),
    });
    setSavedId(scanId);
    loadHistory();
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5 animate-fadeIn">
      <div>
        <h1 className="text-2xl font-extrabold text-[#174F35] flex items-center gap-2">
          <History className="w-6 h-6 text-[#287A4B]" />
          <span>Crop Health History & Expert Verifications</span>
        </h1>
        <p className="text-xs text-[#55715E] mt-1">
          Compare past scans, view agricultural expert comments, and send any report directly to AgriBalance.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-[#55715E]">Loading scan history...</p>
      ) : scans.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 border border-[#dce8de] text-center text-sm text-[#55715E]">
          No crop scans saved yet. Run your first scan in CropSense AI!
        </div>
      ) : (
        <div className="space-y-4">
          {scans.map((s) => (
            <div key={s.id} className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs grid md:grid-cols-12 gap-4">
              <div className="md:col-span-3">
                <img
                  src={apiAssetUrl(s.image_path)}
                  alt={s.crop_name}
                  className="w-full h-36 rounded-xl object-cover border border-[#cfe0d2]"
                />
                <p className="text-[11px] text-[#55715E] mt-2">
                  {new Date(s.created_at).toLocaleString()}
                </p>
              </div>

              <div className="md:col-span-9 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-base text-[#174F35]">
                      {s.crop_name} • {s.plant_part} ({s.growth_stage})
                    </h3>
                    {s.is_demo && (
                      <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full">DEMO</span>
                    )}
                    {s.diagnosis?.is_uncertain && (
                      <span className="text-[10px] font-bold bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" /> Uncertain
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => onNavigate("agribalance", { linkedScanId: s.id })}
                    className="inline-flex items-center gap-1 bg-[#174F35] text-white font-bold px-3 py-1.5 rounded-xl text-xs cursor-pointer"
                  >
                    <span>Optimise in AgriBalance</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {s.diagnosis && (
                  <div className="flex flex-wrap gap-2">
                    {s.diagnosis.top_causes.map((c, idx) => (
                      <span
                        key={c.cause}
                        className={`text-xs px-2.5 py-1 rounded-xl font-bold border ${
                          idx === 0
                            ? "bg-[#E8F3EA] text-[#174F35] border-[#b4d6bc]"
                            : "bg-[#F7FAF7] text-[#4D6354] border-[#dce8de]"
                        }`}
                      >
                        {c.cause}: {c.confidence}%
                      </span>
                    ))}
                  </div>
                )}

                {s.expert_verification && (
                  <div
                    className={`p-3 rounded-xl border text-xs ${
                      s.expert_verification.status === "verified"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                        : "bg-sky-50 border-sky-200 text-sky-900"
                    }`}
                  >
                    <p className="font-extrabold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Expert Status: {s.expert_verification.status.toUpperCase()}
                      {s.expert_verification.verified_diagnosis && ` — ${s.expert_verification.verified_diagnosis}`}
                    </p>
                    {s.expert_verification.expert_comments && (
                      <p className="mt-1">{s.expert_verification.expert_comments}</p>
                    )}
                  </div>
                )}

                {/* Farmer Feedback */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <MessageSquare className="w-3.5 h-3.5 text-[#55715E]" />
                  <input
                    type="text"
                    placeholder={s.farmer_feedback || "Add your observation or outcome note..."}
                    value={feedbackMap[s.id] ?? s.farmer_feedback ?? ""}
                    onChange={(e) => setFeedbackMap({ ...feedbackMap, [s.id]: e.target.value })}
                    className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-[#cfe0d2] text-xs"
                  />
                  <button
                    onClick={() => saveFeedback(s.id)}
                    className="bg-[#287A4B] text-white font-bold px-3 py-1.5 rounded-xl text-xs cursor-pointer"
                  >
                    Save Note
                  </button>
                  {savedId === s.id && <span className="text-xs text-emerald-700 font-bold">Saved!</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
