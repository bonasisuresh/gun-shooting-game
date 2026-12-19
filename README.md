# NEON RANGE // 60

A 2D arcade-style shooting gallery built with **HTML5 Canvas, CSS, and vanilla JavaScript** featuring a crisp white background and gleaming gold targets. Zero external dependencies required.

## Features
- **60-Second Escalating Arcade Round** across 3 depth lanes with moving rails, hinged pop-up targets, spotlight cones, and final-15-second overdrive pulse.
- **3 Weapons** with independent magazines, reload animations, dynamic reticles, and procedural Web Audio sound effects:
  1. **PULSE-9 (Pistol)** — 12 rounds · Balanced semi-auto · Fast reload (`0.85s`)
  2. **VECTOR-X (SMG)** — 30 rounds · Rapid hold-to-fire · Dynamic spread bloom (`1.25s` reload)
  3. **RAIL-77 (Sniper)** — 5 rounds · Zero spread · Piercing rail beam · One-shots armored targets (`1.5s` reload)
- **Targets & Civilians**:
  - **Hostile** (red/coral): 100–150 pts depending on lane depth, bullseye core bonus
  - **Armored** (gold hex): 2 HP, 250 pts (cracks after first hit)
  - **Zip Disc** (fast cyan diamond): 350 pts, `+2` combo streak, `+2` ammo
  - **Civilian Cutouts** (mint hands-up `CIV` silhouette): avoid — `−150` pts and resets combo
- **Combo Multipliers**: Consecutive hostile hits build from `x1` up to `x5` (`15+` hits). Missing or hitting a civilian resets the streak.
- **Persistent High Score** saved locally via `localStorage`.

## Controls
| Action | Control |
| --- | --- |
| Fire | `Left Click` (hold for SMG) |
| Reload | `R` or `Right Click` (auto-reloads when empty) |
| Switch Weapon | `1`, `2`, `3`, `Q`, or `Mouse Wheel` |
| Pause / Resume | `P` or `Esc` |
| Toggle Audio | `M` |

## Game Modes & Supabase High Mode
- **Normal Mode**: Open to everyone — no login required.
- **High Mode**: Restricted to authorized users via **ID & Password** using Supabase (`1.5x` points, up to `x8` combo multiplier, faster targets, and `−250` civilian penalty).

### Connect Your Supabase Database
1. Open **Supabase → SQL Editor** and run `supabase-setup.sql` to create the `high_mode_access` table and login RPC functions.
2. In **Supabase → Table Editor → `high_mode_access`**, insert `(player_id, password)` rows for each person who should have High Mode access.
3. Open `supabase-config.js` and verify your **Project URL** and **anon / publishable key**.

## Run Locally
Start the local dev server with Node/npm:

```powershell
npm run dev
```

Then visit http://127.0.0.1:8080 (or open `index.html` directly in any browser).

You can also run syntax checks with:

```powershell
npm run check
```
