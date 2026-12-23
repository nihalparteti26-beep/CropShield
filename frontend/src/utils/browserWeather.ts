import { WeatherData } from "../types";

function conditionText(code: number): string {
  if (code === 0) return "Clear Sky";
  if ([1, 2, 3].includes(code)) return "Partly Cloudy";
  if ([45, 48].includes(code)) return "Fog / Mist";
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return "Rain Showers";
  if ([95, 96, 99].includes(code)) return "Thunderstorm";
  return "Warm & Partly Cloudy";
}

async function getJson(url: string): Promise<any> {
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Weather request failed (${res.status})`);
  return res.json();
}

/** Calls Open-Meteo from the visitor's browser, so Render's shared IP is not used. */
export async function fetchBrowserWeather(location: string): Promise<WeatherData> {
  const name = location.split(",")[0].trim();
  const geo = await getJson(
    `https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(name)}`
  );
  const place = geo.results?.[0];
  if (!place) throw new Error("Location not found");

  const data = await getJson(
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
      "&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max" +
      "&timezone=Asia%2FKolkata&forecast_days=5"
  );
  const { current, daily } = data;
  const forecast = daily.time.map((date: string, i: number) => ({
    date,
    temp_max: daily.temperature_2m_max[i],
    temp_min: daily.temperature_2m_min[i],
    rain_mm: daily.precipitation_sum[i],
    rain_prob: daily.precipitation_probability_max[i],
    condition: conditionText(daily.weather_code[i]),
  }));

  return {
    location_name: location,
    latitude: place.latitude,
    longitude: place.longitude,
    temperature_c: current.temperature_2m,
    humidity_pct: current.relative_humidity_2m,
    rainfall_mm: current.precipitation,
    rainfall_probability_pct: forecast[0].rain_prob,
    wind_speed_kmh: current.wind_speed_10m,
    condition_text: conditionText(current.weather_code),
    forecast,
    source_mode: "open_meteo_live",
    is_live: true,
    status_message: "Live weather fetched from Open-Meteo in your browser.",
    fetched_at: new Date().toISOString(),
  };
}
