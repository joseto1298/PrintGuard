// Klipper bridge — PrintGuard plugin (worker half).
//
// Listens to PrintGuard's sustained defect alert (the `alert` event) and calls
// the monitor's Klipper macro. Each monitor has its own macro and cooldown.
//
// The Moonraker address is configured per monitor in the dashboard and is
// required: a monitor without one never calls its macro.

const DEFAULTS = {
  defect_macro: "PRINTGUARD_DEFECT",
  cooldown_s: 60,
};

function setting(store, kind, monitorId, fallback) {
  const value = store[kind + ":" + monitorId];
  return value === undefined || value === null || value === "" ? fallback : value;
}

function baseUrl(store, monitorId) {
  const raw = String(setting(store, "url", monitorId, "")).trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^/\s@?#]+$/i.test(raw)) return "";
  return raw;
}

function macroName(store, monitorId) {
  const raw = String(setting(store, "macro", monitorId, DEFAULTS.defect_macro)).trim();
  return /^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(raw) ? raw.toUpperCase() : DEFAULTS.defect_macro;
}

function cooldownMs(store, monitorId) {
  const seconds = Number(setting(store, "cooldown", monitorId, DEFAULTS.cooldown_s));
  if (!Number.isFinite(seconds) || seconds < 5) return DEFAULTS.cooldown_s * 1000;
  return seconds * 1000;
}

function monitorIdOf(value) {
  // Comes from the engine, but a gcode script is the last place to trust it.
  return String(value || "").replace(/[^A-Za-z0-9_-]/g, "");
}

plugin.on("alert", (event, ctx) => {
  // Fires once a defect has held for the monitor's consecutive-frame count:
  // PrintGuard's "On sustained defect" alert.
  const monitorId = monitorIdOf(event.monitor_id);
  if (!monitorId) return;

  // Per-monitor switch. Unset means enabled, so existing monitors keep working.
  if (ctx.store["on:" + monitorId] === false) return;

  const url = baseUrl(ctx.store, monitorId);
  if (!url) {
    ctx.log(`Klipper bridge: no Moonraker URL for monitor ${monitorId}`);
    return;
  }

  const now = Date.now();
  const last = Number(ctx.store["last:" + monitorId] || 0);
  if (now - last < cooldownMs(ctx.store, monitorId)) return;

  ctx.store["last:" + monitorId] = now;

  const score = Number(event.score || 0).toFixed(3);
  const script = `${macroName(ctx.store, monitorId)} SCORE=${score} MONITOR=${monitorId}`;

  ctx.http({
    method: "POST",
    url: url + "/printer/gcode/script",
    headers: { "Content-Type": "application/json" },
    json: { script },
    tag: "klipper:" + monitorId,
  });
});

plugin.on("tick", (event, ctx) => {
  for (const monitor of ctx.state.monitors || []) {
    const monitorId = monitorIdOf(monitor.id);
    if (!monitorId || !ctx.store["test:" + monitorId]) continue;

    // Consume the request before sending so a failed call is not retried forever.
    ctx.store["test:" + monitorId] = 0;

    const url = baseUrl(ctx.store, monitorId);
    if (!url) {
      ctx.notify("Set the Moonraker URL for this monitor first");
      continue;
    }

    const script = `${macroName(ctx.store, monitorId)} SCORE=1.000 MONITOR=${monitorId}`;
    ctx.http({
      method: "POST",
      url: url + "/printer/gcode/script",
      headers: { "Content-Type": "application/json" },
      json: { script },
      tag: "klipper-test:" + monitorId,
    });
  }
});

plugin.on("http", (event, ctx) => {
  const tag = String(event.tag || "");

  if (tag.startsWith("klipper-test:")) {
    ctx.notify(event.status === 200 ? "Test sent to Klipper" : `Test failed: HTTP ${event.status}`);
    return;
  }

  if (tag.startsWith("klipper:") && event.status !== 200) {
    ctx.log(`Klipper bridge: Moonraker returned ${event.status} for ${tag}`);
  }
});
