// Klipper bridge — PrintGuard plugin (settings half).
//
// Renders inside every monitor's Configure tab. Each monitor has its own
// switch, Moonraker URL, macro name and cooldown; changing one monitor never
// touches another.

const EXAMPLE_URL = "http://192.168.1.20:7125";
const DEFAULTS = {
  defect_macro: "PRINTGUARD_DEFECT",
  cooldown_s: "60"
};

function monitorName(state, id) {
  const monitor = (state.monitors || []).find((item) => item.id === id);
  return monitor ? monitor.name : id;
}

plugin.render((ctx) => {
  const id = ctx.target || "";
  const enabled = ctx.store["on:" + id] !== false;
  const url = ctx.store["url:" + id] || "";
  const macro = ctx.store["macro:" + id] || DEFAULTS.defect_macro;
  const cooldown = ctx.store["cooldown:" + id] || DEFAULTS.cooldown_s;

  return {
    type: "col",
    children: [
      { type: "text", value: "Klipper bridge — " + monitorName(ctx.state, id) },

      {
        type: "toggle",
        on: enabled,
        label: "Enabled for this monitor",
        action: "set_on:" + id
      },
      {
        type: "text",
        value: enabled
          ? "Macro calls are enabled for this monitor."
          : "Macro calls are disabled for this monitor.",
        muted: true
      },

      {
        type: "input",
        label: "Moonraker URL for this monitor",
        value: url,
        action: "set_url:" + id,
        kind: "text",
        placeholder: EXAMPLE_URL
      },
      {
        type: "text",
        value: url
          ? "Include the port (usually :7125)."
          : "Required before any macro is called. Example: " + EXAMPLE_URL,
        muted: true
      },

      {
        type: "input",
        label: "Klipper macro for this monitor",
        value: macro,
        action: "set_macro:" + id,
        kind: "text",
        placeholder: DEFAULTS.defect_macro
      },
      {
        type: "text",
        value: "Called with SCORE=<0..1> MONITOR=<id>.",
        muted: true
      },

      {
        type: "input",
        label: "Cooldown for this monitor (seconds)",
        value: cooldown,
        action: "set_cooldown:" + id,
        kind: "number",
        placeholder: DEFAULTS.cooldown_s
      },
      {
        type: "text",
        value: "Minimum time between two calls on this monitor.",
        muted: true
      },

      {
        type: "button",
        label: "Send test",
        action: "test:" + id
      },
      {
        type: "text",
        value: "Calls the macro with SCORE=1.000. If your macro pauses, do not press while printing.",
        muted: true
      }
    ]
  };
});

plugin.action((name, arg, ctx) => {
  const parts = String(name || "").split(":");
  const action = parts[0];
  const id = parts.slice(1).join(":");
  if (!id) return;

  const value = String(arg == null ? "" : arg).trim();

  if (action === "set_on") {
    const enabled = arg === true || arg === "true" || arg === 1 || arg === "1";
    ctx.store["on:" + id] = enabled;
    ctx.notify(
      enabled
        ? "Klipper bridge enabled for this monitor"
        : "Klipper bridge disabled for this monitor"
    );
    return;
  }

  if (action === "set_url") {
    const url = value.replace(/\/+$/, "");
    if (!validUrl(url)) {
      ctx.notify("Use a URL like " + EXAMPLE_URL);
      return;
    }
    ctx.store["url:" + id] = url;
    ctx.notify("Moonraker URL saved for this monitor");
    return;
  }

  if (action === "set_macro") {
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(value)) {
      ctx.notify("Macro names start with a letter or underscore");
      return;
    }
    ctx.store["macro:" + id] = value.toUpperCase();
    ctx.notify("Defect macro saved for this monitor");
    return;
  }

  if (action === "set_cooldown") {
    const seconds = Math.round(Number(value));
    if (!Number.isFinite(seconds) || seconds < 5 || seconds > 3600) {
      ctx.notify("Cooldown must be between 5 and 3600 seconds");
      return;
    }
    ctx.store["cooldown:" + id] = String(seconds);
    ctx.notify("Cooldown saved for this monitor");
    return;
  }

  if (action === "test") {
    if (!validUrl(ctx.store["url:" + id] || "")) {
      ctx.notify("Set the Moonraker URL for this monitor first");
      return;
    }
    // The UI half has no network. The worker picks this up on its next tick.
    ctx.store["test:" + id] = Date.now();
    ctx.notify("Test queued for this monitor");
  }
});

function validUrl(raw) {
  const url = String(raw || "").trim();
  // No credentials, path, query or fragment: just scheme, host and optional port.
  if (!/^https?:\/\/[^/\s@?#]+$/i.test(url)) return false;
  try {
    const parsed = new URL(url);
    return (parsed.protocol === "http:" || parsed.protocol === "https:") && Boolean(parsed.hostname);
  } catch (err) {
    return false;
  }
}
