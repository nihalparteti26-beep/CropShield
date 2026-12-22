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
} from "recharts";
import { apiFetch, downloadPdfPlan } from "../utils/api";
import { AuthUser, CropRecord, OptimiseResult } from "../types";

interface AgriBalancePageProps {
  user: AuthUser | null;
  linkedScanId?: number | null;
  onNavigate: (page: string) => void;
}

const PIE_COLORS = ["#174F35", "#287A4B", "#E99A36", "#0284c7", "#7c3aed", "#0d9488"];

export const AgriBalancePage: React.FC<AgriBalancePageProps> = ({
  user,
  linkedScanId,
  onNavigate,
}) => {
  const [totalWater, setTotalWater] = useState(320000);
  const [totalBudget, setTotalBudget] = useState(42000);
  const [weatherScenario, setWeatherScenario] = useState("Normal");
  const [expectedRainfall, setExpectedRainfall] = useState(18);
  const [irrigationAvail, setIrrigationAvail] = useState("Canal & Borewell");
  const [scenarioName, setScenarioName] = useState("Smart Farm Allocation Plan");
  const [crops, setCrops] = useState<CropRecord[]>([
    {
      crop_name: "Wheat",
      area_acres: 3.0,
      water_requirement_liters: 145000,
      budget_requirement_inr: 16000,
      growth_stage: "Grain Filling",
      soil_type: "Black Cotton Soil (Vertisol)",
      priority: 1,
    },
    {
      crop_name: "Soybean",
      area_acres: 2.5,
      water_requirement_liters: 110000,
      budget_requirement_inr: 14000,
      growth_stage: "Pod Filling",
      soil_type: "Black Cotton Soil (Vertisol)",
      priority: 1,
    },
    {
      crop_name: "Rice",
      area_acres: 1.5,
      water_requirement_liters: 135000,
      budget_requirement_inr: 11000,
      growth_stage: "Flowering",
      soil_type: "Black Cotton Soil (Vertisol)",
      priority: 2,
    },
    {
      crop_name: "Maize",
      area_acres: 1.5,
      water_requirement_liters: 75000,
      budget_requirement_inr: 8500,
      growth_stage: "Vegetative",
      soil_type: "Black Cotton Soil (Vertisol)",
      priority: 3,
    },
  ]);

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
        setTotalWater(data.total_available_water_liters || 280000);
        setTotalBudget(data.total_budget_inr || 38000);
        setIrrigationAvail(data.irrigation_availability || "Canal & Borewell");
        if (Array.isArray(data.crops) && data.crops.length > 0) {
          setCrops(data.crops);
        }
        if (data.linked_scan) {
          setLinkedScan(data.linked_scan);
          setUseLinkedScan(true);
        }
      })
      .catch(() => {});
  }, [user, linkedScanId]);

  const updateCrop = (idx: number, field: keyof CropRecord, value: any) => {
    setCrops((prev) => prev.map((c, i) => (i === idx ? { ...c, [field]: value } : c)));
  };

  const addCropRow = () => {
    setCrops((prev) => [
      ...prev,
      {
        crop_name: "Mustard",
        area_acres: 1.0,
        water_requirement_liters: 28000,
        budget_requirement_inr: 4000,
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

  const runOptimization = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) {
      onNavigate("login");
      return;
    }
    setError("");
    setLoading(true);
    setRewardMsg("");
    try {
      const payload = {
        scenario_name: scenarioName,
        total_available_water_liters: totalWater,
        total_budget_inr: totalBudget,
        weather_scenario: weatherScenario,
        expected_rainfall_mm: expectedRainfall,
        irrigation_availability: irrigationAvail,
        crops,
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
      setError(err.message || "Optimisation failed.");
    } finally {
      setLoading(false);
    }
  };

  const totalWaterReq = crops.reduce((s, c) => s + Number(c.water_requirement_liters || 0), 0);
  const totalBudgetReq = crops.reduce((s, c) => s + Number(c.budget_requirement_inr || 0), 0);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#B86A0F] bg-[#FFF5E8] px-3 py-1 rounded-full">
            AgriBalance • Linear Programming Engine (SciPy HiGHS)
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#174F35] mt-2">
            Smart Resource Allocation & Optimiser
          </h1>
          <p className="text-xs text-[#4D6354] mt-1">
            Mathematically allocates scarce water and budget across crops—never exceeding available farm limits.
          </p>
        </div>

        {!user && (
          <button
            onClick={() => onNavigate("login")}
            className="bg-[#E99A36] text-[#17281D] font-extrabold px-4 py-2 rounded-xl text-xs cursor-pointer"
          >
            Login / Demo Mode to Optimise
          </button>
        )}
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
      <form onSubmit={runOptimization} className="bg-white rounded-3xl p-5 sm:p-6 border border-[#dce8de] shadow-xs space-y-5">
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
            <label className="font-bold text-[#174F35] block mb-1">Available Water (Liters)</label>
            <input
              type="number"
              min="0"
              value={totalWater}
              onChange={(e) => setTotalWater(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>
          <div>
            <label className="font-bold text-[#174F35] block mb-1">Farming Budget (₹ INR)</label>
            <input
              type="number"
              min="0"
              value={totalBudget}
              onChange={(e) => setTotalBudget(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>
          <div>
            <label className="font-bold text-[#174F35] block mb-1">Weather Scenario</label>
            <select
              value={weatherScenario}
              onChange={(e) => setWeatherScenario(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] bg-white"
            >
              <option value="Normal">Normal</option>
              <option value="Warm">Warm</option>
              <option value="Hot & Dry">Hot & Dry</option>
              <option value="Drought">Drought</option>
              <option value="Rainy">Rainy</option>
            </select>
          </div>
          <div>
            <label className="font-bold text-[#174F35] block mb-1">Expected Rainfall (mm)</label>
            <input
              type="number"
              min="0"
              value={expectedRainfall}
              onChange={(e) => setExpectedRainfall(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>
        </div>

        {/* Dynamic Crop Table */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-extrabold text-sm text-[#174F35]">
                Crop Requirement Analysis ({crops.length} Crops)
              </h2>
              <p className="text-[11px] text-[#55715E]">
                Deficit Water: {Math.max(0, totalWaterReq - totalWater).toLocaleString()} L • Deficit Budget: ₹{Math.max(0, totalBudgetReq - totalBudget).toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              onClick={addCropRow}
              className="inline-flex items-center gap-1 bg-[#E8F3EA] hover:bg-[#d5ebd9] text-[#174F35] font-bold px-3 py-1.5 rounded-xl text-xs cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Add Crop
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#F2F7F3] text-[#174F35]">
                  <th className="p-2.5 rounded-l-xl">Crop Name</th>
                  <th className="p-2.5">Area (ac)</th>
                  <th className="p-2.5">Growth Stage</th>
                  <th className="p-2.5">Water Need (L)</th>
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
                        <option>Flowering</option>
                        <option>Pod Filling</option>
                        <option>Grain Filling</option>
                        <option>Maturity</option>
                      </select>
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min="0"
                        value={c.water_requirement_liters}
                        onChange={(e) => updateCrop(idx, "water_requirement_liters", Number(e.target.value))}
                        className="w-28 px-2 py-1.5 rounded-lg border border-[#cfe0d2]"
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
                        className="px-2 py-1.5 rounded-lg border border-[#cfe0d2] bg-white"
                      >
                        <option value={1}>P1 (High)</option>
                        <option value={2}>P2 (Med)</option>
                        <option value={3}>P3 (Std)</option>
                      </select>
                    </td>
                    <td className="p-2">
                      <button
                        type="button"
                        onClick={() => removeCropRow(idx)}
                        className="text-red-600 hover:text-red-800 cursor-pointer p-1"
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
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-semibold">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#55715E]">
            Irrigation Availability:
            <select
              value={irrigationAvail}
              onChange={(e) => setIrrigationAvail(e.target.value)}
              className="ml-2 px-2.5 py-1 rounded-lg border border-[#cfe0d2] bg-white text-[#174F35] font-bold"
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
            <span>{loading ? "Running LP Solver..." : "Run Smart LP Optimisation"}</span>
          </button>
        </div>
      </form>

      {/* Optimization Results */}
      {result && (
        <div className="space-y-6 animate-fadeIn">
          {/* Summary KPI Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#174F35] text-white rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap gap-6 text-xs">
              <div>
                <p className="text-[#BFE0C7]">Solver Status</p>
                <p className="font-extrabold text-sm">{result.solver_status}</p>
              </div>
              <div>
                <p className="text-[#BFE0C7]">Water Used / Available</p>
                <p className="font-extrabold text-sm">
                  {result.total_water_used.toLocaleString()} / {result.total_water_available.toLocaleString()} L
                </p>
              </div>
              <div>
                <p className="text-[#BFE0C7]">Budget Used / Available</p>
                <p className="font-extrabold text-sm">
                  ₹{result.total_budget_used.toLocaleString()} / ₹{result.total_budget_available.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-[#BFE0C7]">Remaining Reserves</p>
                <p className="font-extrabold text-sm text-[#E99A36]">
                  {result.remaining_water_liters.toLocaleString()} L • ₹{result.remaining_budget_inr.toLocaleString()}
                </p>
              </div>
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
                  <Download className="w-4 h-4" /> Download PDF Report
                </button>
              )}
            </div>
          </div>

          {/* Charts: Fixed vs Smart Bar Chart + Water Pie Chart */}
          <div className="grid lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs">
              <h3 className="font-extrabold text-sm text-[#174F35] mb-3">
                Fixed Area Split vs Smart LP Water Allocation (Liters)
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={result.fixed_vs_smart}>
                    <XAxis dataKey="crop_name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="fixed_water_liters" name="Fixed Water (L)" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="optimised_water_liters" name="Smart LP Water (L)" fill="#174F35" radius={[6, 6, 0, 0]} />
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
          </div>

          {/* Interactive Comparison Table */}
          <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs overflow-x-auto">
            <h3 className="font-extrabold text-base text-[#174F35] mb-3">
              Fixed vs Smart Allocation Comparison Table
            </h3>
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#E8F3EA] text-[#174F35]">
                  <th className="p-2.5 rounded-l-xl">Crop</th>
                  <th className="p-2.5">Fixed Water</th>
                  <th className="p-2.5">Optimised Water</th>
                  <th className="p-2.5">Unmet Water (Opt)</th>
                  <th className="p-2.5">Fixed Budget</th>
                  <th className="p-2.5">Optimised Budget</th>
                  <th className="p-2.5 rounded-r-xl">Unmet Budget (Opt)</th>
                </tr>
              </thead>
              <tbody>
                {result.fixed_vs_smart.map((row) => (
                  <tr key={row.crop_name} className="border-b border-[#edf4ee]">
                    <td className="p-2.5 font-bold text-[#174F35]">{row.crop_name}</td>
                    <td className="p-2.5 text-[#55715E]">{row.fixed_water_liters.toLocaleString()} L</td>
                    <td className="p-2.5 font-extrabold text-sky-700">{row.optimised_water_liters.toLocaleString()} L</td>
                    <td className="p-2.5 text-rose-700">{row.optimised_unmet_water_liters.toLocaleString()} L</td>
                    <td className="p-2.5 text-[#55715E]">₹{row.fixed_budget_inr.toLocaleString()}</td>
                    <td className="p-2.5 font-extrabold text-[#174F35]">₹{row.optimised_budget_inr.toLocaleString()}</td>
                    <td className="p-2.5 text-rose-700">₹{row.optimised_unmet_budget_inr.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Explainable Recommendations & Intelligence Loop Summary */}
          <div className="grid md:grid-cols-2 gap-5">
            <div className="bg-[#E8F3EA] rounded-2xl p-5 border border-[#b4d6bc] space-y-2.5">
              <h3 className="font-extrabold text-sm text-[#174F35] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#287A4B]" />
                Explainable Recommendations
              </h3>
              <ul className="space-y-2 text-xs text-[#243329]">
                {result.explanations.map((exp, i) => (
                  <li key={i} className="bg-white rounded-xl p-3 border border-[#c3dfc9]">
                    {exp}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-[#FFF8EE] rounded-2xl p-5 border border-[#f2cfa0] space-y-2.5">
              <h3 className="font-extrabold text-sm text-[#8A4F07] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#E99A36]" />
                Crop-to-Resource Intelligence Synthesis
              </h3>
              <p className="text-xs text-[#4a3210] leading-relaxed bg-white rounded-xl p-3.5 border border-[#f2cfa0]">
                {result.intelligence_loop_summary}
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                <div className="bg-white rounded-xl p-3 border border-[#f2cfa0] flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-sky-600" />
                  <span>Unmet Water: <strong>{result.unmet_water_total.toLocaleString()} L</strong></span>
                </div>
                <div className="bg-white rounded-xl p-3 border border-[#f2cfa0] flex items-center gap-2">
                  <IndianRupee className="w-4 h-4 text-[#E99A36]" />
                  <span>Unmet Budget: <strong>₹{result.unmet_budget_total.toLocaleString()}</strong></span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
