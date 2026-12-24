import React, { useEffect, useState } from "react";
import {
  SlidersHorizontal,
  Plus,
  Trash2,
  Download,
  Workflow,
  CheckCircle2,
  Droplets,
  IndianRupee,
  AlertTriangle,
  FlaskConical,
  Sun,
  CloudRain,
  CloudSun,
  Info,
  Scale,
  ArrowRightLeft,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from "recharts";
import { apiFetch, downloadPdfPlan } from "../utils/api";
import { AuthUser, CropRecord, OptimiseResult } from "../types";
import { InfoTooltip, SATISFACTION_COLOR } from "../components/InfoTooltip";

interface AgriBalancePageProps {
  user: AuthUser | null;
  linkedScanId?: number | null;
  onNavigate: (page: string) => void;
}

const PIE_COLORS = ["#174F35", "#287A4B", "#E99A36", "#0284c7", "#7c3aed", "#0d9488"];

const SAMPLE_CROP_TEMPLATES: CropRecord[] = [
  {
    crop_name: "Wheat",
    area_acres: 3.0,
    water_requirement_liters: 125000,
    fertilizer_requirement_kg: 160,
    budget_requirement_inr: 18000,
    growth_stage: "Grain Filling",
    soil_type: "Black Cotton Soil (Vertisol)",
    priority: 1,
  },
  {
    crop_name: "Rice",
    area_acres: 2.0,
    water_requirement_liters: 175000,
    fertilizer_requirement_kg: 180,
    budget_requirement_inr: 22000,
    growth_stage: "Flowering",
    soil_type: "Black Cotton Soil (Vertisol)",
    priority: 2,
  },
  {
    crop_name: "Soybean",
    area_acres: 2.5,
    water_requirement_liters: 95000,
    fertilizer_requirement_kg: 100,
    budget_requirement_inr: 15000,
    growth_stage: "Pod Filling",
    soil_type: "Black Cotton Soil (Vertisol)",
    priority: 1,
  },
  {
    crop_name: "Maize",
    area_acres: 1.5,
    water_requirement_liters: 70000,
    fertilizer_requirement_kg: 95,
    budget_requirement_inr: 9500,
    growth_stage: "Vegetative",
    soil_type: "Black Cotton Soil (Vertisol)",
    priority: 3,
  },
];

const WEATHER_OPTIONS = [
  {
    id: "Normal",
    label: "Normal Weather",
    hi: "सामान्य मौसम",
    defaultRain: 5,
    factorText: "1.00× base water demand",
    desc: "Standard evapotranspiration with modest natural rainfall offset.",
    icon: CloudSun,
    activeClass: "bg-[#174F35] text-white border-[#174F35]",
  },
  {
    id: "Drought",
    label: "Drought / Dry Weather",
    hi: "सूखा / शुष्क मौसम",
    defaultRain: 0,
    factorText: "1.25× water demand • +25% sensitive stage weight",
    desc: "Higher irrigation pressure; prioritizes Flowering, Grain & Pod Filling.",
    icon: Sun,
    activeClass: "bg-amber-600 text-white border-amber-600",
  },
  {
    id: "Heavy Rainfall",
    label: "Heavy Rainfall",
    hi: "भारी वर्षा",
    defaultRain: 25,
    factorText: "0.75× water demand • rain offset",
    desc: "Accounts for natural rainfall to avoid over-irrigation & leaching.",
    icon: CloudRain,
    activeClass: "bg-sky-700 text-white border-sky-700",
  },
];

export const AgriBalancePage: React.FC<AgriBalancePageProps> = ({
  user,
  linkedScanId,
  onNavigate,
}) => {
  const [totalWater, setTotalWater] = useState(320000);
  const [totalFertilizer, setTotalFertilizer] = useState(420);
  const [totalBudget, setTotalBudget] = useState(48000);
  const [totalLand, setTotalLand] = useState(9.0);
  const [weatherScenario, setWeatherScenario] = useState("Normal");
  const [expectedRainfall, setExpectedRainfall] = useState(5);
  const [irrigationAvail, setIrrigationAvail] = useState("Canal & Borewell");
  const [scenarioName, setScenarioName] = useState("Smart Farm Allocation Plan");
  const [crops, setCrops] = useState<CropRecord[]>(SAMPLE_CROP_TEMPLATES);

  const [linkedScan, setLinkedScan] = useState<any>(null);
  const [useLinkedScan, setUseLinkedScan] = useState(true);
  const [result, setResult] = useState<OptimiseResult | null>(null);
  const [planId, setPlanId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rewardMsg, setRewardMsg] = useState("");

  useEffect(() => {
    if (!user) return;
    const qs = linkedScanId ? `?scan_id=${linkedScanId}` : "";
    apiFetch(`/api/agribalance/prefill${qs}`)
      .then((data) => {
        if (data.total_available_water_liters !== undefined) setTotalWater(data.total_available_water_liters);
        if (data.total_available_fertilizer_kg !== undefined) setTotalFertilizer(data.total_available_fertilizer_kg);
        if (data.total_budget_inr !== undefined) setTotalBudget(data.total_budget_inr);
        if (data.total_available_land_acres !== undefined) setTotalLand(data.total_available_land_acres);
        setIrrigationAvail(data.irrigation_availability || "Canal & Borewell");
        if (Array.isArray(data.crops) && data.crops.length > 0) {
          setCrops(
            data.crops.map((c: CropRecord) => ({
              ...c,
              fertilizer_requirement_kg: c.fertilizer_requirement_kg ?? Math.round((c.area_acres || 1) * 50),
            }))
          );
        }
        if (data.linked_scan) {
          setLinkedScan(data.linked_scan);
          setUseLinkedScan(true);
        }
      })
      .catch(() => {});
  }, [user, linkedScanId]);

  const handleWeatherChange = (id: string, defaultRain: number) => {
    setWeatherScenario(id);
    setExpectedRainfall(defaultRain);
  };

  const updateCrop = (idx: number, field: keyof CropRecord, value: any) => {
    setCrops((prev) => prev.map((c, i) => (i === idx ? { ...c, [field]: value } : c)));
  };

  const addCropRow = (template?: CropRecord) => {
    setCrops((prev) => [
      ...prev,
      template
        ? { ...template }
        : {
            crop_name: "Mustard",
            area_acres: 1.0,
            water_requirement_liters: 28000,
            fertilizer_requirement_kg: 35,
            budget_requirement_inr: 4500,
            growth_stage: "Vegetative",
            soil_type: "Black Cotton Soil (Vertisol)",
            priority: 2,
          },
    ]);
  };

  const removeCropRow = (idx: number) => {
    if (crops.length <= 1) return;
    setCrops((prev) => prev.filter((_, i) => i !== idx));
  };

  const loadSampleCrops = () => {
    setCrops(SAMPLE_CROP_TEMPLATES.map((c) => ({ ...c })));
    setTotalLand(9.0);
    setTotalWater(380000);
    setTotalFertilizer(480);
    setTotalBudget(55000);
  };

  const runOptimization = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) {
      onNavigate("login");
      return;
    }
    if (crops.length === 0) {
      setError("Please add at least one crop to optimise.");
      return;
    }
    setError("");
    setLoading(true);
    setRewardMsg("");
    try {
      const payload = {
        scenario_name: scenarioName,
        total_available_water_liters: Math.max(0, Number(totalWater)),
        total_available_fertilizer_kg: Math.max(0, Number(totalFertilizer)),
        total_budget_inr: Math.max(0, Number(totalBudget)),
        total_available_land_acres: Math.max(0.1, Number(totalLand)),
        weather_scenario: weatherScenario,
        expected_rainfall_mm: Math.max(0, Number(expectedRainfall)),
        irrigation_availability: irrigationAvail,
        crops: crops.map((c) => ({
          ...c,
          area_acres: Math.max(0.1, Number(c.area_acres)),
          water_requirement_liters: Math.max(0, Number(c.water_requirement_liters)),
          fertilizer_requirement_kg: Math.max(0, Number(c.fertilizer_requirement_kg || 0)),
          budget_requirement_inr: Math.max(0, Number(c.budget_requirement_inr)),
          priority: Number(c.priority) || 2,
        })),
        linked_scan_id: useLinkedScan && linkedScan ? linkedScan.id : null,
        save_plan: true,
      };
      const data = await apiFetch<{ plan_id: number; result: OptimiseResult; reward: any }>(
        "/api/agribalance/optimise",
        { method: "POST", body: JSON.stringify(payload) }
      );
      setResult(data.result);
      setPlanId(data.plan_id);
      if (data.reward) {
        setRewardMsg(`+${data.reward.points_awarded} Green Points earned!`);
      }
    } catch (err: any) {
      setError(err.message || "Optimisation failed. Please check that the backend server is running.");
    } finally {
      setLoading(false);
    }
  };

  const totalWaterReq = crops.reduce((s, c) => s + Number(c.water_requirement_liters || 0), 0);
  const totalFertReq = crops.reduce((s, c) => s + Number(c.fertilizer_requirement_kg || 0), 0);
  const totalBudgetReq = crops.reduce((s, c) => s + Number(c.budget_requirement_inr || 0), 0);
  const totalAreaEntered = crops.reduce((s, c) => s + Number(c.area_acres || 0), 0);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#B86A0F] bg-[#FFF5E8] px-3 py-1 rounded-full">
            AgriBalance • Multi-Resource LP Engine (SciPy HiGHS)
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#174F35] mt-2">
            Smart Resource Optimizer
          </h1>
          <p className="text-xs text-[#4D6354] mt-1">
            Mathematically distributes limited water (पानी), fertilizer (खाद), and budget (बजट) across your crops — never exceeding farm availability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate("simulator")}
            className="inline-flex items-center gap-1.5 bg-[#E8F3EA] hover:bg-[#d5ebd9] text-[#174F35] border border-[#b4d6bc] font-extrabold px-4 py-2 rounded-xl text-xs cursor-pointer"
          >
            <ArrowRightLeft className="w-4 h-4" />
            Compare Scenarios (Demo)
          </button>
          {!user && (
            <button
              onClick={() => onNavigate("login")}
              className="bg-[#E99A36] text-[#17281D] font-extrabold px-4 py-2 rounded-xl text-xs cursor-pointer"
            >
              Login / Demo Mode
            </button>
          )}
        </div>
      </div>

      {/* Crop-to-Resource Intelligence Loop Banner */}
      {linkedScan && (
        <div className="bg-[#E8F3EA] border-2 border-[#287A4B] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <img
              src={linkedScan.image_path}
              alt={linkedScan.crop_name}
              className="w-14 h-14 rounded-xl object-cover border border-[#96c4a1] shrink-0"
            />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <Workflow className="w-4 h-4 text-[#174F35]" />
                <span className="text-xs font-extrabold text-[#174F35] uppercase">
                  Crop-to-Resource Intelligence Loop Connected
                </span>
                <span className="text-[11px] font-bold bg-white text-[#174F35] px-2 py-0.5 rounded-full border border-[#b4d6bc]">
                  {linkedScan.crop_name}: {linkedScan.primary_cause} ({linkedScan.primary_confidence}%)
                </span>
              </div>
              <p className="text-xs text-[#243329] mt-1 max-w-3xl">
                {linkedScan.agribalance_signal?.tradeoff_note}
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-[#174F35] bg-white px-3 py-2 rounded-xl border border-[#b4d6bc] cursor-pointer">
            <input
              type="checkbox"
              checked={useLinkedScan}
              onChange={(e) => setUseLinkedScan(e.target.checked)}
              className="accent-[#174F35]"
            />
            <span>Apply Health Signal to LP</span>
          </label>
        </div>
      )}

      {/* Input Form */}
      <form onSubmit={runOptimization} className="bg-white rounded-3xl p-5 sm:p-6 border border-[#dce8de] shadow-xs space-y-6">
        {/* A. Farm Resources */}
        <div className="space-y-3">
          <h2 className="font-extrabold text-sm text-[#174F35]">A. Farm Resources (खेत के उपलब्ध संसाधन)</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3.5 text-xs">
            <div>
              <label className="font-bold text-[#174F35] block mb-1">Plan Name</label>
              <input
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
            <div>
              <label className="font-bold text-[#174F35] block mb-1">Available Water / पानी (L)</label>
              <input
                type="number"
                min="0"
                value={totalWater}
                onChange={(e) => setTotalWater(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
            <div>
              <label className="font-bold text-[#174F35] block mb-1">Available Fertilizer / खाद (kg)</label>
              <input
                type="number"
                min="0"
                value={totalFertilizer}
                onChange={(e) => setTotalFertilizer(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
            <div>
              <label className="font-bold text-[#174F35] block mb-1">Farming Budget / बजट (₹)</label>
              <input
                type="number"
                min="0"
                value={totalBudget}
                onChange={(e) => setTotalBudget(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
            <div>
              <label className="font-bold text-[#174F35] block mb-1">Available Land / भूमि (acres)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={totalLand}
                onChange={(e) => setTotalLand(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
          </div>
        </div>

        {/* C. Weather Conditions */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-extrabold text-sm text-[#174F35]">
              B. Weather Condition (मौसम की स्थिति)
              <InfoTooltip
                title="Weather Impact Model"
                description="Normal uses 1.00× base water demand, Drought raises demand to 1.25× with +25% weight on sensitive growth stages, and Heavy Rainfall drops irrigation demand to 0.75× plus natural rainfall offset."
              />
            </h2>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[#55715E] font-semibold">Expected Rainfall (mm):</span>
              <input
                type="number"
                min="0"
                step="1"
                value={expectedRainfall}
                onChange={(e) => setExpectedRainfall(Number(e.target.value))}
                className="w-20 px-2.5 py-1 rounded-lg border border-[#cfe0d2] font-bold text-[#174F35]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            {WEATHER_OPTIONS.map((w) => {
              const Icon = w.icon;
              const active = weatherScenario === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => handleWeatherChange(w.id, w.defaultRain)}
                  className={`text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                    active
                      ? w.activeClass
                      : "bg-[#F7FAF7] border-[#dce8de] text-[#243329] hover:border-[#96c4a1]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-xs">{w.label}</span>
                    <Icon className="w-4 h-4 shrink-0" />
                  </div>
                  <p className={`text-[10.5px] font-semibold mt-0.5 ${active ? "opacity-90" : "text-[#55715E]"}`}>
                    {w.hi} • {w.factorText}
                  </p>
                  <p className={`text-[11px] mt-1 leading-snug ${active ? "opacity-90" : "text-[#4D6354]"}`}>
                    {w.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Crop Table */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-extrabold text-sm text-[#174F35]">
                C. Crop Information ({crops.length} Crops • {totalAreaEntered.toFixed(1)} / {totalLand.toFixed(1)} acres)
              </h2>
              <p className="text-[11px] text-[#55715E]">
                Raw Deficit — Water: <strong>{Math.max(0, totalWaterReq - totalWater).toLocaleString()} L</strong> • Fertilizer: <strong>{Math.max(0, totalFertReq - totalFertilizer).toLocaleString()} kg</strong> • Budget: <strong>₹{Math.max(0, totalBudgetReq - totalBudget).toLocaleString()}</strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={loadSampleCrops}
                className="bg-[#F2F7F3] hover:bg-[#E8F3EA] text-[#174F35] border border-[#cfe0d2] font-bold px-3 py-1.5 rounded-xl text-xs cursor-pointer"
              >
                Load Sample (Wheat, Rice, Soybean, Maize)
              </button>
              <button
                type="button"
                onClick={() => addCropRow()}
                className="inline-flex items-center gap-1 bg-[#E8F3EA] hover:bg-[#d5ebd9] text-[#174F35] font-bold px-3 py-1.5 rounded-xl text-xs cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Add Crop
              </button>
            </div>
          </div>

          {totalAreaEntered > totalLand && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Total planted area ({totalAreaEntered.toFixed(1)} acres) exceeds available land ({totalLand.toFixed(1)} acres).
              </span>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#F2F7F3] text-[#174F35]">
                  <th className="p-2.5 rounded-l-xl">Crop Name</th>
                  <th className="p-2.5">Area (ac)</th>
                  <th className="p-2.5">Growth Stage</th>
                  <th className="p-2.5">Water Need (L)</th>
                  <th className="p-2.5">Fertilizer (kg)</th>
                  <th className="p-2.5">Est. Cost (₹)</th>
                  <th className="p-2.5">Priority</th>
                  <th className="p-2.5 rounded-r-xl">Remove</th>
                </tr>
              </thead>
              <tbody>
                {crops.map((c, idx) => (
                  <tr key={idx} className="border-b border-[#edf4ee]">
                    <td className="p-2">
                      <input
                        value={c.crop_name}
                        onChange={(e) => updateCrop(idx, "crop_name", e.target.value)}
                        className="w-28 px-2.5 py-1.5 rounded-lg border border-[#cfe0d2] font-bold"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        step="0.1"
                        min="0.1"
                        value={c.area_acres}
                        onChange={(e) => updateCrop(idx, "area_acres", Number(e.target.value))}
                        className="w-20 px-2 py-1.5 rounded-lg border border-[#cfe0d2]"
                      />
                    </td>
                    <td className="p-2">
                      <select
                        value={c.growth_stage}
                        onChange={(e) => updateCrop(idx, "growth_stage", e.target.value)}
                        className="px-2 py-1.5 rounded-lg border border-[#cfe0d2] bg-white"
                      >
                        <option>Seedling</option>
                        <option>Vegetative</option>
                        <option>Tillering</option>
                        <option>Flowering</option>
                        <option>Pod Filling</option>
                        <option>Grain Filling</option>
                        <option>Silking</option>
                        <option>Maturity</option>
                      </select>
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min="0"
                        value={c.water_requirement_liters}
                        onChange={(e) => updateCrop(idx, "water_requirement_liters", Number(e.target.value))}
                        className="w-24 px-2 py-1.5 rounded-lg border border-[#cfe0d2]"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min="0"
                        value={c.fertilizer_requirement_kg ?? 0}
                        onChange={(e) => updateCrop(idx, "fertilizer_requirement_kg", Number(e.target.value))}
                        className="w-20 px-2 py-1.5 rounded-lg border border-[#cfe0d2]"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min="0"
                        value={c.budget_requirement_inr}
                        onChange={(e) => updateCrop(idx, "budget_requirement_inr", Number(e.target.value))}
                        className="w-24 px-2 py-1.5 rounded-lg border border-[#cfe0d2]"
                      />
                    </td>
                    <td className="p-2">
                      <select
                        value={c.priority}
                        onChange={(e) => updateCrop(idx, "priority", Number(e.target.value))}
                        className="px-2 py-1.5 rounded-lg border border-[#cfe0d2] bg-white font-semibold"
                      >
                        <option value={1}>High</option>
                        <option value={2}>Medium</option>
                        <option value={3}>Low</option>
                      </select>
                    </td>
                    <td className="p-2">
                      <button
                        type="button"
                        onClick={() => removeCropRow(idx)}
                        disabled={crops.length <= 1}
                        className="text-red-600 hover:text-red-800 disabled:opacity-30 cursor-pointer p-1"
                        title="Remove crop"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs text-[#55715E]">
            Irrigation Method:
            <select
              value={irrigationAvail}
              onChange={(e) => setIrrigationAvail(e.target.value)}
              className="ml-2 px-2.5 py-1.5 rounded-lg border border-[#cfe0d2] bg-white text-[#174F35] font-bold"
            >
              <option>Canal & Borewell</option>
              <option>Drip Irrigation</option>
              <option>Limited Borewell</option>
              <option>Rainfed</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 bg-[#174F35] hover:bg-[#287A4B] disabled:opacity-60 text-white font-extrabold px-6 py-3 rounded-xl text-sm cursor-pointer shadow-sm"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>{loading ? "Solving LP Constraints..." : "Run Smart LP Optimisation"}</span>
          </button>
        </div>
      </form>

      {/* Optimization Results */}
      {result && (
        <div className="space-y-6 animate-fadeIn">
          {/* Summary KPI Strip */}
          <div className="bg-[#174F35] text-white rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#BFE0C7] font-bold">
                  {result.solver_status}
                  <InfoTooltip
                    title="Feasible Allocation"
                    description="Guaranteed mathematically that allocated water ≤ available water, fertilizer ≤ available fertilizer, and budget ≤ available budget."
                  />
                </p>
                <h3 className="text-lg font-extrabold mt-0.5">
                  Overall Farm Satisfaction:{" "}
                  <span className="text-[#E99A36]">{result.overall_farm_satisfaction_pct}%</span>
                </h3>
              </div>

              <div className="flex items-center gap-2">
                {rewardMsg && (
                  <span className="text-xs font-extrabold bg-[#287A4B] px-3 py-1.5 rounded-xl">{rewardMsg}</span>
                )}
                {planId && (
                  <button
                    onClick={() => downloadPdfPlan(planId)}
                    className="inline-flex items-center gap-1.5 bg-[#E99A36] hover:bg-[#d88926] text-[#17281D] font-extrabold px-4 py-2 rounded-xl text-xs cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> Download PDF
                  </button>
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="bg-white/10 rounded-2xl p-3.5">
                <p className="text-[#BFE0C7] flex items-center gap-1"><Droplets className="w-3.5 h-3.5" /> Water Used / Available</p>
                <p className="font-extrabold text-sm mt-1">
                  {result.total_water_used.toLocaleString()} / {result.total_water_available.toLocaleString()} L
                </p>
                <p className="text-[11px] text-[#DCEEE0] mt-0.5">
                  Remaining: {result.remaining_water_liters.toLocaleString()} L • Unmet: {result.unmet_water_total.toLocaleString()} L
                </p>
              </div>
              <div className="bg-white/10 rounded-2xl p-3.5">
                <p className="text-[#BFE0C7] flex items-center gap-1"><FlaskConical className="w-3.5 h-3.5" /> Fertilizer Used / Available</p>
                <p className="font-extrabold text-sm mt-1">
                  {result.total_fertilizer_used.toLocaleString()} / {result.total_fertilizer_available.toLocaleString()} kg
                </p>
                <p className="text-[11px] text-[#DCEEE0] mt-0.5">
                  Remaining: {result.remaining_fertilizer_kg.toLocaleString()} kg • Unmet: {result.unmet_fertilizer_total.toLocaleString()} kg
                </p>
              </div>
              <div className="bg-white/10 rounded-2xl p-3.5">
                <p className="text-[#BFE0C7] flex items-center gap-1"><IndianRupee className="w-3.5 h-3.5" /> Budget Used / Available</p>
                <p className="font-extrabold text-sm mt-1">
                  ₹{result.total_budget_used.toLocaleString()} / ₹{result.total_budget_available.toLocaleString()}
                </p>
                <p className="text-[11px] text-[#DCEEE0] mt-0.5">
                  Remaining: ₹{result.remaining_budget_inr.toLocaleString()} • Unmet: ₹{result.unmet_budget_total.toLocaleString()}
                </p>
              </div>
              <div className="bg-white/10 rounded-2xl p-3.5">
                <p className="text-[#BFE0C7]">Feasibility Check</p>
                <p className="font-extrabold text-sm mt-1 text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> All Limits Respected
                </p>
                <p className="text-[11px] text-[#DCEEE0] mt-0.5">
                  Weather: {result.weather_scenario} ({result.expected_rainfall_mm} mm rain)
                </p>
              </div>
            </div>
          </div>

          {result.land_warning && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{result.land_warning}</span>
            </div>
          )}

          {/* Utilization Progress Bars */}
          <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs space-y-3">
            <h3 className="font-extrabold text-sm text-[#174F35]">
              Resource Utilization (संसाधन उपयोग)
              <InfoTooltip
                title="Resource Utilization"
                description="Percentage of your available farm water, fertilizer, budget, and land actually allocated by the LP engine."
              />
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {[
                { label: "Water Utilization", pct: result.water_utilization_pct, color: "bg-sky-600" },
                { label: "Fertilizer Utilization", pct: result.fertilizer_utilization_pct, color: "bg-emerald-600" },
                { label: "Budget Utilization", pct: result.budget_utilization_pct, color: "bg-amber-500" },
                { label: "Land Utilization", pct: Math.min(100, result.land_utilization_pct || 0), color: "bg-[#174F35]", rawPct: result.land_utilization_pct || 0 },
              ].map((u) => (
                <div key={u.label} className="space-y-1.5">
                  <div className="flex justify-between font-bold text-[#243329]">
                    <span>{u.label}</span>
                    <span>{u.rawPct !== undefined ? u.rawPct : u.pct}%</span>
                  </div>
                  <div className="h-2.5 bg-[#E8F3EA] rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${u.color}`} style={{ width: `${Math.min(100, u.pct)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs">
              <h3 className="font-extrabold text-sm text-[#174F35] mb-3">
                Fixed Area Split vs Smart LP Water Allocation (Liters)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={result.fixed_vs_smart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#edf4ee" />
                    <XAxis dataKey="crop_name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="fixed_water_liters" name="Fixed Split (L)" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="optimised_water_liters" name="Smart LP (L)" fill="#174F35" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs">
              <h3 className="font-extrabold text-sm text-[#174F35] mb-3">
                Optimised Water Share by Crop
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={result.allocations}
                      dataKey="optimised_water_liters"
                      nameKey="crop_name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label={(entry: any) => `${entry.crop_name}`}
                    >
                      {result.allocations.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs">
              <h3 className="font-extrabold text-sm text-[#174F35] mb-3">
                Fertilizer Required vs Allocated (kg)
              </h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={result.allocations}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#edf4ee" />
                    <XAxis dataKey="crop_name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="required_fertilizer_kg" name="Required (kg)" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="allocated_fertilizer_kg" name="Allocated (kg)" fill="#287A4B" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs">
              <h3 className="font-extrabold text-sm text-[#174F35] mb-3">
                Crop-wise Requirement Satisfaction (%)
                <InfoTooltip
                  title="Crop Satisfaction"
                  description="Green (≥85%) = satisfactory, Orange (50–84%) = partial allocation, Red (<50%) = critical unmet need."
                />
              </h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={result.allocations}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#edf4ee" />
                    <XAxis dataKey="crop_name" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="water_satisfaction_pct" name="Water %" fill="#0284c7" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="fertilizer_satisfaction_pct" name="Fertilizer %" fill="#16a34a" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="budget_satisfaction_pct" name="Budget %" fill="#d97706" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Complete Crop Allocation Table */}
          <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs overflow-x-auto">
            <h3 className="font-extrabold text-base text-[#174F35] mb-3">
              Detailed Crop-wise Allocation (Water, Fertilizer & Budget)
              <InfoTooltip
                title="Unmet Needs"
                description="Difference between what a crop required (after weather/rain adjustment) and what limited farm resources could supply."
              />
            </h3>
            <table className="w-full text-xs text-left whitespace-nowrap">
              <thead>
                <tr className="bg-[#E8F3EA] text-[#174F35]">
                  <th className="p-2.5 rounded-l-xl">Crop (Stage / Priority)</th>
                  <th className="p-2.5">Water Req / Alloc / Unmet</th>
                  <th className="p-2.5">Water %</th>
                  <th className="p-2.5">Fert Req / Alloc / Unmet</th>
                  <th className="p-2.5">Fert %</th>
                  <th className="p-2.5">Budget Req / Alloc / Unmet</th>
                  <th className="p-2.5 rounded-r-xl">Overall %</th>
                </tr>
              </thead>
              <tbody>
                {result.allocations.map((row) => (
                  <tr key={row.crop_name} className="border-b border-[#edf4ee]">
                    <td className="p-2.5">
                      <span className="font-extrabold text-[#174F35]">{row.crop_name}</span>
                      <span className="block text-[10.5px] text-[#55715E]">
                        {row.area_acres} ac • {row.growth_stage} • {row.priority_label || `P${row.priority}`}
                      </span>
                    </td>
                    <td className="p-2.5">
                      <span className="text-[#55715E]">{row.effective_water_requirement_liters.toLocaleString()}</span>
                      {" / "}
                      <strong className="text-sky-700">{row.optimised_water_liters.toLocaleString()}</strong>
                      {" / "}
                      <span className={row.unmet_water_liters > 0 ? "text-rose-700 font-semibold" : "text-emerald-700"}>
                        {row.unmet_water_liters.toLocaleString()} L
                      </span>
                    </td>
                    <td className="p-2.5">
                      <span className={`px-2 py-0.5 rounded-full border font-bold ${SATISFACTION_COLOR.badge(row.water_satisfaction_pct)}`}>
                        {row.water_satisfaction_pct}%
                      </span>
                    </td>
                    <td className="p-2.5">
                      <span className="text-[#55715E]">{row.required_fertilizer_kg.toLocaleString()}</span>
                      {" / "}
                      <strong className="text-emerald-700">{row.allocated_fertilizer_kg.toLocaleString()}</strong>
                      {" / "}
                      <span className={row.unmet_fertilizer_kg > 0 ? "text-rose-700 font-semibold" : "text-emerald-700"}>
                        {row.unmet_fertilizer_kg.toLocaleString()} kg
                      </span>
                    </td>
                    <td className="p-2.5">
                      <span className={`px-2 py-0.5 rounded-full border font-bold ${SATISFACTION_COLOR.badge(row.fertilizer_satisfaction_pct)}`}>
                        {row.fertilizer_satisfaction_pct}%
                      </span>
                    </td>
                    <td className="p-2.5">
                      <span className="text-[#55715E]">₹{row.budget_requirement_inr.toLocaleString()}</span>
                      {" / "}
                      <strong className="text-[#8A4F07]">₹{row.optimised_budget_inr.toLocaleString()}</strong>
                      {" / "}
                      <span className={row.unmet_budget_inr > 0 ? "text-rose-700 font-semibold" : "text-emerald-700"}>
                        ₹{row.unmet_budget_inr.toLocaleString()}
                      </span>
                    </td>
                    <td className="p-2.5">
                      <span className={`px-2.5 py-0.5 rounded-full border font-extrabold ${SATISFACTION_COLOR.badge(row.overall_satisfaction_pct)}`}>
                        {row.overall_satisfaction_pct}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Explainable Decision Support & Counterfactual Trade-Off Analysis */}
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="bg-[#E8F3EA] rounded-2xl p-5 border border-[#b4d6bc] space-y-2.5">
              <h3 className="font-extrabold text-sm text-[#174F35] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#287A4B]" />
                Explainable Decisions — Why This Allocation?
              </h3>
              <ul className="space-y-2 text-xs text-[#243329]">
                {result.explanations.map((exp, i) => (
                  <li key={i} className="bg-white rounded-xl p-3 border border-[#c3dfc9] leading-relaxed">
                    {exp}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-4">
              {result.tradeoff_analyses && result.tradeoff_analyses.length > 0 && (
                <div className="bg-[#FFF8EE] rounded-2xl p-5 border border-[#f2cfa0] space-y-3">
                  <h3 className="font-extrabold text-sm text-[#8A4F07] flex items-center gap-2">
                    <Scale className="w-4 h-4 text-[#E99A36]" />
                    LP Trade-off Analysis
                    <InfoTooltip
                      title="Trade-off Analysis"
                      description="Computed by re-solving the SciPy HiGHS LP with extra water forced to a stressed crop so you see the exact numerical sacrifice on other plots."
                    />
                  </h3>
                  {result.tradeoff_analyses.map((ta, idx) => (
                    <div key={idx} className="space-y-2.5 text-xs">
                      <p className="text-[#4a3210] leading-relaxed bg-white p-3 rounded-xl border border-[#f2cfa0]">
                        {ta.summary}
                      </p>
                      <table className="w-full text-[11px] bg-white rounded-xl overflow-hidden border border-[#f2cfa0]">
                        <thead>
                          <tr className="bg-[#FFF0D6] text-[#8A4F07]">
                            <th className="p-2 text-left">Crop</th>
                            <th className="p-2 text-right">Water Δ</th>
                            <th className="p-2 text-right">Before → After %</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ta.impacts.map((imp) => (
                            <tr key={imp.crop_name} className="border-t border-[#f7e3c4]">
                              <td className="p-2 font-bold">{imp.crop_name}</td>
                              <td className={`p-2 text-right font-bold ${imp.delta_water_liters >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                                {imp.delta_water_liters >= 0 ? "+" : ""}
                                {imp.delta_water_liters.toLocaleString()} L
                              </td>
                              <td className="p-2 text-right">
                                {imp.before_satisfaction_pct}% → <strong>{imp.after_satisfaction_pct}%</strong>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              )}

              <div className="bg-white rounded-2xl p-5 border border-[#dce8de] space-y-2.5">
                <h3 className="font-extrabold text-sm text-[#174F35] flex items-center gap-2">
                  <Info className="w-4 h-4 text-[#287A4B]" />
                  Crop-to-Resource Intelligence & Assumptions
                </h3>
                <p className="text-xs text-[#395141] leading-relaxed bg-[#F7FAF7] p-3 rounded-xl border border-[#e3eee5]">
                  {result.intelligence_loop_summary}
                </p>
                {result.model_assumptions && (
                  <ul className="space-y-1.5 text-[11px] text-[#4D6354] list-disc pl-4">
                    {result.model_assumptions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
