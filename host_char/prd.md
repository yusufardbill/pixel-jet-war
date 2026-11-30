web application/stitch/projects/8765235081380418417/screens/7d50b24c5de2429793ee4f1ed4b4e452
# Product Requirements Document (PRD): Retro Arcade Streamer & Commentator Avatars

## 1. Project Overview & Vision
A retro 16-bit arcade / SNES-inspired interactive avatar asset package and streaming companion system. Designed for indie game live-streams, retro gaming broadcasts, esports commentary HUDs, and interactive game dialogue boxes.

The project features a dual-host dynamic:
- **Host 1: "Aero" / Aviator Game Commentator** — Retro aviation aesthetic, energetic tournament play-by-play caster.
- **Host 2: "PixelByte" / Neon Streamer Host** — Modern cyber-retro gamer aesthetic with glowing cat-ear headset and purple accents, community host / speedrunner.

---

## 2. Target Audience & Use Cases
- **Twitch / YouTube Gaming Streamers**: OBS overlays, reactive PNGtuber / sprite-based commentary avatars that animate when speaking.
- **Indie Game Developers**: Visual novel dialogue boxes, retro RPG shopkeepers, arcade fighting game announcer portraits.
- **Esports & Retro Tournaments**: Automated caster overlays synced with microphone audio inputs.

---

## 3. Visual & Technical Specifications

### Asset Architecture
- **Grid Size**: Native 64×64 pixel grid canvas, integer-scaled cleanly (typically 4x–8x upscaled for 1080p/4K broadcast layouts).
- **Color Palette**: Strict retro 16-color restricted palette per character, adhering to authentic late 80s/early 90s arcade hardware constraints (CPS1 / Neo-Geo / SNES).
- **Art Directives**:
  - Crisp, dark 1-pixel outlines.
  - Flat cel-style pixel shading without algorithmic dithering or gradients.
  - Zero anti-aliasing to preserve sharp pixel fidelity on modern high-DPI displays.
  - Solid background: Navy blue (`#1a1a2e`) for chroma-keying / direct integration.

---

## 4. Completed Assets & Inventory

| Asset ID | Character / Asset Type | Description & State | Dimensions |
| :--- | :--- | :--- | :--- |
| `{{DATA:IMAGE:IMAGE_4}}` | Aviator Commentator Portrait | Front-facing bust portrait, leather helmet, goggles, boom mic, closed smile | 1024×1024 (scaled) |
| `{{DATA:IMAGE:IMAGE_3}}` | Aviator Commentator Sprite Sheet | 3-frame horizontal mouth animation sequence (Closed → Half-open → Open) | 1376×768 |
| `{{DATA:IMAGE:IMAGE_2}}` | Neon Streamer Portrait | Front-facing bust portrait, cat-ear headset, purple streak hair, hoodie | 1024×1024 (scaled) |
| `{{DATA:IMAGE:IMAGE_1}}` | Neon Streamer Sprite Sheet | 3-frame horizontal mouth animation sequence (Closed → Half-open → Open) | 1376×768 |

---

## 5. Animation & Integration Flow

### Talking State Machine (Reactive PNGtuber / Dialogue HUD)
1. **Resting State (Closed)**:
   - Audio input < -35 dB (silence/ambient noise).
   - Display Frame 1 (Neutral closed mouth).
   - *Optional idle animation*: Occasional 2-frame blink cycle every 3.5–5 seconds.
2. **Talking / Syllable State (Half-open)**:
   - Audio input between -35 dB and -18 dB.
   - Display Frame 2 (Mid-vowel / transitional phoneme).
3. **Peak Announcing / Shouting State (Wide Open)**:
   - Audio input > -18 dB (active vocalization / hype moments).
   - Display Frame 3 (Vibrant open mouth with visible teeth/tongue).
   - Rapid alternation between Frame 2 and Frame 3 at 8–12 FPS while audio threshold remains active.

---

## 6. Roadmap & Next Steps

### Phase 2: Expression & Emotion Packs
- **Blink Sequences**: 2-frame blinking overlay sprites for each host.
- **Emotion Variations**:
  - *Hype / Victory*: Starry eyes, raised hands or fist pump.
  - *Defeat / Shock*: Wide shock eyes, sweat drop pixel detail.
  - *Thinking / Smug*: Glancing sideways, slight smirk.

### Phase 3: Interactive Web / Stream HUD Prototype
- Interactive web component / OBS browser source:
  - Microphone audio detection via Web Audio API (`AudioContext` + `AnalyserNode`).
  - Real-time sprite switching tied to mic sensitivity threshold sliders.
  - Custom UI theme matching retro arcade arcade cabinet bezel.
