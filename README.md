# Sovereign Vale — Medieval 2.5D RTS (Standalone + Online Multiplayer)

**Play Live on GitHub Pages:** [https://ch4itu.github.io/SovereignVale/](https://ch4itu.github.io/SovereignVale/)

**Play Offline (No HTTP Server Required):** Download [`index.html`](index.html) and double-click it directly in any modern browser — all 94 painted sprites, seamless background music, Tailwind CSS, game engine, and WebRTC multiplayer are self-contained in one file!

---

## Features
- **Single-File Standalone HTML (`index.html`):** Works directly via `file://` with zero local server and hosts directly on GitHub Pages.
- **Online Peer-to-Peer Multiplayer & Live Lobby Browser (2–6 Factions):**
  - Powered by WebRTC (`PeerJS`) — no game server needed.
  - Browse open public realms in the **Multiplayer Lobby**, preview diamond maps, see current players, Houses, teams, and rules, and join with one click — or **Raise Banner** to open a **Public** or **Private** room.
  - Traditional 6-character **Room Codes** and one-click **Copy Invite Link** (`?room=CODE`) remain fully supported.
  - Mix human players and AI bots in **1v1, 2v2, 3v3, 4P FFA, or 6P FFA**, with each human player getting their own faction, Fog of War, diplomacy colors, resources, camera, ready-check, and in-game chat.
- **7 Playable Houses & 5 Regional Architectural Styles:** Western European, Mediterranean & Sunstone, East Asian, South Asian, and Mesoamerican painted buildings and unique units.
- **4 Eras, 6 Maps (80×80 up to 400×400 Custom), Land & Naval Warfare:** Standard Skirmish (Conquest / 5 Golden Crownstones / Grand Monument), Total War, Crown Guard, and Time Limit modes, plus ambient sky wildlife and procedural world audio.
- **Desktop & Mobile Ready:** Full keyboard hotkeys, multi-building placement, drag-line walls, Diplomacy Colors (`Alt+G`), control groups (`Ctrl+1–9`), plus responsive Portrait & Landscape touch controls and Fullscreen mode.

## Multiplayer
1. Open [https://ch4itu.github.io/SovereignVale/](https://ch4itu.github.io/SovereignVale/) (or double-click `index.html`) and click **MULTIPLAYER** from the Main Hall to open the **Multiplayer Lobby**.
2. **Browse & Join:** View all open realms with live **Map Thumbnails**, game mode, format (`1v1`, `2v2`, `FFA`), player/AI roster, chosen Houses, and open seats, or join a Private room directly by **Room Code** or **Invite Link**.
3. **Host a Realm:** Choose **Public** (listed in the Lobby Browser) or **Private** (invite code only), set a Room Title, and click **Raise Banner (Create Room)**. You can also share your **Room Code** or **Invite Link** at any time.
4. **Ready-Check & Launch:** Guests choose their **House**, **Banner Color**, and **Team**, then click **I'm Ready**. Once every connected human is ready, the Host clicks **Launch Online**.
5. **Auto-Reconnect & Mid-Game Rejoin:** If a guest briefly drops connection mid-match, the client automatically attempts to reconnect (`10` tries). If you reload the same browser tab mid-battle, open **MULTIPLAYER** and click **Rejoin your battle** to return to your faction.
6. **How Discovery & Limits Work:** Public room listings are announced through lightweight public MQTT-over-WebSocket *"heralds"* (no gameplay state or chat ever passes through them — all match data flows peer-to-peer over WebRTC). Host migration is not supported, so the Host must keep their browser tab open for the duration of the match.

## Development & Rebuilding `index.html`
```bash
npm install
npm run assets   # Compresses used sprites + BGM into generated_assets.ts (requires raw assets + Python Pillow)
npm run build    # Compiles Tailwind CSS + esbuild bundle into standalone index.html
```
