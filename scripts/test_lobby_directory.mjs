import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import * as esbuild from 'esbuild';

const ROOT = process.cwd();
const TMP = path.join(ROOT, '.build_tmp');
fs.mkdirSync(TMP, {recursive: true});
const BUNDLE_PATH = path.join(TMP, 'lobbyDirectory.bundle.mjs');

await esbuild.build({
  entryPoints: [path.join(ROOT, 'lobbyDirectory.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: BUNDLE_PATH,
  logLevel: 'silent',
});

const mod = await import(`${pathToFileURL(BUNDLE_PATH).href}?t=${Date.now()}`);
const {LobbyBrowser, LobbyDirectoryHost, parseRoomListing} = mod;

const PREFIX = 'sovereignvale/test/rooms';
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
let rand = '';
for (let i = 0; i < 5; i++) {
  rand += CHARS[Math.floor(Math.random() * CHARS.length)];
}
const CODE = `T${rand}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let passed = 0;
let failed = 0;
function check(label, cond, extra = '') {
  if (cond) {
    passed++;
    console.log(`PASS: ${label}${extra ? ` (${extra})` : ''}`);
  } else {
    failed++;
    console.error(`FAIL: ${label}${extra ? ` (${extra})` : ''}`);
  }
}

async function waitUntil(pred, timeoutMs = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (pred()) return true;
    await sleep(150);
  }
  return false;
}

function makeSampleListing(overrides = {}) {
  const now = Date.now();
  return {
    v: 1,
    code: CODE,
    title: 'Automated Test Realm',
    host: 'HostBot',
    status: 'lobby',
    mode: 'standard_skirmish',
    map: 'twin_fords',
    w: 160,
    h: 160,
    slots: [
      {h: 'veridia', c: 'teal', t: 1, n: 'HostBot', ai: false, r: true},
      {h: 'aurelia', c: 'amber', t: 2, ai: true, d: 'moderate'},
    ],
    humans: 1,
    maxPlayers: 6,
    openSeats: 5,
    era: 0,
    pop: 200,
    spd: 1.0,
    vic: 'standard',
    res: 'standard',
    treaty: 0,
    reveal: 'normal',
    createdAt: now,
    ts: now,
    ...overrides,
  };
}

let latestRooms = [];
let latestBrokersOnline = 0;

const browser = new LobbyBrowser((rooms, brokersOnline) => {
  latestRooms = rooms;
  latestBrokersOnline = brokersOnline;
}, PREFIX);

browser.start();

let host1 = null;
let host2 = null;

try {
  // Wait for brokers to come online
  const brokersReady = await waitUntil(() => latestBrokersOnline >= 1, 12000);
  await sleep(600);
  check('Brokers connected (>=1, ideally 3)', brokersReady && latestBrokersOnline >= 1, `brokersOnline=${latestBrokersOnline}/3`);

  // (a) Publish listing & observe in browser
  host1 = new LobbyDirectoryHost(CODE, PREFIX);
  await sleep(1500);
  const initialListing = makeSampleListing();
  host1.publish(initialListing);

  const seenInitial = await waitUntil(() => {
    const r = latestRooms.find((x) => x.code === CODE);
    return (
      r &&
      r.title === 'Automated Test Realm' &&
      r.map === 'twin_fords' &&
      r.slots.length === 2
    );
  }, 12000);
  check('(a) Browser discovers host listing with correct title/map/slots', seenInitial);

  // (b) Update listing (humans -> 2) & observe propagation
  const updatedListing = makeSampleListing({
    humans: 2,
    openSeats: 4,
    slots: [
      {h: 'veridia', c: 'teal', t: 1, n: 'HostBot', ai: false, r: true},
      {h: 'aurelia', c: 'amber', t: 2, n: 'GuestBot', ai: false, r: false},
    ],
    ts: Date.now() + 10,
  });
  host1.publish(updatedListing);
  const seenUpdated = await waitUntil(() => {
    const r = latestRooms.find((x) => x.code === CODE);
    return r && r.humans === 2 && r.slots[1]?.n === 'GuestBot';
  }, 12000);
  check('(b) Updated room state (humans=2) propagates to browser', seenUpdated);

  // (c) Unclean disconnect fires MQTT Last Will & clears room
  // Note: EMQX/HiveMQ/Mosquitto fire the Last Will after keepAlive (~30s) or TCP close;
  // WebSocket frame/TCP FIN closes cleanly at TCP level so brokers fire LWT promptly!
  host1.dropUnclean();
  const clearedByWill = await waitUntil(
    () => !latestRooms.some((x) => x.code === CODE),
    12000,
  );
  check('(c) Unclean drop fires Last Will and removes listing', clearedByWill);

  // (d) New host publishes & explicit close() clears room immediately
  host2 = new LobbyDirectoryHost(CODE, PREFIX);
  await sleep(1500);
  host2.publish(makeSampleListing({title: 'Graceful Close Test', ts: Date.now() + 50}));
  const seenSecond = await waitUntil(
    () => latestRooms.some((x) => x.code === CODE && x.title === 'Graceful Close Test'),
    12000,
  );
  check('(d-pre) Re-published listing visible before close()', seenSecond);
  host2.close();
  const clearedByClose = await waitUntil(
    () => !latestRooms.some((x) => x.code === CODE),
    12000,
  );
  check('(d) Explicit close() removes listing cleanly', clearedByClose);

  // (e) Validation unit checks on parseRoomListing
  const badHouse = parseRoomListing(
    makeSampleListing({
      slots: [{h: 'bad_house', c: 'teal', t: 1, n: 'X', ai: false}],
    }),
  );
  const oversizeTitle = parseRoomListing(
    makeSampleListing({
      title: 'X'.repeat(120),
    }),
  );
  const wrongVersion = parseRoomListing(makeSampleListing({v: 99}));
  const badMap = parseRoomListing(makeSampleListing({map: 'mars'}));
  const staleTs = parseRoomListing(makeSampleListing({ts: Date.now() - 20 * 60 * 1000}));
  const validOk = parseRoomListing(makeSampleListing());
  check(
    '(e) parseRoomListing accepts valid payload and rejects bad house/version/map/stale & clamps oversize title',
    badHouse === null &&
      wrongVersion === null &&
      badMap === null &&
      staleTs === null &&
      validOk !== null &&
      oversizeTitle !== null &&
      oversizeTitle.title.length <= 32,
  );
} finally {
  host1?.close();
  host2?.close();
  browser.stop();
}

console.log(`Summary: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
