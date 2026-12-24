import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  GitCompare,
  Play,
  RotateCcw,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Droplets,
  FlaskConical,
  IndianRupee,
  Scale,
  Info,
  CloudSun,
  Sun,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";
import { apiFetch } from "../utils/api";
import { AuthUser, CropRecord, OptimiseResult, ScenarioCompareResponse } from "../types";
import { InfoTooltip, SATISFACTION_COLOR } from "../components/InfoTooltip";

interface ScenarioSimulatorPageProps {
  user: AuthUser | null;
  onNavigate: (page: string) => void;
  autoRunDemo?: boolean;
  onAutoRunConsumed?: () => void;
  onDemoLogin?: (role: "farmer" | "expert" | "admin") => Promise<void>;
}

const DEFAULT_SHARED_CROPS: CropRecord[] = [
  {
    crop_name: "Wheat",
    area_acres: 3.0,
    water_requirement_liters: 125000,
    fertilizer_requirement_kg: 160,
    budget_requirement_inr: 18000,
    growth_stage: "Grain Filling",
    priority: 1,
  },
  {
    crop_name: "Rice",
    area_acres: 2.0,
    water_requirement_liters: 175000,
    fertilizer_requirement_kg: 180,
    budget_requirement_inr: 22000,
    growth_stage: "Flowering",
    priority: 2,
  },
  {
    crop_name: "Soybean",
    area_acres: 2.5,
    water_requirement_liters: 95000,
    fertilizer_requirement_kg: 100,
    budget_requirement_inr: 15000,
    growth_stage: "Pod Filling",
    priority: 1,
  },
];

export const ScenarioSimulatorPage: React.FC<ScenarioSimulatorPageProps> = ({
  user,
  onNavigate,
  autoRunDemo = false,
  onAutoRunConsumed,
  onDemoLogin,
}) => {
  // Scenario 1: Normal Weather + High Budget
  const [waterA, setWaterA] = useState(380000);
  const [fertA, setFertA] = useState(500);
  const [budgetA, setBudgetA] = useState(60000);
  const [weatherA, setWeatherA] = useState("Normal");
  const [rainA, setRainA] = useState(5);

  // Scenario 2: Drought + Low Budget
  const [waterB, setWaterB] = useState(180000);
  const [fertB, setFertB] = useState(180);
  const [budgetB, setBudgetB] = useState(25000);
  const [weatherB, setWeatherB] = useState("Drought");
  const [rainB, setRainB] = useState(0);

  // Shared crops (same crops & areas across both scenarios for fair comparison)
  const [crops, setCrops] = useState<CropRecord[]>(DEFAULT_SHARED_CROPS);

  const [resA, setResA] = useState<OptimiseResult | null>(null);
  const [resB, setResB] = useState<OptimiseResult | null>(null);
  const [summary, setSummary] = useState<ScenarioCompareResponse["comparison_summary"] | null>(null);
  const [loading, setLoading] = useState(false);
  const [demoSigningIn, setDemoSigningIn] = useState(false);
  const [error, setError] = useState("");
  const [lastRunAt, setLastRunAt] = useState<string | null>(null);

  const autoRanRef = useRef(false);

  const resetPresets = () => {
    setWaterA(380000);
    setFertA(500);
    setBudgetA(60000);
    setWeatherA("Normal");
    setRainA(5);
    setWaterB(180000);
    setFertB(180);
    setBudgetB(25000);
    setWeatherB("Drought");
    setRainB(0);
    setCrops(DEFAULT_SHARED_CROPS.map((c) => ({ ...c })));
    setError("");
  };

  const updateCrop = (idx: number, field: keyof CropRecord, value: any) => {
    setCrops((prev) => prev.map((c, i) => (i === idx ? { ...c, [field]: value } : c)));
  };

  const addCrop = () => {
    setCrops((prev) => [
      ...prev,
      {
        crop_name: "Maize",
        area_acres: 1.5,
        water_requirement_liters: 70000,
        fertilizer_requirement_kg: 95,
        budget_requirement_inr: 9500,
        growth_stage: "Vegetative",
        priority: 3,
      },
    ]);
  };

  const removeCrop = (idx: number) => {
    if (crops.length <= 1) return;
    setCrops((prev) => prev.filter((_, i) => i !== idx));
  };

  const runComparison = useCallback(async () => {
    if (!user) {
      setError("Please sign in (or click Start Demo Farmer Session) to run the optimization engine.");
      return;
    }
    if (crops.length === 0) {
      setError("Add at least one crop before running the scenario comparison.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const normalizedCrops = crops.map((c) => ({
        ...c,
        area_acres: Math.max(0.1, Number(c.area_acres)),
        water_requirement_liters: Math.max(0, Number(c.water_requirement_liters)),
        fertilizer_requirement_kg: Math.max(0, Number(c.fertilizer_requirement_kg || 0)),
        budget_requirement_inr: Math.max(0, Number(c.budget_requirement_inr)),
        priority: Number(c.priority) || 2,
      }));
      const totalArea = Number(normalizedCrops.reduce((s, c) => s + c.area_acres, 0).toFixed(1));

      const data = await apiFetch<ScenarioCompareResponse>("/api/agribalance/compare", {
        method: "POST",
        body: JSON.stringify({
          title: "Scenario 1 (Normal + High Budget) vs Scenario 2 (Drought + Low Budget)",
          save_plans: true,
          scenario_a: {
            scenario_name: `Scenario 1: ${weatherA} Weather + High Budget`,
            total_available_water_liters: Math.max(0, Number(waterA)),
            total_available_fertilizer_kg: Math.max(0, Number(fertA)),
            total_budget_inr: Math.max(0, Number(budgetA)),
            total_available_land_acres: totalArea,
            weather_scenario: weatherA,
            expected_rainfall_mm: Math.max(0, Number(rainA)),
            irrigation_availability: "Canal & Borewell",
            crops: normalizedCrops,
            is_demo: true,
          },
          scenario_b: {
            scenario_name: `Scenario 2: ${weatherB} + Low Budget`,
            total_available_water_liters: Math.max(0, Number(waterB)),
            total_available_fertilizer_kg: Math.max(0, Number(fertB)),
            total_budget_inr: Math.max(0, Number(budgetB)),
            total_available_land_acres: totalArea,
            weather_scenario: weatherB,
            expected_rainfall_mm: Math.max(0, Number(rainB)),
            irrigation_availability: "Limited Borewell",
            crops: normalizedCrops,
            is_demo: true,
          },
        }),
      });
      setResA(data.scenario_a);
      setResB(data.scenario_b);
      setSummary(data.comparison_summary);
      setLastRunAt(new Date().toLocaleTimeString("en-IN"));
    } catch (err: any) {
      setError(
        err?.message ||
          "Could not reach the CropShield optimization backend. Please ensure the API server is running and try again."
      );
    } finally {
      setLoading(false);
    }
  }, [user, crops, waterA, fertA, budgetA, weatherA, rainA, waterB, fertB, budgetB, weatherB, rainB]);

  useEffect(() => {
    if (user && !autoRanRef.current) {
      autoRanRef.current = true;
      runComparison();
      if (autoRunDemo && onAutoRunConsumed) {
        onAutoRunConsumed();
      }
    }
  }, [user, autoRunDemo, onAutoRunConsumed, runComparison]);

  const handleStartDemoSession = async () => {
    if (!onDemoLogin) {
      onNavigate("login");
      return;
    }
    setError("");
    setDemoSigningIn(true);
    try {
      await onDemoLogin("farmer");
    } catch (err: any) {
      setError(err?.message || "Demo session is unavailable right now. Please sign in or check the backend.");
    } finally {
      setDemoSigningIn(false);
    }
  };

  if (!user) {
    return (
      <div className="p-6 sm:p-10 max-w-2xl mx-auto text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E8F3EA] text-[#174F35] flex items-center justify-center">
          <GitCompare className="w-7 h-7" />
        </div>
        <h2 className="text-2xl font-extrabold text-[#174F35]">Sign in to Run Two-Scenario Demo</h2>
        <p className="text-xs text-[#4D6354] max-w-md mx-auto leading-relaxed">
          The Scenario Simulator executes the real SciPy HiGHS Linear Programming engine on the CropShield backend using your authenticated session.
        </p>
        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-semibold">
            {error}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {onDemoLogin && (
            <button
              onClick={handleStartDemoSession}
              disabled={demoSigningIn}
              className="inline-flex items-center gap-2 bg-[#E99A36] hover:bg-[#d88926] disabled:opacity-60 text-[#17281D] font-extrabold px-5 py-2.5 rounded-xl text-xs cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{demoSigningIn ? "Starting Demo Session..." : "Start Demo Farmer Session"}</span>
            </button>
          )}
          <button
            onClick={() => onNavigate("login")}
            className="bg-[#174F35] hover:bg-[#287A4B] text-white font-bold px-5 py-2.5 rounded-xl text-xs cursor-pointer"
          >
            Login / Register
          </button>
        </div>
      </div>
    );
  }

  const waterChartData =
    resA && resB
      ? resA.allocations.map((a, idx) => ({
          crop: a.crop_name,
          normalWater: a.optimised_water_liters,
          droughtWater: resB.allocations[idx]?.optimised_water_liters ?? 0,
        }))
      : [];

  const fertChartData =
    resA && resB
      ? resA.allocations.map((a, idx) => ({
          crop: a.crop_name,
          normalFert: a.allocated_fertilizer_kg,
          droughtFert: resB.allocations[idx]?.allocated_fertilizer_kg ?? 0,
        }))
      : [];

  const budgetChartData =
    resA && resB
      ? resA.allocations.map((a, idx) => ({
          crop: a.crop_name,
          normalBudget: a.optimised_budget_inr,
          droughtBudget: resB.allocations[idx]?.optimised_budget_inr ?? 0,
        }))
      : [];

  const satisfactionChartData =
    resA && resB
      ? resA.allocations.map((a, idx) => ({
          crop: a.crop_name,
          normalSat: a.overall_satisfaction_pct,
          droughtSat: resB.allocations[idx]?.overall_satisfaction_pct ?? 0,
        }))
      : [];

  const totalArea = crops.reduce((s, c) => s + Number(c.area_acres || 0), 0);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fadeIn">
      {/* Header + Run Live Demo CTA */}
      <div className="bg-gradient-to-r from-[#174F35] to-[#287A4B] text-white rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div>
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#E99A36]">
            Hackathon Live Demonstration • SciPy HiGHS LP Engine
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold flex items-center gap-2 mt-1">
            <GitCompare className="w-6 h-6 text-[#E99A36]" />
            <span>Two-Scenario Comparison Simulator</span>
          </h1>
          <p className="text-xs text-[#DCEEE0] mt-1 max-w-2xl">
            Compare <strong>Normal Weather + High Budget</strong> vs <strong>Drought + Low Budget</strong> on the exact same crops and acreage using live mathematical optimization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={resetPresets}
            disabled={loading}
            className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white font-bold px-3.5 py-2.5 rounded-xl text-xs cursor-pointer border border-white/25"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Presets
          </button>
          <button
            type="button"
            onClick={runComparison}
            disabled={loading}
            className="inline-flex items-center gap-2 bg-[#E99A36] hover:bg-[#d88926] disabled:opacity-70 text-[#17281D] font-extrabold px-5 py-2.5 rounded-xl text-xs sm:text-sm cursor-pointer shadow-sm"
          >
            <Play className={`w-4 h-4 ${loading ? "animate-pulse" : ""}`} />
            <span>{loading ? "Optimizing Both Scenarios..." : "Run Live Demo"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={runComparison}
            className="bg-red-700 hover:bg-red-800 text-white font-bold px-3 py-1.5 rounded-lg text-xs cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Editable Scenario 1 & Scenario 2 Controls */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Scenario 1 */}
        <div className="bg-white rounded-2xl p-5 border-2 border-[#b4d6bc] space-y-3.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CloudSun className="w-5 h-5 text-[#174F35]" />
              <h2 className="font-extrabold text-sm text-[#174F35]">
                Scenario 1: Normal Weather + High Budget
              </h2>
            </div>
            <select
              value={weatherA}
              onChange={(e) => setWeatherA(e.target.value)}
              className="px-2.5 py-1 rounded-lg border border-[#cfe0d2] bg-[#F7FAF7] text-xs font-bold text-[#174F35]"
            >
              <option value="Normal">Normal</option>
              <option value="Heavy Rainfall">Heavy Rainfall</option>
              <option value="Drought">Drought</option>
            </select>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="font-bold text-[#4D6354] block mb-1">Water (L)</label>
              <input
                type="number"
                min="0"
                step="5000"
                value={waterA}
                onChange={(e) => setWaterA(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl border border-[#cfe0d2] font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#4D6354] block mb-1">Fertilizer (kg)</label>
              <input
                type="number"
                min="0"
                step="10"
                value={fertA}
                onChange={(e) => setFertA(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl border border-[#cfe0d2] font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#4D6354] block mb-1">Budget (₹)</label>
              <input
                type="number"
                min="0"
                step="1000"
                value={budgetA}
                onChange={(e) => setBudgetA(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl border border-[#cfe0d2] font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#4D6354] block mb-1">Rain (mm)</label>
              <input
                type="number"
                min="0"
                value={rainA}
                onChange={(e) => setRainA(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl border border-[#cfe0d2] font-bold"
              />
            </div>
          </div>
        </div>

        {/* Scenario 2 */}
        <div className="bg-[#FFF8EE] rounded-2xl p-5 border-2 border-[#f2cfa0] space-y-3.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sun className="w-5 h-5 text-[#B86A0F]" />
              <h2 className="font-extrabold text-sm text-[#8A4F07]">
                Scenario 2: Drought + Low Budget
              </h2>
            </div>
            <select
              value={weatherB}
              onChange={(e) => setWeatherB(e.target.value)}
              className="px-2.5 py-1 rounded-lg border border-[#e5c290] bg-white text-xs font-bold text-[#8A4F07]"
            >
              <option value="Drought">Drought</option>
              <option value="Hot & Dry">Hot & Dry</option>
              <option value="Normal">Normal</option>
              <option value="Heavy Rainfall">Heavy Rainfall</option>
            </select>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="font-bold text-[#8A4F07] block mb-1">Water (L)</label>
              <input
                type="number"
                min="0"
                step="5000"
                value={waterB}
                onChange={(e) => setWaterB(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl border border-[#e5c290] bg-white font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#8A4F07] block mb-1">Fertilizer (kg)</label>
              <input
                type="number"
                min="0"
                step="10"
                value={fertB}
                onChange={(e) => setFertB(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl border border-[#e5c290] bg-white font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#8A4F07] block mb-1">Budget (₹)</label>
              <input
                type="number"
                min="0"
                step="1000"
                value={budgetB}
                onChange={(e) => setBudgetB(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl border border-[#e5c290] bg-white font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#8A4F07] block mb-1">Rain (mm)</label>
              <input
                type="number"
                min="0"
                value={rainB}
                onChange={(e) => setRainB(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-xl border border-[#e5c290] bg-white font-bold"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Shared Editable Crops Table */}
      <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-sm text-[#174F35]">
              Shared Crops & Areas ({crops.length} Crops • {totalArea.toFixed(1)} acres — identical in both scenarios)
            </h2>
            <p className="text-[11px] text-[#55715E]">
              Edit requirements or priorities below, then click <strong>Run Live Demo</strong> to re-solve both scenarios fairly.
            </p>
          </div>
          <button
            type="button"
            onClick={addCrop}
            className="inline-flex items-center gap-1 bg-[#E8F3EA] hover:bg-[#d5ebd9] text-[#174F35] font-bold px-3 py-1.5 rounded-xl text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Crop
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-[#F2F7F3] text-[#174F35]">
                <th className="p-2 rounded-l-xl">Crop</th>
                <th className="p-2">Area (ac)</th>
                <th className="p-2">Stage</th>
                <th className="p-2">Water Need (L)</th>
                <th className="p-2">Fertilizer (kg)</th>
                <th className="p-2">Cost (₹)</th>
                <th className="p-2">Priority</th>
                <th className="p-2 rounded-r-xl">Del</th>
              </tr>
            </thead>
            <tbody>
              {crops.map((c, idx) => (
                <tr key={idx} className="border-b border-[#edf4ee]">
                  <td className="p-1.5">
                    <input
                      value={c.crop_name}
                      onChange={(e) => updateCrop(idx, "crop_name", e.target.value)}
                      className="w-24 px-2 py-1.5 rounded-lg border border-[#cfe0d2] font-bold"
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={c.area_acres}
                      onChange={(e) => updateCrop(idx, "area_acres", Number(e.target.value))}
                      className="w-16 px-2 py-1.5 rounded-lg border border-[#cfe0d2]"
                    />
                  </td>
                  <td className="p-1.5">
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
                  <td className="p-1.5">
                    <input
                      type="number"
                      min="0"
                      value={c.water_requirement_liters}
                      onChange={(e) => updateCrop(idx, "water_requirement_liters", Number(e.target.value))}
                      className="w-24 px-2 py-1.5 rounded-lg border border-[#cfe0d2]"
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      min="0"
                      value={c.fertilizer_requirement_kg ?? 0}
                      onChange={(e) => updateCrop(idx, "fertilizer_requirement_kg", Number(e.target.value))}
                      className="w-20 px-2 py-1.5 rounded-lg border border-[#cfe0d2]"
                    />
                  </td>
                  <td className="p-1.5">
                    <input
                      type="number"
                      min="0"
                      value={c.budget_requirement_inr}
                      onChange={(e) => updateCrop(idx, "budget_requirement_inr", Number(e.target.value))}
                      className="w-24 px-2 py-1.5 rounded-lg border border-[#cfe0d2]"
                    />
                  </td>
                  <td className="p-1.5">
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
                  <td className="p-1.5">
                    <button
                      type="button"
                      onClick={() => removeCrop(idx)}
                      disabled={crops.length <= 1}
                      className="text-red-600 hover:text-red-800 disabled:opacity-30 cursor-pointer p-1"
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

      {/* Loading Indicator */}
      {loading && (
        <div className="bg-white rounded-2xl p-6 border border-[#dce8de] text-center space-y-2">
          <div className="w-8 h-8 mx-auto rounded-full border-4 border-[#E8F3EA] border-t-[#174F35] animate-spin" />
          <p className="text-xs font-bold text-[#174F35]">
            Running SciPy HiGHS Linear Programming solver for both scenarios...
          </p>
        </div>
      )}

      {/* Side-by-Side Results */}
      {!loading && resA && resB && (
        <div className="space-y-6 animate-fadeIn">
          {lastRunAt && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#55715E]">
              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Live LP results computed at {lastRunAt} — all water, fertilizer & budget constraints verified feasible.
              </span>
              {summary && (
                <span>
                  Satisfaction drop under stress: <strong className="text-rose-700">{summary.satisfaction_delta}% pts</strong>
                </span>
              )}
            </div>
          )}

          {/* Scenario 1 vs Scenario 2 Side-by-Side Cards */}
          <div className="grid lg:grid-cols-2 gap-5">
            {[
              { title: "Scenario 1: Normal Weather + High Budget", r: resA, accent: "border-[#287A4B]", headerBg: "bg-[#174F35]" },
              { title: `Scenario 2: ${resB.weather_scenario} + Low Budget`, r: resB, accent: "border-[#E99A36]", headerBg: "bg-[#8A4F07]" },
            ].map(({ title, r, accent, headerBg }) => (
              <div key={title} className={`bg-white rounded-3xl border-2 ${accent} overflow-hidden shadow-xs`}>
                <div className={`${headerBg} text-white px-5 py-3.5 flex items-center justify-between gap-2`}>
                  <div>
                    <h3 className="font-extrabold text-sm">{title}</h3>
                    <p className="text-[11px] opacity-85">
                      {r.weather_scenario} • {r.expected_rainfall_mm} mm rain
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase tracking-wider opacity-80 block">Satisfaction</span>
                    <span className="text-xl font-black text-[#E99A36]">{r.overall_farm_satisfaction_pct}%</span>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  {/* Resource Utilization Bars */}
                  <div className="space-y-2.5 text-xs">
                    {[
                      {
                        label: "Water",
                        icon: Droplets,
                        used: r.total_water_used,
                        avail: r.total_water_available,
                        rem: r.remaining_water_liters,
                        unmet: r.unmet_water_total,
                        util: r.water_utilization_pct,
                        unit: "L",
                        barColor: "bg-sky-600",
                      },
                      {
                        label: "Fertilizer",
                        icon: FlaskConical,
                        used: r.total_fertilizer_used,
                        avail: r.total_fertilizer_available,
                        rem: r.remaining_fertilizer_kg,
                        unmet: r.unmet_fertilizer_total,
                        util: r.fertilizer_utilization_pct,
                        unit: "kg",
                        barColor: "bg-emerald-600",
                      },
                      {
                        label: "Budget",
                        icon: IndianRupee,
                        used: r.total_budget_used,
                        avail: r.total_budget_available,
                        rem: r.remaining_budget_inr,
                        unmet: r.unmet_budget_total,
                        util: r.budget_utilization_pct,
                        unit: "₹",
                        barColor: "bg-amber-500",
                      },
                    ].map((res) => {
                      const Icon = res.icon;
                      const fmt = (n: number) => (res.unit === "₹" ? `₹${n.toLocaleString()}` : `${n.toLocaleString()} ${res.unit}`);
                      return (
                        <div key={res.label} className="bg-[#F7FAF7] rounded-xl p-3 border border-[#e3eee5]">
                          <div className="flex flex-wrap items-center justify-between gap-1 font-bold text-[#174F35]">
                            <span className="inline-flex items-center gap-1">
                              <Icon className="w-3.5 h-3.5" /> {res.label}
                            </span>
                            <span>
                              {fmt(res.used)} / {fmt(res.avail)} ({res.util}%)
                            </span>
                          </div>
                          <div className="h-2 bg-[#e3eee5] rounded-full overflow-hidden my-1.5">
                            <div className={`h-full rounded-full ${res.barColor}`} style={{ width: `${Math.min(100, res.util)}%` }} />
                          </div>
                          <div className="flex justify-between text-[11px]">
                            <span className="text-emerald-700 font-semibold">Remaining: {fmt(res.rem)}</span>
                            <span className={res.unmet > 0 ? "text-rose-700 font-bold" : "text-emerald-700 font-semibold"}>
                              Unmet: {fmt(res.unmet)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Per-crop mini allocation table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px] text-left">
                      <thead>
                        <tr className="bg-[#E8F3EA] text-[#174F35]">
                          <th className="p-2 rounded-l-lg">Crop</th>
                          <th className="p-2">Water</th>
                          <th className="p-2">Fert</th>
                          <th className="p-2">Budget</th>
                          <th className="p-2 rounded-r-lg text-right">Sat %</th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.allocations.map((a) => (
                          <tr key={a.crop_name} className="border-b border-[#edf4ee]">
                            <td className="p-2 font-bold text-[#174F35]">{a.crop_name}</td>
                            <td className="p-2">{a.optimised_water_liters.toLocaleString()} L</td>
                            <td className="p-2">{a.allocated_fertilizer_kg.toLocaleString()} kg</td>
                            <td className="p-2">₹{a.optimised_budget_inr.toLocaleString()}</td>
                            <td className="p-2 text-right">
                              <span className={`px-2 py-0.5 rounded-full border font-bold ${SATISFACTION_COLOR.badge(a.overall_satisfaction_pct)}`}>
                                {a.overall_satisfaction_pct}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Direct Parameter Comparison Table */}
          <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs overflow-x-auto">
            <h3 className="font-extrabold text-base text-[#174F35] mb-3">
              Side-by-Side Comparison Table
              <InfoTooltip
                title="Comparison Summary"
                description="All figures come directly from two independent SciPy HiGHS Linear Programming solves on the exact same crops and acreage."
              />
            </h3>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#E8F3EA] text-[#174F35]">
                  <th className="p-3 rounded-l-xl">Parameter</th>
                  <th className="p-3">Normal Scenario</th>
                  <th className="p-3">Drought Scenario</th>
                  <th className="p-3 rounded-r-xl">Difference (Drought − Normal)</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { label: "Water Available", a: resA.total_water_available, b: resB.total_water_available, unit: "L", badUp: false },
                  { label: "Water Used", a: resA.total_water_used, b: resB.total_water_used, unit: "L", badUp: false },
                  { label: "Remaining Water", a: resA.remaining_water_liters, b: resB.remaining_water_liters, unit: "L", badUp: false },
                  { label: "Unmet Water", a: resA.unmet_water_total, b: resB.unmet_water_total, unit: "L", badUp: true },
                  { label: "Fertilizer Available", a: resA.total_fertilizer_available, b: resB.total_fertilizer_available, unit: "kg", badUp: false },
                  { label: "Fertilizer Used", a: resA.total_fertilizer_used, b: resB.total_fertilizer_used, unit: "kg", badUp: false },
                  { label: "Remaining Fertilizer", a: resA.remaining_fertilizer_kg, b: resB.remaining_fertilizer_kg, unit: "kg", badUp: false },
                  { label: "Unmet Fertilizer", a: resA.unmet_fertilizer_total, b: resB.unmet_fertilizer_total, unit: "kg", badUp: true },
                  { label: "Budget Available", a: resA.total_budget_available, b: resB.total_budget_available, unit: "₹", badUp: false },
                  { label: "Budget Used", a: resA.total_budget_used, b: resB.total_budget_used, unit: "₹", badUp: false },
                  { label: "Remaining Budget", a: resA.remaining_budget_inr, b: resB.remaining_budget_inr, unit: "₹", badUp: false },
                  { label: "Unmet Budget", a: resA.unmet_budget_total, b: resB.unmet_budget_total, unit: "₹", badUp: true },
                  { label: "Overall Satisfaction", a: resA.overall_farm_satisfaction_pct, b: resB.overall_farm_satisfaction_pct, unit: "%", badUp: false },
                ].map((row) => {
                  const fmt = (v: number) =>
                    row.unit === "₹" ? `₹${v.toLocaleString()}` : row.unit === "%" ? `${v}%` : `${v.toLocaleString()} ${row.unit}`;
                  const delta = Math.round((row.b - row.a) * 100) / 100;
                  const deltaColor =
                    delta === 0
                      ? "text-[#55715E]"
                      : (row.badUp ? delta > 0 : delta < 0)
                      ? "text-rose-700 font-bold"
                      : "text-emerald-700 font-bold";
                  return (
                    <tr key={row.label} className="border-b border-[#edf4ee]">
                      <td className="p-2.5 font-bold text-[#174F35]">{row.label}</td>
                      <td className="p-2.5">{fmt(row.a)}</td>
                      <td className="p-2.5">{fmt(row.b)}</td>
                      <td className={`p-2.5 ${deltaColor}`}>
                        {delta > 0 ? "+" : ""}
                        {fmt(delta)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Recharts Visual Comparisons (4 Charts) */}
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl p-5 border border-[#dce8de]">
              <h3 className="font-extrabold text-sm text-[#174F35] mb-3">
                Crop-wise Water Allocation (Liters)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={waterChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#edf4ee" />
                    <XAxis dataKey="crop" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="normalWater" name="Scenario 1: Normal (L)" fill="#174F35" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="droughtWater" name="Scenario 2: Drought (L)" fill="#E99A36" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-[#dce8de]">
              <h3 className="font-extrabold text-sm text-[#174F35] mb-3">
                Crop-wise Fertilizer Allocation (kg)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={fertChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#edf4ee" />
                    <XAxis dataKey="crop" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="normalFert" name="Scenario 1: Normal (kg)" fill="#287A4B" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="droughtFert" name="Scenario 2: Drought (kg)" fill="#d97706" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-[#dce8de]">
              <h3 className="font-extrabold text-sm text-[#174F35] mb-3">
                Crop-wise Budget Allocation (₹ INR)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={budgetChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#edf4ee" />
                    <XAxis dataKey="crop" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="normalBudget" name="Scenario 1: Normal (₹)" fill="#0284c7" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="droughtBudget" name="Scenario 2: Drought (₹)" fill="#dc2626" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-[#dce8de]">
              <h3 className="font-extrabold text-sm text-[#174F35] mb-3">
                Crop Satisfaction Percentage (%)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={satisfactionChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#edf4ee" />
                    <XAxis dataKey="crop" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="normalSat" name="Scenario 1: Normal (%)" fill="#15803d" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="droughtSat" name="Scenario 2: Drought (%)" fill="#dc2626" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Explanations Side-by-Side */}
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="bg-[#E8F3EA] rounded-2xl p-5 border border-[#b4d6bc] space-y-2.5">
              <h3 className="font-extrabold text-sm text-[#174F35] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#287A4B]" />
                Why Scenario 1 Allocated This Way
              </h3>
              <ul className="space-y-2 text-xs text-[#243329]">
                {resA.explanations.map((exp, i) => (
                  <li key={i} className="bg-white rounded-xl p-3 border border-[#c3dfc9] leading-relaxed">
                    {exp}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-[#FFF8EE] rounded-2xl p-5 border border-[#f2cfa0] space-y-2.5">
              <h3 className="font-extrabold text-sm text-[#8A4F07] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#E99A36]" />
                Why Scenario 2 Prioritized Certain Crops
              </h3>
              <ul className="space-y-2 text-xs text-[#4a3210]">
                {resB.explanations.map((exp, i) => (
                  <li key={i} className="bg-white rounded-xl p-3 border border-[#f2cfa0] leading-relaxed">
                    {exp}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Trade-off Analysis + Model Assumptions */}
          <div className="grid lg:grid-cols-2 gap-5">
            {resB.tradeoff_analyses && resB.tradeoff_analyses.length > 0 && (
              <div className="bg-white rounded-2xl p-5 border border-[#dce8de] space-y-2.5">
                <h3 className="font-extrabold text-sm text-[#174F35] flex items-center gap-2">
                  <Scale className="w-4 h-4 text-[#287A4B]" />
                  Drought Trade-off Analysis (LP Sensitivity)
                </h3>
                {resB.tradeoff_analyses.map((ta, idx) => (
                  <div key={idx} className="space-y-2 text-xs">
                    <p className="text-[#395141] leading-relaxed bg-[#F7FAF7] p-3 rounded-xl border border-[#e3eee5]">
                      {ta.summary}
                    </p>
                    <table className="w-full text-[11px] bg-white rounded-xl overflow-hidden border border-[#dce8de]">
                      <thead>
                        <tr className="bg-[#E8F3EA] text-[#174F35]">
                          <th className="p-2 text-left">Crop</th>
                          <th className="p-2 text-right">Water Δ</th>
                          <th className="p-2 text-right">Before → After %</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ta.impacts.map((imp) => (
                          <tr key={imp.crop_name} className="border-t border-[#edf4ee]">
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
                Model Assumptions & Transparency
              </h3>
              <ul className="space-y-1.5 text-[11.5px] text-[#4D6354] list-disc pl-4 leading-relaxed">
                {resB.model_assumptions.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
