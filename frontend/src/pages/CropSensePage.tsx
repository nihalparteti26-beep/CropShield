import React, { useEffect, useState, useRef } from "react";
import {
  Camera,
  Upload,
  X,
  ScanSearch,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Stethoscope,
  Sparkles,
  Workflow,
  ShieldAlert,
} from "lucide-react";
import { apiFetch, apiAssetUrl } from "../utils/api";
import { AuthUser, CropScanRecord } from "../types";

interface CropSensePageProps {
  user: AuthUser | null;
  onNavigate: (page: string, params?: any) => void;
}

export const CropSensePage: React.FC<CropSensePageProps> = ({ user, onNavigate }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [samples, setSamples] = useState<any[]>([]);
  const [selectedSample, setSelectedSample] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");

  const [form, setForm] = useState({
    crop_name: "Soybean",
    plant_part: "Leaf",
    growth_stage: "Pod Filling",
    soil_type: user?.soil_type || "Black Cotton Soil (Vertisol)",
    recent_rainfall_mm: "0",
    recent_irrigation: "8 days ago",
    farm_location: user ? `${user.village}, ${user.district}, ${user.state}` : "Sanwer, Indore, Madhya Pradesh",
    weather_conditions: "Hot & Dry (36°C)",
    visible_symptoms: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [scanResult, setScanResult] = useState<CropScanRecord | null>(null);
  const [rewardMsg, setRewardMsg] = useState("");

  useEffect(() => {
    apiFetch<{ samples: any[] }>("/api/cropsense/samples")
      .then((res) => setSamples(res.samples || []))
      .catch(() => {});
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setSelectedSample("");
    setPreviewUrl(URL.createObjectURL(f));
    setScanResult(null);
  };

  const handleSelectSample = (sample: any) => {
    setFile(null);
    setSelectedSample(sample.filename);
    setPreviewUrl(sample.image_url);
    setForm((prev) => ({
      ...prev,
      crop_name: sample.crop_name,
      plant_part: sample.plant_part,
      growth_stage: sample.growth_stage,
      recent_rainfall_mm: String(sample.recent_rainfall_mm),
      weather_conditions: sample.weather_conditions,
      visible_symptoms: sample.visible_symptoms,
    }));
    setScanResult(null);
  };

  const clearImage = () => {
    setFile(null);
    setSelectedSample("");
    setPreviewUrl("");
    setScanResult(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNavigate("login");
      return;
    }
    if (!file && !selectedSample) {
      setError("Please upload a crop photo or pick a sample image below.");
      return;
    }
    setError("");
    setLoading(true);
    setRewardMsg("");
    try {
      const fd = new FormData();
      fd.append("crop_name", form.crop_name);
      fd.append("plant_part", form.plant_part);
      fd.append("growth_stage", form.growth_stage);
      fd.append("soil_type", form.soil_type);
      fd.append("recent_rainfall_mm", form.recent_rainfall_mm || "0");
      fd.append("recent_irrigation", form.recent_irrigation);
      fd.append("farm_location", form.farm_location);
      fd.append("weather_conditions", form.weather_conditions);
      fd.append("visible_symptoms", form.visible_symptoms);
      if (file) fd.append("image", file);
      if (selectedSample) fd.append("sample_filename", selectedSample);

      const data = await apiFetch<{ scan: CropScanRecord; reward: any }>("/api/cropsense/analyze", {
        method: "POST",
        body: fd,
      });
      setScanResult(data.scan);
      if (data.reward) {
        setRewardMsg(`+${data.reward.points_awarded} Green Points earned!`);
      }
    } catch (err: any) {
      setError(err.message || "Analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  const diag = scanResult?.diagnosis;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#287A4B] bg-[#E8F3EA] px-3 py-1 rounded-full">
            CropSense AI • Uncertainty-Aware Crop Health
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#174F35] mt-2">
            Crop Health Scanner & Diagnosis
          </h1>
          <p className="text-xs text-[#4D6354] mt-1">
            Upload a leaf, stem, or fruit photo. CropSense evaluates diseases, nutrient deficiencies, and weather stress—then links directly to AgriBalance.
          </p>
        </div>

        {!user && (
          <button
            onClick={() => onNavigate("login")}
            className="bg-[#E99A36] text-[#17281D] font-extrabold px-4 py-2 rounded-xl text-xs cursor-pointer"
          >
            Login / Demo Mode to Scan
          </button>
        )}
      </div>

      {/* Demo Sample Quick-Load Strip */}
      {samples.length > 0 && (
        <div className="bg-[#FFF8EE] border border-[#f2cfa0] rounded-2xl p-4">
          <p className="text-xs font-extrabold text-[#8A4F07] mb-2">
            Hackathon Demo Samples (Click to load a sample crop image & test CropSense):
          </p>
          <div className="flex flex-wrap gap-2">
            {samples.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => handleSelectSample(s)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  selectedSample === s.filename
                    ? "bg-[#174F35] text-white border-[#174F35]"
                    : "bg-white text-[#243329] border-[#e6d5b8] hover:border-[#287A4B]"
                }`}
              >
                <img src={apiAssetUrl(s.image_url)} alt={s.crop_name} className="w-6 h-6 rounded-md object-cover" />
                <span>{s.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Upload & Context Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white rounded-3xl p-5 sm:p-6 border border-[#dce8de] shadow-xs space-y-4">
          <h2 className="font-extrabold text-base text-[#174F35]">1. Upload Image & Field Context</h2>

          {previewUrl ? (
            <div className="relative rounded-2xl overflow-hidden border-2 border-[#b4d6bc] bg-[#F7FAF7]">
              <img src={previewUrl} alt="Crop preview" className="w-full h-52 object-cover" />
              <button
                type="button"
                onClick={clearImage}
                className="absolute top-2 right-2 bg-white/90 hover:bg-white text-red-700 p-1.5 rounded-full shadow cursor-pointer"
                title="Remove image"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="border-2 border-dashed border-[#b4d6bc] rounded-2xl p-6 text-center bg-[#F7FAF7] space-y-3">
              <p className="text-xs font-semibold text-[#4D6354]">
                Supports JPG, JPEG, PNG, and WEBP images
              </p>
              <div className="flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 bg-[#174F35] text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" /> Upload Gallery
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 bg-[#287A4B] text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" /> Use Camera
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-bold text-[#174F35] block mb-1">Crop Name *</label>
              <select
                value={form.crop_name}
                onChange={(e) => setForm({ ...form, crop_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] bg-white"
              >
                <option>Wheat</option>
                <option>Soybean</option>
                <option>Rice</option>
                <option>Maize</option>
                <option>Mustard</option>
                <option>Gram (Chickpea)</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-[#174F35] block mb-1">Plant Part *</label>
              <select
                value={form.plant_part}
                onChange={(e) => setForm({ ...form, plant_part: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] bg-white"
              >
                <option>Leaf</option>
                <option>Stem</option>
                <option>Fruit</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-[#174F35] block mb-1">Growth Stage</label>
              <select
                value={form.growth_stage}
                onChange={(e) => setForm({ ...form, growth_stage: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] bg-white"
              >
                <option>Seedling</option>
                <option>Vegetative</option>
                <option>Flowering</option>
                <option>Pod Filling</option>
                <option>Grain Filling</option>
                <option>Maturity</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-[#174F35] block mb-1">Soil Type</label>
              <input
                value={form.soil_type}
                onChange={(e) => setForm({ ...form, soil_type: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
            <div>
              <label className="font-bold text-[#174F35] block mb-1">Recent Rainfall (mm)</label>
              <input
                type="number"
                min="0"
                value={form.recent_rainfall_mm}
                onChange={(e) => setForm({ ...form, recent_rainfall_mm: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
            <div>
              <label className="font-bold text-[#174F35] block mb-1">Last Irrigation</label>
              <input
                value={form.recent_irrigation}
                onChange={(e) => setForm({ ...form, recent_irrigation: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-bold text-[#174F35] block mb-1">Farm Location</label>
              <input
                value={form.farm_location}
                onChange={(e) => setForm({ ...form, farm_location: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
            <div>
              <label className="font-bold text-[#174F35] block mb-1">Weather Conditions</label>
              <input
                value={form.weather_conditions}
                onChange={(e) => setForm({ ...form, weather_conditions: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="font-bold text-[#174F35] block mb-1">Visible Symptoms</label>
            <textarea
              rows={2}
              placeholder="e.g., yellowing lower leaves, brown spots, midday wilting..."
              value={form.visible_symptoms}
              onChange={(e) => setForm({ ...form, visible_symptoms: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-semibold">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-[#174F35] hover:bg-[#287A4B] disabled:opacity-60 text-white font-extrabold py-3 rounded-xl text-sm cursor-pointer transition-colors"
          >
            <ScanSearch className="w-4 h-4" />
            <span>{loading ? "Analysing Crop Health..." : "Run CropSense AI Analysis"}</span>
          </button>
        </form>

        {/* Results Panel */}
        <div className="lg:col-span-7 space-y-5">
          {!scanResult || !diag ? (
            <div className="bg-white rounded-3xl p-8 border border-[#dce8de] text-center h-full flex flex-col items-center justify-center">
              <Sparkles className="w-10 h-10 text-[#287A4B] mb-3" />
              <h3 className="text-lg font-extrabold text-[#174F35]">Ready for Crop Health Evaluation</h3>
              <p className="text-xs text-[#55715E] max-w-md mt-2 leading-relaxed">
                Select a sample crop image or upload a leaf photo on the left. CropSense will rank the top 3 probable causes, check for uncertainty, and prepare a Crop-to-Resource signal for AgriBalance.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Model Mode Transparency Badge */}
              <div className="bg-white rounded-2xl p-4 border border-[#dce8de] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-[#174F35]">
                    {scanResult.crop_name} ({scanResult.plant_part})
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                      diag.is_demo_model
                        ? "bg-amber-100 text-amber-900 border border-amber-300"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {diag.is_demo_model ? "Demo CV Inference Mode (Pluggable Model Interface)" : diag.model_version}
                  </span>
                </div>
                {rewardMsg && (
                  <span className="text-xs font-extrabold text-[#287A4B] bg-[#E8F3EA] px-2.5 py-1 rounded-full">
                    {rewardMsg}
                  </span>
                )}
              </div>

              {/* Uncertainty Warning if active */}
              {diag.is_uncertain && (
                <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-rose-900 font-extrabold text-sm">
                    <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
                    <span>Uncertainty Warning — Not a Confirmed Diagnosis</span>
                  </div>
                  <ul className="list-disc pl-5 text-xs text-rose-800 space-y-1">
                    {diag.uncertainty_reasons.map((r, idx) => (
                      <li key={idx}>{r}</li>
                    ))}
                  </ul>
                  <div className="bg-white/80 rounded-xl p-3 border border-rose-200 text-xs">
                    <p className="font-bold text-rose-900 mb-1">Please help clarify:</p>
                    <ul className="list-disc pl-4 space-y-0.5 text-rose-800">
                      {diag.follow_up_questions.map((q, idx) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ul>
                    <p className="mt-2 font-bold text-[#174F35] flex items-center gap-1">
                      <Stethoscope className="w-3.5 h-3.5" /> Queued for Agricultural Expert verification.
                    </p>
                  </div>
                </div>
              )}

              {/* Top 3 Ranked Causes */}
              <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs space-y-3">
                <h3 className="font-extrabold text-base text-[#174F35]">Top Three Possible Causes</h3>
                <div className="space-y-3">
                  {diag.top_causes.map((c, idx) => (
                    <div key={c.cause} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#174F35]">
                          #{idx + 1} {c.cause}{" "}
                          <span className="text-[10px] font-semibold text-[#55715E]">({c.category})</span>
                        </span>
                        <span className="font-extrabold text-[#174F35]">{c.confidence}%</span>
                      </div>
                      <div className="w-full h-2.5 bg-[#E8F3EA] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            idx === 0 ? "bg-[#174F35]" : idx === 1 ? "bg-[#287A4B]" : "bg-[#E99A36]"
                          }`}
                          style={{ width: `${Math.min(100, c.confidence)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Treatment & Safe Prevention Guidance */}
              <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs grid sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <h4 className="font-extrabold text-[#174F35] mb-2">Observed & Expected Symptoms</h4>
                  <ul className="space-y-1 text-[#395141]">
                    {diag.symptoms.map((s, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#287A4B] shrink-0 mt-0.5" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-extrabold text-[#174F35] mb-2">Safe Preventive & Crop Care Guidance</h4>
                  <ul className="space-y-1 text-[#395141]">
                    {diag.preventive_measures.concat(diag.safe_guidance).map((m, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#E99A36] shrink-0 mt-0.5" />
                        <span>{m}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Crop-to-Resource Intelligence Loop Handoff Card */}
              <div className="bg-[#E8F3EA] border-2 border-[#287A4B] rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-[#174F35] font-extrabold text-sm">
                  <Workflow className="w-5 h-5 text-[#287A4B]" />
                  <span>Crop-to-Resource Intelligence Loop Ready</span>
                </div>
                <p className="text-xs text-[#243329] leading-relaxed">
                  {diag.agribalance_signal?.tradeoff_note}
                </p>
                <button
                  onClick={() => onNavigate("agribalance", { linkedScanId: scanResult.id })}
                  className="inline-flex items-center gap-2 bg-[#174F35] hover:bg-[#287A4B] text-white font-extrabold px-4 py-2.5 rounded-xl text-xs cursor-pointer transition-colors"
                >
                  <span>Send Assessment to AgriBalance Optimiser</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
