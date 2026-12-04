# Klipper bridge

Calls a custom Klipper macro when PrintGuard raises a **sustained defect
alert** (`alert` event), not on every frame. No automatic pause: your macro
decides.

Each monitor has its own **switch, Moonraker URL, macro and cooldown**.

This is a third-party plugin for
[PrintGuard](https://github.com/oliverbravery/PrintGuard), the self-hosted print
failure detection hub. It uses PrintGuard's documented plugin API and is not
affiliated with the PrintGuard project.

## Install

From GitHub, in PrintGuard: **Settings → Plugins**, enter
`joseto1298/printguard-klipper-bridge` and click **Install**. After that the
plugin updates from the same repo.

You can also download this folder as a `.zip` and use **Import a .zip**.

Requires PrintGuard 3.0.0 or newer.

## Setup

1. Enable the plugin and accept `net` and `net:local`.
2. Reload the dashboard (F5).
3. Click a monitor row → **Configure** → **Klipper bridge**.
4. Set the Moonraker URL for that monitor, and adjust the macro and cooldown.
   Other monitors are unaffected.

Macro names must start with a letter or underscore; a value like `1` is
rejected. A number there makes Klipper answer `Unknown command:"1"`.

The switch is per monitor. When it is off, that monitor never calls the macro;
the rest keep working. Unset means on.

## Moonraker URL

Required. Include the port, for example `http://192.168.1.20:7125`. PrintGuard
does not expose the printer URL to plugins, so it is entered per monitor. A
monitor without a URL never calls its macro, and the test button asks for one
first.

Any `http` or `https` address and port works, including a reverse proxy in
front of Moonraker.

## Test button

**Send test** calls that monitor's macro with `SCORE=1.000 MONITOR=<id>` within
about 5 seconds. It validates the URL, the macro name and the parameters without
waiting for a defect. The test works even if the monitor's switch is off.

If your macro pauses, do not press it while printing.

## Klipper macro

```ini
[gcode_macro PRINTGUARD_DEFECT]
description: "Called by PrintGuard when the model sees a defect"
gcode:
    {% set score = params.SCORE|default(0)|float %}
    {% set monitor = params.MONITOR|default("?") %}
    {% set pct = (score * 100)|round(0)|int %}
    M117 DEFECT {pct}%
```

Called as `PRINTGUARD_DEFECT SCORE=0.823 MONITOR=7b3565df`, at most once per
that monitor's cooldown (default 60 s).

## Permissions

| Permission | Why |
|---|---|
| `state:read` | Read the monitor behind an alert and its printer details. |
| `net` | Send the macro call to the Moonraker URL you configure. |
| `net:local` | Moonraker usually runs on your local network. |
| `notify` | Confirm saved settings and test results. |

## Licence

GPL-2.0-only, the same licence as PrintGuard.
