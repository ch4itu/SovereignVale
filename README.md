# Sovereign Vale — Medieval 2.5D RTS (Standalone + Online Multiplayer)

**Play Live on GitHub Pages:** [https://ch4itu.github.io/SovereignVale/](https://ch4itu.github.io/SovereignVale/)

**Play Offline (No HTTP Server Required):** Download [`index.html`](index.html) and double-click it directly in any modern browser — all 94 painted sprites, seamless background music, Tailwind CSS, game engine, and WebRTC multiplayer are self-contained in one file!

---

## Features
- **Single-File Standalone HTML (`index.html`):** Works directly via `file://` with zero local server and hosts directly on GitHub Pages.
- **Online Peer-to-Peer Multiplayer (2–6 Factions):**
  - Powered by WebRTC (`PeerJS`) — no game server needed.
  - **Host Online Room** to generate a 6-character **Room Code** and one-click **Copy Invite Link** (`?room=CODE`).
  - Mix human players and AI bots in **1v1, 2v2, 3v3, 4P FFA, or 6P FFA**, with each human player getting their own faction, Fog of War, diplomacy colors, resources, camera, and in-game chat.
- **7 Playable Houses & 5 Regional Architectural Styles:** Western European, Mediterranean & Sunstone, East Asian, South Asian, and Mesoamerican painted buildings and unique units.
- **4 Eras, 6 Maps (80×80 up to 400×400 Custom), Land & Naval Warfare:** Standard Skirmish (Conquest / 5 Golden Crownstones / Grand Monument), Total War, Crown Guard, and Time Limit modes.
- **Desktop & Mobile Ready:** Full keyboard hotkeys, multi-building placement, drag-line walls, Diplomacy Colors (`Alt+G`), control groups (`Ctrl+1–9`), plus responsive Portrait & Landscape touch controls and Fullscreen mode.

## How to Play Multiplayer
1. Open [https://ch4itu.github.io/SovereignVale/](https://ch4itu.github.io/SovereignVale/) (or double-click `index.html`).
2. **Host:** Enter your name in the **Online Multiplayer (P2P)** bar at the top of the Lobby and click **Host Online Room**.
3. Click **Copy Invite Link** (or share the 6-character **Room Code**) with your friends.
4. **Friends:** Open the invite link (or enter the Room Code and click **Join**), pick your **House**, **Banner Color**, and **Team**.
5. **Host** configures map/mode/AI slots and clicks **Launch Online**.

## Development & Rebuilding `index.html`
```bash
npm install
npm run assets   # Compresses used sprites + BGM into generated_assets.ts (requires raw assets + Python Pillow)
npm run build    # Compiles Tailwind CSS + esbuild bundle into standalone index.html
```
