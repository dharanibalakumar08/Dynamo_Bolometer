# DYNAMO BOLOMETER

**The Turbine Heat Detection Simulation** — a 2D industrial hydroelectric turbine pit simulation built with HTML5 Canvas, CSS3, and modular Vanilla ES6+ JavaScript.

Operate a dynamo flywheel-coil bolometer, sweep a directional spotlight cone across dark turbine chambers, detect hidden heat sources, scan and capture thermal readings, build live diagnostic thermal maps, and manage backspin torque spikes and industrial hazards across all five campaign chambers (plus an interactive Level 0 guided training bay).

---

## Quick Start

Serve the repository over any static HTTP server (ES6 modules require HTTP/HTTPS rather than `file://`):

```bash
# Node (no install required)
npx serve .

# Or Python 3
python -m http.server 8080
```

Then open `http://localhost:8080` (or the served port) in a modern desktop or mobile browser.

---

## Controls

### Desktop Keyboard
| Action | Key(s) |
| :--- | :--- |
| Move Technician Left / Right | `A` / `D` or `←` / `→` |
| Accelerate / Brake Flywheel | `E` / `Q` or `]` / `[` |
| Rotate Bolometer Sensor CCW / CW | `J` / `L` |
| Slide Bolometer Carriage Left / Right | `U` / `O` |
| Scan Detected Thermal Source (Hold) | `Space` |
| Stabilize Backspin Torque (Hold) | `R` |
| Toggle Live Thermal Diagnostic Map | `M` |
| Toggle Gameplay HUD | `H` |
| Pause / Resume | `Esc` or `P` |
| Menu Navigation | `↑` / `↓`, `Enter`, `Esc` |

### Mobile / Touch
On touchscreens or narrow viewports (configurable in **Settings → Touch Controls**), on-screen multi-touch controls provide `TECH ◀/▶`, `RAIL ◀/▶`, `AIM ↺/↻`, `RPM −/+`, `SCAN`, `STAB`, `MAP`, and Pause (`II`).

---

## Core Gameplay Loop

1. **Power the Flywheel (`E` / `Q`)**: Spin up the dynamo flywheel to generate bolometer coil output.
2. **Aim & Reposition (`J` / `L`, `U` / `O`)**: Sweep the directional spotlight cone and radiant aperture across the dark chamber.
3. **Detect Hidden Heat Sources**: Watch the HUD Thermal Signal bar (`NO SIGNAL → WEAK → DETECTABLE → STRONG → LOCKED`) and listen for detection pings.
4. **Scan & Capture (`Space`)**: Keep alignment steady and hold `Space` until scan progress reaches `100%`.
5. **Inspect the Thermal Map (`M`)**: Review captured source coordinates, categories, and temperatures on the Thermal Diagnostic Map. Uncaptured sources remain hidden until scanned.
6. **Manage Backspin Torque & Hazards (`R`)**: High RPM, rapid throttle changes, and electrical arcs generate backspin torque disturbances that wobble the sensor. Hold `R` or lower RPM (`Q`) before overload. Steam vents telegraph before activating and attenuate thermal beams.

---

## Campaign & Training

- **Level 0 — Training Simulation**: Standalone 17-step interactive guided training bay (`Training` on Title Screen or via `How to Play` / `Level Selection`). Isolated from campaign unlocks and records.
- **Level 1 — Guided Starter Stage** (`Easy`, 2 thermal sources)
- **Level 2 — Basic Heat Mapping** (`Easy`, 3 thermal sources)
- **Level 3 — Multi-Node Detection** (`Medium`, 4 thermal sources)
- **Level 4 — Dynamic Turbine Chambers** (`Medium`, 5 thermal sources)
- **Level 5 — Maximum Torque Challenge** (`Hard`, 6 thermal sources)

Total campaign thermal sources: **20**.

---

## Automated Tests

Requires Node.js 20+ (tested on Node 24).

```bash
# Run core simulation, 5-level campaign, Level 0 training, and PWA asset tests
npm test

# Run headless Microsoft Edge browser E2E verification
npm run test:e2e
```
