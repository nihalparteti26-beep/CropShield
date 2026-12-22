import React, { useEffect, useState } from "react";
import { Sprout, Plus, Trash2, Save, CheckCircle2 } from "lucide-react";
import { apiFetch } from "../utils/api";
import { CropRecord } from "../types";

export const MyFarmPage: React.FC = () => {
  const [farm, setFarm] = useState<any>(null);
  const [soil, setSoil] = useState<any>(null);
  const [crops, setCrops] = useState<CropRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [newCrop, setNewCrop] = useState({
    crop_name: "Wheat",
    variety: "Standard",
    area_acres: 1.5,
    growth_stage: "Vegetative",
    water_requirement_liters: 65000,
    budget_requirement_inr: 8500,
    priority: 2,
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const dash = await apiFetch("/api/farm/dashboard");
      setFarm(dash.farm);
      setSoil(dash.soil);
      setCrops(dash.crops);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveFarm = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/farm/details", {
      method: "PUT",
      body: JSON.stringify(farm),
    });
    setMsg("Farm water, budget, and location saved!");
  };

  const saveSoil = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/farm/soil", {
      method: "PUT",
      body: JSON.stringify(soil),
    });
    setMsg("Soil Health parameters saved!");
  };

  const addCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/farm/crops", {
      method: "POST",
      body: JSON.stringify(newCrop),
    });
    setMsg(`Added ${newCrop.crop_name} to your farm.`);
    loadData();
  };

  const removeCrop = async (id?: number) => {
    if (!id) return;
    await apiFetch(`/api/farm/crops/${id}`, { method: "DELETE" });
    setMsg("Crop removed.");
    loadData();
  };

  if (loading || !farm || !soil) {
    return <div className="p-6 text-sm text-[#55715E]">Loading farm profile...</div>;
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#174F35] flex items-center gap-2">
            <Sprout className="w-6 h-6 text-[#287A4B]" />
            <span>My Farm, Soil & Crops</span>
          </h1>
          <p className="text-xs text-[#55715E]">
            Keep your water, budget, soil card, and crop plots updated for accurate CropSense & AgriBalance results.
          </p>
        </div>
        {msg && (
          <div className="flex items-center gap-1.5 bg-[#E8F3EA] border border-[#b4d6bc] text-[#174F35] px-3 py-1.5 rounded-xl text-xs font-bold">
            <CheckCircle2 className="w-4 h-4" />
            <span>{msg}</span>
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Farm Resources */}
        <form onSubmit={saveFarm} className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs space-y-3">
          <h2 className="font-extrabold text-base text-[#174F35]">Farm Water & Budget Capacity</h2>
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-bold block mb-1">Farm Name</label>
              <input
                value={farm.name}
                onChange={(e) => setFarm({ ...farm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Irrigation Source</label>
              <input
                value={farm.irrigation_source}
                onChange={(e) => setFarm({ ...farm, irrigation_source: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Available Water (Liters)</label>
              <input
                type="number"
                value={farm.available_water_liters}
                onChange={(e) => setFarm({ ...farm, available_water_liters: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Remaining Budget (₹ INR)</label>
              <input
                type="number"
                value={farm.remaining_budget_inr}
                onChange={(e) => setFarm({ ...farm, remaining_budget_inr: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 bg-[#174F35] text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer">
            <Save className="w-3.5 h-3.5" /> Save Farm Details
          </button>
        </form>

        {/* Soil Information */}
        <form onSubmit={saveSoil} className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs space-y-3">
          <h2 className="font-extrabold text-base text-[#174F35]">Soil Health Information</h2>
          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="font-bold block mb-1">Soil Type</label>
              <input
                value={soil.soil_type}
                onChange={(e) => setSoil({ ...soil, soil_type: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Soil pH</label>
              <input
                type="number"
                step="0.1"
                value={soil.ph_level}
                onChange={(e) => setSoil({ ...soil, ph_level: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Moisture (%)</label>
              <input
                type="number"
                value={soil.moisture_pct}
                onChange={(e) => setSoil({ ...soil, moisture_pct: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2]"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Nitrogen</label>
              <select
                value={soil.nitrogen_level}
                onChange={(e) => setSoil({ ...soil, nitrogen_level: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] bg-white"
              >
                <option>Low</option>
                <option>Medium-Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>
            </div>
            <div>
              <label className="font-bold block mb-1">Phosphorus</label>
              <select
                value={soil.phosphorus_level}
                onChange={(e) => setSoil({ ...soil, phosphorus_level: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] bg-white"
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>
            </div>
            <div>
              <label className="font-bold block mb-1">Potassium</label>
              <select
                value={soil.potassium_level}
                onChange={(e) => setSoil({ ...soil, potassium_level: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#cfe0d2] bg-white"
              >
                <option>Low</option>
                <option>Adequate</option>
                <option>High</option>
              </select>
            </div>
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 bg-[#287A4B] text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer">
            <Save className="w-3.5 h-3.5" /> Save Soil Info
          </button>
        </form>
      </div>

      {/* Crops Table + Add Crop */}
      <div className="bg-white rounded-2xl p-5 border border-[#dce8de] shadow-2xs space-y-4">
        <h2 className="font-extrabold text-base text-[#174F35]">Registered Crops</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-[#E8F3EA] text-[#174F35]">
                <th className="p-2.5 rounded-l-xl">Crop</th>
                <th className="p-2.5">Area (ac)</th>
                <th className="p-2.5">Stage</th>
                <th className="p-2.5">Water Req (L)</th>
                <th className="p-2.5">Budget Req (₹)</th>
                <th className="p-2.5">Priority</th>
                <th className="p-2.5">Health Status</th>
                <th className="p-2.5 rounded-r-xl">Action</th>
              </tr>
            </thead>
            <tbody>
              {crops.map((c) => (
                <tr key={c.id} className="border-b border-[#edf4ee]">
                  <td className="p-2.5 font-bold text-[#174F35]">{c.crop_name}</td>
                  <td className="p-2.5">{c.area_acres}</td>
                  <td className="p-2.5">{c.growth_stage}</td>
                  <td className="p-2.5">{Number(c.water_requirement_liters).toLocaleString()}</td>
                  <td className="p-2.5">₹{Number(c.budget_requirement_inr).toLocaleString()}</td>
                  <td className="p-2.5">P{c.priority}</td>
                  <td className="p-2.5">{c.health_status}</td>
                  <td className="p-2.5">
                    <button onClick={() => removeCrop(c.id)} className="text-red-600 hover:text-red-800 cursor-pointer" title="Delete crop">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form onSubmit={addCrop} className="pt-4 border-t border-[#e3eee5] grid sm:grid-cols-6 gap-2.5 items-end text-xs">
          <div>
            <label className="font-bold block mb-1">Crop Name</label>
            <input
              required
              value={newCrop.crop_name}
              onChange={(e) => setNewCrop({ ...newCrop, crop_name: e.target.value })}
              className="w-full px-2.5 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>
          <div>
            <label className="font-bold block mb-1">Area (ac)</label>
            <input
              type="number"
              step="0.1"
              required
              value={newCrop.area_acres}
              onChange={(e) => setNewCrop({ ...newCrop, area_acres: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>
          <div>
            <label className="font-bold block mb-1">Growth Stage</label>
            <select
              value={newCrop.growth_stage}
              onChange={(e) => setNewCrop({ ...newCrop, growth_stage: e.target.value })}
              className="w-full px-2.5 py-2 rounded-xl border border-[#cfe0d2] bg-white"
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
            <label className="font-bold block mb-1">Water Req (L)</label>
            <input
              type="number"
              required
              value={newCrop.water_requirement_liters}
              onChange={(e) => setNewCrop({ ...newCrop, water_requirement_liters: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>
          <div>
            <label className="font-bold block mb-1">Budget Req (₹)</label>
            <input
              type="number"
              required
              value={newCrop.budget_requirement_inr}
              onChange={(e) => setNewCrop({ ...newCrop, budget_requirement_inr: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-xl border border-[#cfe0d2]"
            />
          </div>
          <button type="submit" className="bg-[#174F35] text-white font-bold px-3 py-2 rounded-xl flex items-center justify-center gap-1 cursor-pointer">
            <Plus className="w-4 h-4" /> Add Crop
          </button>
        </form>
      </div>
    </div>
  );
};
