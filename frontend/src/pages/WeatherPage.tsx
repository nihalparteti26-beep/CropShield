import React, { useEffect, useState } from "react";
import { CloudSun, Droplets, Wind, Thermometer, Search, AlertCircle } from "lucide-react";
import { apiFetch } from "../utils/api";
import { fetchBrowserWeather } from "../utils/browserWeather";
import { AuthUser, WeatherData } from "../types";

interface WeatherPageProps {
  user: AuthUser | null;
}

export const WeatherPage: React.FC<WeatherPageProps> = ({ user }) => {
  const [location, setLocation] = useState(
    user ? `${user.district}, ${user.state}` : "Indore, Madhya Pradesh"
  );
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadWeather = async (loc: string) => {
    setLoading(true);
    try {
      const res = await apiFetch<{ weather: WeatherData }>(
        `/api/weather/current?location=${encodeURIComponent(loc)}`
      );
      let current = res.weather;
      if (!current.is_live) {
        // Keep the server's labelled fallback if the browser request fails too.
        current = await fetchBrowserWeather(loc).catch(() => current);
      }
      setWeather(current);
      const hist = await apiFetch<{ history: any[] }>(
        `/api/weather/history?location=${encodeURIComponent(loc.split(",")[0])}`
      );
      setHistory(hist.history || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWeather(location);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadWeather(location);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#174F35] flex items-center gap-2">
            <CloudSun className="w-6 h-6 text-sky-600" />
            <span>Smart Weather Monitoring & Irrigation Advisory</span>
          </h1>
          <p className="text-xs text-[#55715E] mt-1">
            Connected directly to CropSense AI and AgriBalance rainfall & heat-stress calculations.
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="District, State"
            className="px-3.5 py-2 rounded-xl border border-[#cfe0d2] bg-white text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 bg-[#174F35] text-white font-bold px-3.5 py-2 rounded-xl text-xs cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" /> Check
          </button>
        </form>
      </div>

      {loading || !weather ? (
        <div className="p-8 bg-white rounded-2xl border border-[#dce8de] text-sm text-[#55715E]">
          Fetching weather data...
        </div>
      ) : (
        <>
          {!weather.is_live && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{weather.status_message}</span>
            </div>
          )}

          <div className="bg-gradient-to-r from-[#174F35] to-[#287A4B] text-white rounded-3xl p-6 shadow-md grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-2">
              <span className="text-[10px] font-bold uppercase bg-white/15 px-2.5 py-0.5 rounded-full">
                {weather.is_live ? "Live API Weather" : "Demo Fallback Mode"}
              </span>
              <h2 className="text-2xl font-extrabold mt-2">{weather.location_name}</h2>
              <p className="text-sm text-[#DCF0E0] mt-1">{weather.condition_text}</p>
            </div>

            <div className="bg-white/10 rounded-2xl p-3.5 flex items-center gap-3">
              <Thermometer className="w-6 h-6 text-[#E99A36]" />
              <div>
                <p className="text-[11px] text-[#BFE0C7]">Temperature</p>
                <p className="text-xl font-extrabold">{weather.temperature_c}°C</p>
              </div>
            </div>

            <div className="bg-white/10 rounded-2xl p-3.5 flex items-center gap-3">
              <Droplets className="w-6 h-6 text-sky-300" />
              <div>
                <p className="text-[11px] text-[#BFE0C7]">Humidity / Rain Prob</p>
                <p className="text-xl font-extrabold">
                  {weather.humidity_pct}% / {weather.rainfall_probability_pct}%
                </p>
              </div>
            </div>

            <div className="bg-white/10 rounded-2xl p-3.5 flex items-center gap-3">
              <Wind className="w-6 h-6 text-emerald-200" />
              <div>
                <p className="text-[11px] text-[#BFE0C7]">Wind / Rain</p>
                <p className="text-xl font-extrabold">
                  {weather.wind_speed_kmh} km/h
                </p>
                <p className="text-[10px] text-[#DCEEE0]">Rainfall: {weather.rainfall_mm} mm</p>
              </div>
            </div>
          </div>

          {/* 5-Day Forecast */}
          <div className="bg-white rounded-2xl p-5 border border-[#dce8de]">
            <h3 className="font-extrabold text-base text-[#174F35] mb-3">5-Day Agricultural Forecast</h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {weather.forecast.map((d) => (
                <div key={d.date} className="bg-[#F7FAF7] rounded-2xl p-3.5 border border-[#e0ece2] text-xs space-y-1">
                  <p className="font-extrabold text-[#174F35]">{d.date}</p>
                  <p className="text-[#4D6354]">{d.condition}</p>
                  <p className="font-bold text-[#174F35]">
                    {d.temp_max}° / {d.temp_min}°C
                  </p>
                  <p className="text-sky-700 font-semibold">
                    Rain: {d.rain_mm} mm ({d.rain_prob}%)
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Weather History */}
          {history.length > 0 && (
            <div className="bg-white rounded-2xl p-5 border border-[#dce8de]">
              <h3 className="font-extrabold text-sm text-[#174F35] mb-3">Recent Weather Log</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-[#E8F3EA] text-[#174F35]">
                      <th className="p-2 rounded-l-lg">Location</th>
                      <th className="p-2">Temp</th>
                      <th className="p-2">Humidity</th>
                      <th className="p-2">Rain Prob</th>
                      <th className="p-2">Source</th>
                      <th className="p-2 rounded-r-lg">Recorded</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.slice(0, 5).map((h) => (
                      <tr key={h.id} className="border-b border-[#edf4ee]">
                        <td className="p-2 font-semibold">{h.location_name}</td>
                        <td className="p-2">{h.temperature_c}°C</td>
                        <td className="p-2">{h.humidity_pct}%</td>
                        <td className="p-2">{h.rainfall_probability_pct}%</td>
                        <td className="p-2">{h.source_mode}</td>
                        <td className="p-2 text-[#55715E]">{new Date(h.fetched_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
