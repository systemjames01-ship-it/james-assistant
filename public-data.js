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
  if (dataset === "space_weather") {
    const kpUrl = "https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json";
    const alertsUrl = "https://services.swpc.noaa.gov/products/alerts.json";
    const [kpPacket, alertsPacket] = await Promise.all([
      requestJson(kpUrl),
      requestJson(alertsUrl).catch(() => [])
    ]);
    const headers = Array.isArray(kpPacket?.[0]) ? kpPacket[0] : [];
    const kpIndex = headers.indexOf("Kp");
    const timeIndex = headers.indexOf("time_tag");
    const kp = (Array.isArray(kpPacket) ? kpPacket.slice(1) : [])
      .filter(row => Array.isArray(row) && kpIndex >= 0 && Number.isFinite(Number(row[kpIndex])))
      .slice(-24)
      .map(row => ({ time: timeIndex >= 0 ? row[timeIndex] : null, kp: Number(row[kpIndex]) }));
    const alerts = (Array.isArray(alertsPacket) ? alertsPacket : [])
      .slice(-30).reverse().map(item => ({
        issueTime: String(item.issue_datetime || item.issue_time || "").slice(0, 40),
        productId: String(item.product_id || "").slice(0, 60),
        message: String(item.message || "").slice(0, 1200)
      }));
    return {
      dataset, provider: "NOAA Space Weather Prediction Center",
      generatedAt: new Date().toISOString(),
      sources: [kpUrl, alertsUrl],
      latestKp: kp.at(-1) || null,
      kpHistory: kp,
      recentAlerts: alerts,
      interpretation: "Kp é um índice planetário de atividade geomagnética de 0 a 9. Valores elevados indicam maior perturbação geomagnética, não uma previsão direta de impacto local ou dano."
    };
  }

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


// Scheduled public planetary monitoring. These are source feeds, not continuous video.
export async function collectPlanetaryMonitoring() {
  const datasets = ["natural_events", "earthquakes", "space_weather", "local_weather"];
  const results = await Promise.all(datasets.map(async dataset => {
    try { return { dataset, ok: true, data: await getPublicData({ dataset: dataset === "local_weather" ? "weather" : dataset, location: dataset === "local_weather" ? "Campo Alegre de Lourdes, Bahia" : undefined }) }; }
    catch (error) { return { dataset, ok: false, error: String(error?.message || "SOURCE_UNAVAILABLE").slice(0, 180) }; }
  }));
  const events = [];
  for (const result of results) {
    if (!result.ok) continue;
    const data = result.data;
    if (result.dataset === "natural_events") {
      for (const item of data.events || []) {
        const category = item.category?.[0] || "Earth observation";
        const risk = /wildfire|volcano|severe storm|flood|dust|ice/i.test(category) ? "medium" : "info";
        events.push({ eventKey: "nasa:" + item.id, source: "NASA EONET", category, title: item.title,
          severity: risk, sourceUrl: item.sources?.[0]?.url || data.source, sourceUpdatedAt: item.updatedAt || null, details: item });
      }
    } else if (result.dataset === "earthquakes") {
      for (const item of data.events || []) {
        const magnitude = Number(item.magnitude);
        const severity = magnitude >= 6.5 ? "critical" : magnitude >= 5 ? "high" : magnitude >= 4 ? "medium" : "info";
        events.push({ eventKey: "usgs:" + (item.url || [item.place, item.occurredAt].join(":")), source: "USGS",
          category: "earthquake", title: (Number.isFinite(magnitude) ? "Terremoto M" + magnitude.toFixed(1) + " — " : "Terremoto — ") + item.place,
          severity, sourceUrl: item.url || data.source, sourceUpdatedAt: item.occurredAt || null, details: item });
      }
    } else if (result.dataset === "local_weather") {
      const current = data.current || {};
      const hourKey = String(current.time || data.generatedAt).slice(0, 13);
      const temperature = Number.isFinite(Number(current.temperature_2m)) ? Number(current.temperature_2m) : null;
      const precipitation = Number.isFinite(Number(current.precipitation)) ? Number(current.precipitation) : null;
      const wind = Number.isFinite(Number(current.wind_speed_10m)) ? Number(current.wind_speed_10m) : null;
      events.push({
        eventKey: "local-weather:campo-alegre-de-lourdes:" + hourKey,
        source: "Open-Meteo · Campo Alegre de Lourdes", category: "local_weather",
        title: "Campo Alegre de Lourdes · " + (temperature === null ? "temperatura indisponível" : temperature + " °C") +
          " · chuva " + (precipitation === null ? "—" : precipitation + " mm") +
          " · vento " + (wind === null ? "—" : wind + " km/h"),
        severity: "info", sourceUrl: data.source, sourceUpdatedAt: current.time || data.generatedAt,
        details: { location: data.location, timezone: data.timezone, current, daily: data.daily || null,
          units: data.units || {}, note: "Dados meteorológicos de modelo para a sede municipal; não são uma medição de estação instalada no local." }
      });
    } else if (result.dataset === "space_weather") {
      for (const item of data.recentAlerts || []) {
        const match = String(item.message || "").match(/G([1-5])/i), level = match ? Number(match[1]) : 0;
        const severity = level >= 4 ? "critical" : level >= 3 ? "high" : level >= 1 ? "medium" : "info";
        events.push({ eventKey: "noaa:" + (item.productId || "alert") + ":" + (item.issueTime || ""),
          source: "NOAA SWPC", category: "space_weather", title: item.productId || "Alerta de clima espacial",
          severity, sourceUrl: "https://www.swpc.noaa.gov/products/alerts-watches-and-warnings",
          sourceUpdatedAt: item.issueTime || null, details: item });
      }
    }
  }
  return { generatedAt: new Date().toISOString(),
    sources: results.map(item => ({ name: item.dataset, ok: item.ok, error: item.error || null })), events };
}
