/* Jâmes Home Security Registry — authenticated inventory and approval queue.
 * This module does not connect to cameras or execute physical device commands.
 */
const SITE_TYPES = new Set(["residence", "building", "office", "other"]);
const DEVICE_TYPES = new Set(["camera", "motion_sensor", "door_sensor", "window_sensor", "smoke_sensor", "water_sensor", "alarm", "lock", "light", "thermostat", "tv", "power_meter", "bridge", "other"]);
const EVENT_SEVERITIES = new Set(["info", "warning", "critical"]);
const COMMAND_TYPES = new Set(["light.on", "light.off", "thermostat.set", "tv.power", "alarm.arm", "alarm.disarm", "lock.lock", "lock.unlock"]);

const response = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});
const safeJson = async request => {
  try { return await request.json(); } catch { return null; }
};
async function ownerAuthorized(request, env) {
  const configured = String(env.JAMES_OWNER_API_KEY || "");
  const supplied = String(request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (configured.length < 32 || !supplied || supplied.length > 512) return false;
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(configured)),
    crypto.subtle.digest("SHA-256", encoder.encode(supplied))
  ]);
  const left = new Uint8Array(a), right = new Uint8Array(b);
  let mismatch = 0;
  for (let i = 0; i < left.length; i++) mismatch |= left[i] ^ right[i];
  return mismatch === 0;
}
const id = () => crypto.randomUUID();
const clip = (value, max) => String(value ?? "").trim().slice(0, max);

export async function handleHomeSecurity(request, env) {
  if (!env.DB) return response({ ok: false, errorCode: "D1_NOT_CONFIGURED" }, 503);
  if (!env.JAMES_OWNER_API_KEY || String(env.JAMES_OWNER_API_KEY).length < 32) {
    return response({ ok: false, errorCode: "OWNER_AUTH_NOT_CONFIGURED", message: "Configure o secret JAMES_OWNER_API_KEY no Worker antes de habilitar o inventário residencial." }, 503);
  }
  if (!(await ownerAuthorized(request, env))) return response({ ok: false, errorCode: "OWNER_AUTH_REQUIRED" }, 401);
  const url = new URL(request.url);
  try {
    if (request.method === "GET") {
      const siteId = clip(url.searchParams.get("siteId"), 80);
      if (siteId) {
        const site = await env.DB.prepare("SELECT * FROM james_sites_v21 WHERE id = ?").bind(siteId).first();
        if (!site) return response({ ok: false, errorCode: "SITE_NOT_FOUND" }, 404);
        const devices = await env.DB.prepare("SELECT * FROM james_devices_v21 WHERE site_id = ? ORDER BY name").bind(siteId).all();
        const incidents = await env.DB.prepare("SELECT * FROM james_security_incidents_v21 WHERE site_id = ? AND status != 'resolved' ORDER BY CASE severity WHEN 'critical' THEN 0 ELSE 1 END, created_at DESC LIMIT 100").bind(siteId).all();
        const events = await env.DB.prepare("SELECT e.* FROM james_device_events_v21 e JOIN james_devices_v21 d ON d.id = e.device_id WHERE d.site_id = ? ORDER BY e.observed_at DESC LIMIT 100").bind(siteId).all();
        return response({ ok: true, site, devices: devices.results || [], incidents: incidents.results || [], events: events.results || [], physicalControl: false });
      }
      const sites = await env.DB.prepare("SELECT * FROM james_sites_v21 ORDER BY created_at DESC LIMIT 100").all();
      return response({ ok: true, sites: sites.results || [], physicalControl: false });
    }
    if (request.method !== "POST") return response({ ok: false, errorCode: "METHOD_NOT_ALLOWED" }, 405);
    const body = await safeJson(request);
    if (!body || typeof body !== "object") return response({ ok: false, errorCode: "INVALID_JSON" }, 400);
    const operation = clip(body.operation, 40);

    if (operation === "createSite") {
      const name = clip(body.name, 100);
      const siteType = SITE_TYPES.has(body.siteType) ? body.siteType : "residence";
      if (!name) return response({ ok: false, errorCode: "SITE_NAME_REQUIRED" }, 400);
      const siteId = id();
      await env.DB.prepare("INSERT INTO james_sites_v21 (id, owner_id, name, site_type, timezone) VALUES (?, 'primary', ?, ?, ?)").bind(siteId, name, siteType, clip(body.timezone, 80) || null).run();
      return response({ ok: true, siteId, status: "created" }, 201);
    }

    if (operation === "createDevice") {
      const siteId = clip(body.siteId, 80);
      const name = clip(body.name, 100);
      const deviceType = clip(body.deviceType, 40);
      if (!siteId || !name || !DEVICE_TYPES.has(deviceType)) return response({ ok: false, errorCode: "INVALID_DEVICE" }, 400);
      const site = await env.DB.prepare("SELECT id FROM james_sites_v21 WHERE id = ?").bind(siteId).first();
      if (!site) return response({ ok: false, errorCode: "SITE_NOT_FOUND" }, 404);
      const deviceId = id();
      const capabilities = Array.isArray(body.capabilities) ? body.capabilities.filter(x => typeof x === "string").slice(0, 20).map(x => x.slice(0, 60)) : [];
      await env.DB.prepare("INSERT INTO james_devices_v21 (id, site_id, name, device_type, vendor, model, protocol, capabilities_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(deviceId, siteId, name, deviceType, clip(body.vendor, 80) || null, clip(body.model, 80) || null, clip(body.protocol, 40) || null, JSON.stringify(capabilities)).run();
      return response({ ok: true, deviceId, trustState: "pending_pairing", status: "registered" }, 201);
    }

    if (operation === "recordEvent") {
      const deviceId = clip(body.deviceId, 80);
      const eventType = clip(body.eventType, 80);
      const severity = EVENT_SEVERITIES.has(body.severity) ? body.severity : "info";
      if (!deviceId || !eventType) return response({ ok: false, errorCode: "INVALID_EVENT" }, 400);
      const device = await env.DB.prepare("SELECT id, site_id, name FROM james_devices_v21 WHERE id = ?").bind(deviceId).first();
      if (!device) return response({ ok: false, errorCode: "DEVICE_NOT_FOUND" }, 404);
      const payloadObject = body.payload && typeof body.payload === "object" ? body.payload : {};
      const payload = JSON.stringify(payloadObject).slice(0, 4000);
      const result = await env.DB.prepare("INSERT INTO james_device_events_v21 (device_id, event_type, severity, payload_json) VALUES (?, ?, ?, ?)").bind(deviceId, eventType, severity, payload).run();
      let incidentId = null;
      if (severity === "warning" || severity === "critical") {
        const summary = clip(body.summary, 240) || (device.name + ": " + eventType);
        const incident = await env.DB.prepare("INSERT INTO james_security_incidents_v21 (site_id, device_id, event_id, severity, incident_type, summary, details_json) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(device.site_id, deviceId, result.meta?.last_row_id ?? null, severity, eventType, summary, payload).run();
        incidentId = incident.meta?.last_row_id ?? null;
      }
      return response({ ok: true, eventId: result.meta?.last_row_id ?? null, incidentId, alertCreated: Boolean(incidentId), recorded: true }, 201);
    }

    if (operation === "requestCommand") {
      const deviceId = clip(body.deviceId, 80);
      const commandType = clip(body.commandType, 40);
      const key = clip(body.idempotencyKey, 100) || id();
      if (!deviceId || !COMMAND_TYPES.has(commandType)) return response({ ok: false, errorCode: "UNSUPPORTED_COMMAND" }, 400);
      const device = await env.DB.prepare("SELECT id FROM james_devices_v21 WHERE id = ?").bind(deviceId).first();
      if (!device) return response({ ok: false, errorCode: "DEVICE_NOT_FOUND" }, 404);
      const params = body.params && typeof body.params === "object" ? JSON.stringify(body.params).slice(0, 2000) : "{}";
      try {
        const result = await env.DB.prepare("INSERT INTO james_device_commands_v21 (device_id, command_type, params_json, status, requested_by, idempotency_key, expires_at) VALUES (?, ?, ?, 'pending_approval', 'owner', ?, datetime('now', '+15 minutes'))").bind(deviceId, commandType, params, key).run();
        return response({ ok: true, commandId: result.meta?.last_row_id ?? null, status: "pending_approval", executed: false }, 202);
      } catch (error) {
        if (String(error?.message || "").includes("UNIQUE")) return response({ ok: false, errorCode: "DUPLICATE_COMMAND" }, 409);
        throw error;
      }
    }

    if (operation === "acknowledgeIncident" || operation === "resolveIncident") {
      const incidentId = Number(body.incidentId);
      if (!Number.isSafeInteger(incidentId) || incidentId < 1) return response({ ok: false, errorCode: "INVALID_INCIDENT_ID" }, 400);
      const next = operation === "acknowledgeIncident" ? "acknowledged" : "resolved";
      const result = await env.DB.prepare("UPDATE james_security_incidents_v21 SET status = ?, acknowledged_at = datetime('now'), acknowledged_by = 'owner' WHERE id = ? AND status != 'resolved'").bind(next, incidentId).run();
      return response({ ok: true, status: next, changed: Number(result.meta?.changes || 0) });
    }

    if (operation === "approveCommand" || operation === "rejectCommand") {
      const commandId = Number(body.commandId);
      if (!Number.isSafeInteger(commandId) || commandId < 1) return response({ ok: false, errorCode: "INVALID_COMMAND_ID" }, 400);
      const next = operation === "approveCommand" ? "approved" : "rejected";
      const result = await env.DB.prepare("UPDATE james_device_commands_v21 SET status = ?, approved_by = 'owner', approved_at = datetime('now') WHERE id = ? AND status = 'pending_approval' AND (expires_at IS NULL OR expires_at > datetime('now'))").bind(next, commandId).run();
      return response({ ok: true, status: next, changed: Number(result.meta?.changes || 0), executed: false });
    }
    return response({ ok: false, errorCode: "UNSUPPORTED_OPERATION" }, 400);
  } catch (error) {
    console.error("JAMES_HOME_SECURITY_API_FAILED", error?.message || "unknown");
    return response({ ok: false, errorCode: "HOME_SECURITY_STORAGE_FAILED" }, 503);
  }
}
