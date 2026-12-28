const TIMEOUT_MS = 12000;

async function requestJson(url) {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) throw new Error("PUBLIC_DATA_HTTP_" + response.status);
  return response.json();
}

async function geocode(place) {
  const query = String(place || "").trim().slice(0, 120);
  if (!query) throw new Error("LOCATION_REQUIRED");
  const url = "https://geocoding-api.open-meteo.com/v1/search?name=" +
    encodeURIComponent(query) + "&count=1&language=pt&format=json";
  const packet = await requestJson(url);
  const item = packet?.results?.[0];
  if (!item || !Number.isFinite(item.latitude) || !Number.isFinite(item.longitude)) {
    throw new Error("LOCATION_NOT_FOUND");
  }
  return {
    name: [item.name, item.admin1, item.country].filter(Boolean).join(", "),
    latitude: item.latitude,
    longitude: item.longitude,
    timezone: String(item.timezone || "auto")
  };
}

export async function getPublicData(input = {}) {
  const dataset = String(input.dataset || "").trim().toLowerCase();
  if (dataset === "natural_events") {
    const url = "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=20";
    const packet = await requestJson(url);
    const events = (packet.events || []).slice(0, 20).map(item => ({
      id: String(item.id || "").slice(0, 80),
      title: String(item.title || "Evento sem título").slice(0, 180),
      category: (item.categories || []).map(category => String(category.title || "")).filter(Boolean).slice(0, 5),
      updatedAt: item.geometry?.at(-1)?.date || null,
      coordinates: item.geometry?.at(-1)?.coordinates || null,
      sources: (item.sources || []).map(source => ({ id: source.id, url: source.url })).slice(0, 5)
    }));
    return { dataset, provider: "NASA EONET", source: url, generatedAt: new Date().toISOString(), count: packet.count ?? events.length, events };
  }

  if (dataset === "earthquakes") {
    const place = String(input.location || "").trim() ? await geocode(input.location) : null;
    const url = place
      ? "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=" +
        encodeURIComponent(new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()) +
        "&latitude=" + place.latitude + "&longitude=" + place.longitude +
        "&maxradiuskm=500&orderby=time&limit=20"
      : "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";
    const packet = await requestJson(url);
    const events = (packet.features || []).slice(0, 20).map(item => ({
      magnitude: item.properties?.mag,
      place: String(item.properties?.place || "Local não informado").slice(0, 180),
      occurredAt: Number.isFinite(item.properties?.time) ? new Date(item.properties.time).toISOString() : null,
      depthKm: Array.isArray(item.geometry?.coordinates) ? item.geometry.coordinates[2] : null,
      url: item.properties?.url || null
    }));
    return { dataset, location: place?.name || "Global", radiusKm: place ? 500 : null, source: url, generatedAt: new Date().toISOString(), count: packet.metadata?.count ?? events.length, events };
  }

  if (dataset !== "weather" && dataset !== "air_quality") {
    throw new Error("UNSUPPORTED_PUBLIC_DATASET");
  }

  const place = await geocode(input.location);
  if (dataset === "weather") {
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + place.latitude +
      "&longitude=" + place.longitude +
      "&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m" +
      "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max" +
      "&forecast_days=3&timezone=auto";
    const packet = await requestJson(url);
    return {
      dataset, location: place.name, timezone: packet.timezone || place.timezone,
      source: url, generatedAt: new Date().toISOString(),
      current: packet.current || null, daily: packet.daily || null,
      units: { current: packet.current_units || {}, daily: packet.daily_units || {} }
    };
  }

  const url = "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=" + place.latitude +
    "&longitude=" + place.longitude +
    "&current=european_aqi,us_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone,sulphur_dioxide";
  const packet = await requestJson(url);
  return {
    dataset, location: place.name, timezone: packet.timezone || place.timezone,
    source: url, generatedAt: new Date().toISOString(),
    current: packet.current || null,
    units: packet.current_units || {},
    note: "Índices e concentrações são dados estimados pelo serviço para a área consultada; não substituem uma estação local certificada."
  };
}
