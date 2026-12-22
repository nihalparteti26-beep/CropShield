import React, { useEffect, useState } from "react";
import { GitCompare, RefreshCw } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";
import { apiFetch } from "../utils/api";
import { AuthUser, OptimiseResult } from "../types";

interface ScenarioSimulatorPageProps {
  user: AuthUser | null;
  onNavigate: (page: string) => void;
}

export const ScenarioSimulatorPage: React.FC<ScenarioSimulatorPageProps> = ({ user, onNavigate }) => {
  // Interactive Sliders for Scenario B (What-If) vs Scenario A (Normal)
  const [waterA, setWaterA] = useState(380000);
  const [budgetA, setBudgetA] = useState(48000);
  const [rainA, setRainA] = useState(22);

  const [waterB, setWaterB] = useState(210000);
  const [budgetB, setBudgetB] = useState(30000);
  const [rainB, setRainB] = useState(2);
  const [weatherB, setWeatherB] = useState("Drought");
  const [areaScaleB, setAreaScaleB] = useState(1.0);

  const [resA, setResA] = useState<OptimiseResult | null>(null);
  const [resB, setResB] = useState<OptimiseResult | null>(null);
  const [loading, setLoading] = useState(false);

  const baseCrops = [
    { crop_name: "Wheat", area_acres: 3.0, water_requirement_liters: 145000, budget_requirement_inr: 16000, growth_stage: "Grain Filling", priority: 1 },
    { crop_name: "Soybean", area_acres: 2.5, water_requirement_liters: 110000, budget_requirement_inr: 14000, growth_stage: "Pod Filling", priority: 1 },
    { crop_name: "Rice", area_acres: 1.5, water_requirement_liters: 135000, budget_requirement_inr: 11000, growth_stage: "Flowering", priority: 2 },
    { crop_name: "Maize", area_acres: 1.5, water_requirement_liters: 75000, budget_requirement_inr: 8500, growth_stage: "Vegetative", priority: 3 },
  ];

  const runComparison = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const scaledCropsB = baseCrops.map((c) => ({
        ...c,
        area_acres: Number((c.area_acres * areaScaleB).toFixed(1)),
        water_requirement_liters: Math.round(c.water_requirement_liters * areaScaleB),
        budget_requirement_inr: Math.round(c.budget_requirement_inr * areaScaleB),
      }));

      const data = await apiFetch<{ scenario_a: OptimiseResult; scenario_b: OptimiseResult }>(
        "/api/agribalance/compare",
        {
          method: "POST",
          body: JSON.stringify({
            title: "Scenario A (Normal) vs Scenario B (What-If)",
            scenario_a: {
              scenario_name: "Scenario A: Normal Weather & Budget",
              total_available_water_liters: waterA,
              total_budget_inr: budgetA,
              weather_scenario: "Normal",
              expected_rainfall_mm: rainA,
              irrigation_availability: "Canal & Borewell",
              crops: baseCrops,
            },
            scenario_b: {
              scenario_name: `Scenario B: ${weatherB} & Adjusted Resources`,
              total_available_water_liters: waterB,
              total_budget_inr: budgetB,
              weather_scenario: weatherB,
              expected_rainfall_mm: rainB,
              irrigation_availability: "Limited Borewell",
              crops: scaledCropsB,
            },
          }),
        }
      );
      setResA(data.scenario_a);
      setResB(data.scenario_b);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) runComparison();
  }, [user]);

  if (!user) {
    return (
      <div className="p-8 max-w-2xl mx-auto text-center">
        <h2 className="text-xl font-extrabold text-[#174F35]">Sign in to Use What-If Scenario Simulator</h2>
        <button
          onClick={() => onNavigate("login")}
          className="mt-4 bg-[#174F35] text-white font-bold px-5 py-2.5 rounded-xl text-xs cursor-pointer"
        >
          Login / Demo Session
        </button>
      </div>
    );
  }

  const chartData =
    resA && resB
      ? resA.allocations.map((a, idx) => ({
          crop: a.crop_name,
          normalWater: a.optimised_water_liters,
          whatIfWater: resB.allocations[idx]?.optimised_water_liters || 0,
          normalBudget: a.optimised_budget_inr,
          whatIfBudget: resB.allocations[idx]?.optimised_budget_inr || 0,
        }))
      : [];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#174F35] flex items-center gap-2">
            <GitCompare className="w-6 h-6 text-[#287A4B]" />
            <span>Interactive What-If Scenario Simulator</span>
          </h1>
          <p className="text-xs text-[#55715E] mt-1">
            Adjust sliders to compare Scenario A (Normal Weather & Budget) against Scenario B (Drought & Reduced Budget).
          </p>
        </div>
        <button
          onClick={runComparison}
          disabled={loading}
          className="inline-flex items-center gap-2 bg-[#174F35] hover:bg-[#287A4B] text-white font-bold px-4 py-2.5 rounded-xl text-xs cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          <span>{loading ? "Recalculating..." : "Recalculate Scenarios"}</span>
        </button>
      </div>

      {/* Interactive Sliders */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Scenario A Controls */}
        <div className="bg-white rounded-2xl p-5 border border-[#dce8de] space-y-3">
          <h2 className="font-extrabold text-sm text-[#174F35]">Scenario A: Normal Weather & Budget</h2>
          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between font-bold mb-1">
                <span>Water Availability</span>
                <span>{waterA.toLocaleString()} L</span>
              </div>
              <input type="range" min={100000} max={500000} step={10000} value={waterA} onChange={(e) => setWaterA(Number(e.target.value))} className="w-full accent-[#174F35]" />
            </div>
            <div>
              <div className="flex justify-between font-bold mb-1">
                <span>Farming Budget</span>
                <span>₹{budgetA.toLocaleString()}</span>
              </div>
              <input type="range" min={15000} max={70000} step={1000} value={budgetA} onChange={(e) => setBudgetA(Number(e.target.value))} className="w-full accent-[#174F35]" />
            </div>
            <div>
              <div className="flex justify-between font-bold mb-1">
                <span>Expected Rainfall</span>
                <span>{rainA} mm</span>
              </div>
              <input type="range" min={0} max={60} step={2} value={rainA} onChange={(e) => setRainA(Number(e.target.value))} className="w-full accent-[#174F35]" />
            </div>
          </div>
        </div>

        {/* Scenario B Controls */}
        <div className="bg-[#FFF8EE] rounded-2xl p-5 border border-[#f2cfa0] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-sm text-[#8A4F07]">Scenario B: Drought / Stress Simulation</h2>
            <select
              value={weatherB}
              onChange={(e) => setWeatherB(e.target.value)}
              className="px-2.5 py-1 rounded-lg border border-[#e5c290] bg-white text-xs font-bold"
            >
              <option value="Drought">Drought</option>
              <option value="Hot & Dry">Hot & Dry</option>
              <option value="Normal">Normal</option>
            </select>
          </div>
          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between font-bold mb-1">
                <span>Reduced Water Availability</span>
                <span>{waterB.toLocaleString()} L</span>
              </div>
              <input type="range" min={80000} max={450000} step={10000} value={waterB} onChange={(e) => setWaterB(Number(e.target.value))} className="w-full accent-[#E99A36]" />
            </div>
            <div>
              <div className="flex justify-between font-bold mb-1">
                <span>Reduced Budget</span>
                <span>₹{budgetB.toLocaleString()}</span>
              </div>
              <input type="range" min={10000} max={60000} step={1000} value={budgetB} onChange={(e) => setBudgetB(Number(e.target.value))} className="w-full accent-[#E99A36]" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between font-bold mb-1">
                  <span>Rainfall</span>
                  <span>{rainB} mm</span>
                </div>
                <input type="range" min={0} max={50} step={1} value={rainB} onChange={(e) => setRainB(Number(e.target.value))} className="w-full accent-[#E99A36]" />
              </div>
              <div>
                <div className="flex justify-between font-bold mb-1">
                  <span>Crop Area Scale</span>
                  <span>{areaScaleB}x</span>
                </div>
                <input type="range" min={0.5} max={1.5} step={0.1} value={areaScaleB} onChange={(e) => setAreaScaleB(Number(e.target.value))} className="w-full accent-[#E99A36]" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Comparison Charts & Side-by-Side Metrics */}
      {resA && resB && (
        <div className="space-y-5">
          <div className="grid md:grid-cols-2 gap-4 text-xs">
            <div className="bg-white rounded-2xl p-4 border border-[#dce8de]">
              <h3 className="font-extrabold text-[#174F35]">Scenario A Results (Normal)</h3>
              <p className="mt-1">Water Used: <strong>{resA.total_water_used.toLocaleString()} L</strong> | Unmet: <strong>{resA.unmet_water_total.toLocaleString()} L</strong></p>
              <p>Budget Used: <strong>₹{resA.total_budget_used.toLocaleString()}</strong> | Unmet: <strong>₹{resA.unmet_budget_total.toLocaleString()}</strong></p>
            </div>
            <div className="bg-[#FFF8EE] rounded-2xl p-4 border border-[#f2cfa0]">
              <h3 className="font-extrabold text-[#8A4F07]">Scenario B Results ({weatherB})</h3>
              <p className="mt-1">Water Used: <strong>{resB.total_water_used.toLocaleString()} L</strong> | Unmet: <strong className="text-rose-700">{resB.unmet_water_total.toLocaleString()} L</strong></p>
              <p>Budget Used: <strong>₹{resB.total_budget_used.toLocaleString()}</strong> | Unmet: <strong className="text-rose-700">₹{resB.unmet_budget_total.toLocaleString()}</strong></p>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-[#dce8de]">
            <h3 className="font-extrabold text-sm text-[#174F35] mb-3">
              Water Allocation Shift: Scenario A vs Scenario B (Liters)
            </h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="crop" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="normalWater" name="Scenario A: Normal (L)" fill="#174F35" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="whatIfWater" name="Scenario B: Stress/Drought (L)" fill="#E99A36" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
