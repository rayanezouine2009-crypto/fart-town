// Shot plan + per-frame direction. The voice is the clock: every cut, pop and face change is anchored to a
// word start from words.json (faster-whisper, aligned to script.txt). Camera grammar from cartoon-3d-short:
// smootherstep glides between keys, every hold creeps in, flip-kicks on impacts; framing from
// roblox-in-this-town: player camera (wide lens, above head height) by default, close-ups only on punches.
import * as THREE from "three";
import words from "./words.json";
import { smooth, makeSticker, poseSticker, Sticker } from "./kit";
import { World } from "./world";
import { Char, Expr } from "./chars";

export const FPS = 30;
export const TOTAL = 1260;
const byLine: { w: string; s: number }[][] = [];
for (const w of words as { w: string; line: number; s: number }[]) (byLine[w.line] ||= []).push(w);
export const W = (l: number, i: number) => Math.round(byLine[l][i].s * FPS);

type V = [number, number, number];
type Key = { f: number; p: V; l: V; fov: number };
type Shot = { a: number; name: string; keys: Key[]; creep?: number };
const k = (f: number, p: V, l: V, fov: number): Key => ({ f, p, l, fov });

// Hero spot in the square
const H: V = [3, 0, -5];
// Pip, the friend who tests the narrator
const P: V = [6.8, 0, -4.2];
// Mayor, during the bean test
const M: V = [-0.6, 0, -2.6];

// The church steeple — planted early as "the only thing taller"
// The twist: it was never a steeple, it's the accumulated cloud of the narrator's farts
const STEEPLE: V = [3.5, 18, -8];

export const SHOTS: Shot[] = [
  // 0: Hook — "In this town, everybody farts."
  { a: 0, name: "hook-fart", keys: [
    k(0, [0.2, 7.2, 13.5], [-3, 5.0, 2], 50), k(105, [-0.4, 7.6, 12.0], [-3, 6.2, 2], 50)
  ]},
  // 1: "One tiny fart, one little toot." — small example
  { a: W(1, 0) - 2, name: "tiny-fart", keys: [
    k(W(1, 0) - 2, [-5, 3, 8], [2, 4, -8], 50), k(180, [-4, 3.5, 7], [1, 4.5, -7], 50)
  ]},
  // 2: "The baker's fart cleared the whole bakery." — big example
  { a: W(2, 0) - 3, name: "baker-fart", keys: [
    k(W(2, 0) - 3, [-11.2, 5.5, -4.0], [-14, 4.5, -12], 50), k(210, [-11.8, 5.8, -4.5], [-14, 5.0, -12], 50),
    k(235, [2.2, 6.0, -2.8], [0, 6.5, -10], 52), k(260, [1.8, 7.2, -2.0], [0, 9.0, -10], 54),
    k(280, [1.2, 7.8, 0.5], [0, 12, -8], 52), k(300, [0.8, 7.0, 3.5], [0, 16, -6], 50)
  ]},
  // 3: "The mayor's cleared the square." — big example
  { a: W(3, 0) - 2, name: "mayor-fart", keys: [
    k(W(3, 0) - 2, [5.5, 4.5, -9], [8, 3.5, -11], 50), k(220, [5.0, 4.8, -9.5], [7.5, 4.0, -11.5], 50),
    k(240, [-4.0, 5.5, -3.0], [-5, 6.5, -8], 52), k(270, [-3.5, 6.2, -2.5], [-5, 8.0, -8], 54),
    k(295, [-2.5, 6.8, -1.5], [-5, 10, -6], 52), k(320, [-2.0, 6.5, -1.0], [-5, 12, -4], 50)
  ]},
  // 4: "The only thing taller is the church steeple." — plant the steeple
  { a: W(3, 3) - 2, name: "steeple-plant", keys: [
    k(W(3, 3) - 2, [3.5, 12, -8], [3.5, 15, -8], 50), k(200, [3.5, 16, -9], [3.5, 18, -9], 50),
    k(220, [3.5, 17, -7], [3.5, 20, -7], 55), k(250, [3.2, 18, -6], [3.5, 22, -6], 55)
  ]},
  // 5: "People line up at the pharmacy just to buy gas masks." — misdirect
  { a: W(4, 0) - 2, name: "gas-masks", keys: [
    k(W(4, 0) - 2, [-5, 8, 15], [-2, 6, 5], 50), k(220, [-3, 7.5, 14], [-1, 5.5, 4], 50)
  ]},
  // 6: "Everyone farts. Except me." — the narrator's claim
  { a: W(5, 0) - 2, name: "except-me", keys: [
    k(W(5, 0) - 2, [4.5, 5.0, 1.5], [3.5, 4.5, -4], 50), k(180, [4.0, 4.5, 0.5], [3.0, 4.0, -5], 50)
  ], creep: 0.003},
  // 7: "My body has never made a sound. Not once." — the claim
  { a: W(6, 0) - 2, name: "never-sound", keys: [
    k(W(6, 0) - 2, [4.8, 5.8, 2.5], [3.8, 5.2, -3.5], 46), k(170, [4.5, 5.0, 1.8], [3.5, 4.5, -4], 46)
  ], creep: 0.0035},
  // 8: Pip tests — "Do you smell that?"
  { a: W(7, 0) - 2, name: "pip-test", keys: [
    k(W(7, 0) - 2, [5.5, 7.0, 2.0], [5.0, 5.5, -3.0], 50), k(150, [5.2, 7.2, 1.5], [4.8, 5.8, -2.5], 50)
  ]},
  // 9: "It was awful." / "I smell nothing" — the misdirect
  { a: W(8, 0) - 2, name: "misdirect-1", keys: [
    k(W(8, 0) - 2, [5.8, 6.5, 1.2], [5.5, 6.0, -1.5], 50), k(130, [5.5, 6.2, 0.8], [5.2, 5.8, -2.0], 50)
  ]},
  // 10: "Nothing." — the nothing beat
  { a: W(9, 0) - 2, name: "nothing", keys: [
    k(W(9, 0) - 2, [5.0, 6.5, 2.0], [5.0, 5.5, -2.5], 52), k(110, [4.8, 5.8, 1.5], [4.5, 5.2, -3.0], 52)
  ], creep: 0.004},
  // 11: "Did you eat the beans?" / "Of course" — another misdirect
  { a: W(10, 0) - 2, name: "beans-test", keys: [
    k(W(10, 0) - 2, [-4.0, 5.0, -2.5], [-3, 4.5, -4], 50), k(140, [-3.5, 5.2, -2.0], [-3.2, 4.8, -3.5], 50)
  ]},
  // 12: "Still nothing. The whole square went quiet." — more misdirect
  { a: W(11, 0) - 2, name: "quiet-square", keys: [
    k(W(11, 0) - 2, [3.5, 8.0, 12.0], [3.5, 7.0, 5.0], 48), k(190, [3.5, 7.5, 11.5], [3.5, 6.8, 5.5], 48)
  ]},
  // 13: "Then Pip looked up. Way up. At the steeple." — pip notices
  { a: W(13, 0) - 2, name: "pip-look-up", keys: [
    k(W(13, 0) - 2, [4.5, 5.0, 1.5], [6.8, 5.5, -4.2], 50), k(120, [4.8, 5.2, 1.2], [6.8, 5.8, -4.5], 50)
  ]},
  // 14: "The one that has always stood right above my head." — establish
  { a: W(14, 0) - 2, name: "always-above", keys: [
    k(W(14, 0) - 2, [3.5, 10, -5], [3.5, 14, -5], 48), k(150, [3.5, 12, -5.5], [3.5, 15, -5.5], 48)
  ]},
  // 15: "It was never a steeple." — THE TWIST
  { a: W(15, 0) - 2, name: "twist-reveal", keys: [
    k(W(15, 0) - 2, [3.5, 5, -3], [3.5, 8, -3], 55), k(100, [3.5, 3, -4], [3.5, 5, -4.5], 55),
    k(130, [5.0, 5.0, -2.0], [3.0, 5.5, -2.5], 60), k(160, [4.5, 4.0, -2.5], [3.5, 4.5, -3.0], 60),
    k(180, [6.0, 4.0, -1.5], [3.5, 5.0, -1.5], 55)
  ]},
  // 16: "So, how many times have I farted on you today?" — final question
  { a: W(16, 0) - 2, name: "final-question", keys: [
    k(W(16, 0) - 2, [3.2, 5.5, -1.0], [3.5, 5.0, -1.5], 50), k(120, [3.0, 5.2, -0.8], [3.2, 5.0, -1.2], 50)
  ]},
  // 17: Refrain / outro beat
  { a: W(17, 0) - 2, name: "refrain", keys: [
    k(W(17, 0) - 2, [3.4, 6.0, 1.5], [3.5, 5.5, -1.0], 50), k(100, [3.6, 5.8, 2.0], [3.8, 5.2, -1.5], 50)
  ]},
];

const KICKS = [W(3, 6), W(14, 8), W(16, 0)];
export const FLASH_AT = W(15, 0) - 2;
export const shotAt = (f: number) => { let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1].a <= f) i++; return i; };

const lerp3 = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const camAt = (f: number) => {
  const s = SHOTS[shotAt(f)], K = s.keys;
  let p = K[0].p, l = K[0].l, fov = K[0].fov;
  for (let i = 0; i + 1 < K.length; i++) {
    if (f >= K[i].f) {
      const t = smooth((f - K[i].f) / Math.max(1, K[i + 1].f - K[i].f));
      p = lerp3(K[i].p, K[i + 1].p, t); l = lerp3(K[i].l, K[i + 1].l, t); fov = K[i].fov + (K[i + 1].fov - K[i].fov) * t;
    }
  }
  // every hold creeps in (no static hold): push toward the look point
  const c = (s.creep ?? 0.0012) * (f - s.a);
  p = lerp3(p, l, Math.min(0.35, c));
  // flip-kick on impacts, decaying over 7 frames
  let kick = 0;
  for (const kf of KICKS) { const d = f - kf; if (d >= 0 && d < 7) kick += (d % 2 ? -1 : 1) * (1 - d / 7) * 0.22; }
  return { p, l: [l[0] + kick, l[1] + kick * 0.6, l[2]] as V, fov, roll: kick * 0.04 };
};

// ---------------- direction ----------------
type Sched = [number, number][];
const hatAt = (s: Sched, f: number) => {
  let n = s[0][1], since = 99;
  for (const [at, c] of s) if (f >= at) { since = c > n ? f - at : 99; n = c; }
  return { n, since };
};
const faceTo = (c: Char, x: number, z: number) => { c.root.rotation.y = Math.atan2(x - c.root.position.x, z - c.root.position.z); };
const place = (c: Char, v: V, look?: [number, number]) => { c.root.position.set(v[0], v[1], v[2]); if (look) faceTo(c, look[0], look[1]); };
const talking = (f: number, wins: [number, number][]) => wins.some(([a, b]) => f >= a && f < b) && ((f >> 2) & 1) === 0;
const blinkAt = (f: number, seed: number) => ((f + Math.floor(seed * 37)) % 67) < 3;
const rest = (c: Char) => { c.armL.rotation.set(0, 0, 0); c.armR.rotation.set(0, 0, 0); c.head.rotation.set(0, 0, 0); c.hips.rotation.set(0, 0, 0); c.legL.rotation.set(0, 0, 0); c.legR.rotation.set(0, 0, 0); };
const breathe = (c: Char, f: number, seed: number, frozen: boolean) => { if (!frozen) c.hips.position.y = Math.sin(f * 0.09 + seed) * 0.03; };

const TOWN: [number, number][] = [[-7, 0], [-9, -9.5], [-9, 6.5], [-8, 3.5], [12, 8], [-12, 9], [-14, 4], [20, 8], [-16, -2], [-18, -8], [-4, -10.5], [-6, -12], [-14, 14], [14, 15], [-22, 2], [-20, 12]];
const RING: [number, number][] = (() => {
  const out: [number, number][] = [];
  const angs = [200, 215, 232, 250, 268, 286, 304, 322, 338, 352, 165, 12, 185, 228, 300, 330];
  angs.forEach((a, i) => { const r = i < 12 ? 9 + (i % 3) * 1.4 : 13.5; const t = (a * Math.PI) / 180; out.push([4.6 + Math.cos(t) * r, -4.6 + Math.sin(t) * r]); });
  return out;
})();
const QUIET = [W(11, 0) - 2, W(13, 0) - 2];

export class Director {
  stickers: Sticker[] = [];
  constructor(public w: World) {
    const c = w.cast, R = w.root;
    const add = (s: Sticker) => { this.stickers.push(s); R.add(s.sprite); };
    // Stickers planted with the narrative:
    add(makeSticker("+1", "#ffd21f", 1.0, W(0, 4), 26, () => c.fred.hatTop(4)));   // +1 on "farts."
    add(makeSticker("toot", "#ffd21f", 1.0, W(1, 1), 22, () => c.baker.hatTop(5)));  // toot word
    add(makeSticker("6", "#ffffff", 1.5, W(2, 4), 30, () => c.baker.hatTop(6).add(new THREE.Vector3(1.6, -1.5, 0))));  // baker's 6-block hat
    add(makeSticker("19", "#ffffff", 2.0, W(3, 7), 40, new THREE.Vector3(-2.3, 11.5, -13.5)));  // mayor's 19-block hat
    add(makeSticker("-8", "#ff5a4a", 1.4, W(4, 8) + 4, 26, new THREE.Vector3(13.2, 10.5, -12.2)));  // gas mask warning
    add(makeSticker("0 FARTS", "#7cf08a", 0.9, W(5, 2), 34, new THREE.Vector3(3.9, 7.0, -5)));  // "Except me"
    add(makeSticker("???", "#ffd21f", 1.1, W(7, 6), 26, new THREE.Vector3(6.8, 8.3, -4.2)));  // "Do you smell that?"
    add(makeSticker("...", "#ffffff", 1.0, W(9, 0), 22, new THREE.Vector3(3, 7.3, -5)));  // "Nothing."
    add(makeSticker("BEANS", "#ffd21f", 1.2, W(11, 8), 30, new THREE.Vector3(3, 7.3, -5)));  // "Did you eat the beans?"
    add(makeSticker("!!!", "#ff5a4a", 0.8, W(15, 2), 20, new THREE.Vector3(7.4, 7.0, -4.2)));  // The twist reveal
    add(makeSticker("+1", "#ffd21f", 0.75, W(17, 8), 26, new THREE.Vector3(3.9, 8.6, -5)));  // Final question
  }

  update(f: number, cam: THREE.PerspectiveCamera) {
    const w = this.w, c = w.cast, si = shotAt(f), shot = SHOTS[si].name;
    const frozen = f >= QUIET[0] && f < QUIET[1];
    Object.values(c).forEach(rest); w.extras.forEach(rest); w.queue.forEach(rest);

    // ---- camera
    const ca = camAt(f);
    cam.position.set(...ca.p); cam.fov = ca.fov; cam.up.set(0, 1, 0); cam.lookAt(...ca.l);
    cam.rotateZ(ca.roll); cam.updateProjectionMatrix();

    // ---- hero + steeple (the accumulated fart cloud)
    // The "steeple" now represents the growing cloud of the narrator's farts
    // Early on, only a wisp is visible; it grows toward the twist
    const early = f < SHOTS[4].a;
    place(c.hero, early ? [3, 0, -5] : H);
    c.hero.root.rotation.y = 0;
    c.hero.setHat(1);
    // The steeple grows as the narrator farts more; visible from the twist onward
    w.steeple.visible = f >= SHOTS[4].a;  // steeple-plant shot: steeple starts becoming visible
    w.steeple.rotation.set(0, 0, 0);
    if (f >= FLASH_AT) { const t = f - FLASH_AT; w.steeple.rotation.z = 0.018 * Math.sin(t * 0.16); w.steeple.rotation.x = 0.012 * Math.sin(t * 0.11 + 1); }
    // The "steeple" is actually the cloud; it grows starting at the twist line
    const topSince = f - W(15, 0);
    w.steepleTopBlock.visible = topSince >= 0;
    if (topSince >= 0 && topSince < 6) { const s = [0.2, 0.7, 1.15, 1.18, 1.06, 1][topSince]; w.steepleTopBlock.scale.set(s, s, s); } else w.steepleTopBlock.scale.set(1, 1, 1);
    let he: Expr = "smug", htalk: [number, number][] = [];
    // Hero expressions by shot
    if (shot === "except-me") he = "smug";
    if (shot === "never-sound") { he = "proud"; c.hero.armR.rotation.z = Math.PI * 0.86; c.hero.armL.rotation.z = -0.15; }
    if (si >= 6) faceTo(c.hero, P[0], P[2]);
    if (shot === "pip-test") he = "suspicious";
    if (shot === "misdirect-1") he = f > W(8, 0) ? "worried" : "neutral";
    if (shot === "beans-test") { he = "nervous"; c.hero.head.rotation.x = -0.15; }
    if (shot === "nothing") { he = "nervous"; c.hero.head.rotation.x = -0.15; }
    if (shot === "quiet-square") { he = "nervous"; }
    if (shot === "twist-reveal") { he = "shocked"; c.hero.head.rotation.x = 0.12; c.hero.armR.rotation.z = 0.5; c.hero.armR.rotation.x = -0.4; }
    if (shot === "final-question") { he = "wink"; }
    if (shot === "refrain") he = f >= W(17, 6) ? "wink" : "smug";
    if (shot === "pip-look-up" || shot === "always-above") { faceTo(c.hero, P[0], P[2]); he = "nervous"; }
    if (shot === "gas-masks") { he = "suspicious"; }
    if (shot === "baker-fart" || shot === "mayor-fart") he = "grin";
    breathe(c.hero, f, 1, frozen);
    c.hero.setFace(he, talking(f, htalk), he !== "wink" && !frozen && blinkAt(f, 0.3));

    // ---- Fred (the salesman, always telling a lie/fart)
    place(c.fred, [-3, 0, 2]);
    c.fred.root.rotation.y = -0.45; // three-quarter toward the lens, talking to his neighbour
    const fh = hatAt([[0, 3], [W(0, 4), 4], [W(1, 0), 5]], f);
    c.fred.setHat(fh.n, fh.since, 0.05, f);
    c.fred.setFace(f > W(1, 0) ? "nervous" : "grin", talking(f, [[8, 40], [50, 70]]), blinkAt(f, 0.7));
    c.fred.armR.rotation.x = f < 75 ? -0.9 + Math.sin(f * 0.35) * 0.25 : 0; // the salesman gesture of a lie
    breathe(c.fred, f, 2, frozen);
    if (si >= 6) { const r = RING[11]; place(c.fred, [r[0], 0, r[1]], [H[0], H[2]]); c.fred.setFace(frozen || si >= 15 ? "shocked" : "suspicious", false, false); if (si >= 15) c.fred.head.rotation.x = -0.4; }

    // ---- baker
    place(c.baker, [-15, 0, -13], [-12.5, -4]);
    const bh = hatAt([[0, 5], [W(1, 4), 6]], f);
    c.baker.setHat(bh.n, bh.since, 0.06, f);
    c.baker.armR.rotation.x = -1.6; c.baker.armR.rotation.z = 0.3; // holding up the burnt loaf
    w.loaf.visible = true;
    c.baker.setFace(f < W(1, 4) ? "grin" : "proud", talking(f, [[W(1, 0) - 2, W(1, 3)]]), blinkAt(f, 0.2));
    breathe(c.baker, f, 3, frozen);
    if (si >= 6) {
      place(c.baker, [-1.6, 0, -9.2], [H[0], H[2]]); c.baker.armR.rotation.set(0, 0, 0); w.loaf.visible = false;
      c.baker.setFace(si >= 15 ? "shocked" : frozen ? "shocked" : "suspicious", false, blinkAt(f, 0.2) && !frozen);
      if (si >= 15) c.baker.head.rotation.x = -0.4;
    }

    // ---- mayor
    if (si < 6) place(c.mayor, [0, 0, -13.5], [1.6, -3]);
    else place(c.mayor, M, [H[0], H[2]]);
    c.mayor.setHat(19, 99, si >= 6 ? 0.12 : 0.1, f);
    let me: Expr = "smug";
    if (shot === "ots-mayor") { c.mayor.hips.rotation.x = 0.12; c.mayor.armR.rotation.x = -0.8; }
    if (frozen) me = "suspicious";
    if (si >= 15) { me = "shocked"; c.mayor.head.rotation.x = -0.45; }
    c.mayor.setFace(me, talking(f, [[W(11, 4), W(11, 8) + 8]]), blinkAt(f, 0.5) && !frozen);
    breathe(c.mayor, f, 4, frozen);

    // ---- Pip
    if (si >= 6) {
      place(c.pip, P, [H[0], H[2]]);
      c.pip.setHat(4, 99, 0.04, f);
      let pe: Expr = "suspicious", pt: [number, number][] = [];
      if (shot === "pip-test") { c.pip.armL.rotation.set(0, 0, -0.55); c.pip.armR.rotation.set(0, 0, 0.55); }
      if (shot === "misdirect-1") { pe = f >= W(8, 4) ? "proud" : "suspicious"; pt = [[W(8, 4), W(8, 7) + 10]]; if (f >= W(8, 4)) c.pip.armR.rotation.z = Math.PI * 0.9; if (f >= W(8, 1)) c.pip.hips.rotation.x = 0.1; }
      if (shot === "beans-test") { pe = "suspicious"; c.pip.head.rotation.x = -0.25; }
      if (shot === "nothing") { pe = "suspicious"; c.pip.head.rotation.x = -0.25; }
      if (shot === "quiet-square") { pe = "suspicious"; }
      if (shot === "pip-look-up" && f >= W(13, 2) - 1) { pe = "awe"; c.pip.head.rotation.x = -0.45; }
      if (shot === "always-above") pe = "neutral";
      if (shot === "twist-reveal") { pe = "shocked"; c.pip.head.rotation.x = -0.45; c.pip.armL.rotation.z = -2.4; c.pip.armR.rotation.z = 2.4; }
      if (si >= 15) { pe = "shocked"; c.pip.head.rotation.x = -0.45; c.pip.armL.rotation.z = -2.4; c.pip.armR.rotation.z = 2.4; }
      c.pip.setFace(pe, talking(f, pt), !frozen && pe !== "shocked" && blinkAt(f, 0.9));
      breathe(c.pip, f, 5, frozen);
    } else place(c.pip, [60, 0, 60]);

    // ---- barber + queue
    place(c.barber, [17.4, 3.0, -13.8], [15.5, -12.6]);
    c.barber.setHat(2, 99, 0, f);
    const sawT = f - W(4, 8);
    c.barber.armR.rotation.z = Math.PI * 0.7; c.barber.armR.rotation.x = -0.4 + (sawT < 0 && f > SHOTS[2].a ? Math.sin(f * 0.9) * 0.25 : 0);
    c.barber.setFace("bored", false, blinkAt(f, 0.4));
    const cust = w.queue[0];
    place(cust, [15.4, 0, -12.6], [10, -12]);
    cust.setHat(sawT < 1 ? 14 : 6, 99, 0.08, f);
    cust.setFace(sawT < 1 ? "worried" : "smile", false, blinkAt(f, 0.6));
    [[11.6, -11.4, 9], [9.2, -11.0, 12], [6.8, -10.6, 10]].forEach(([x, z, n], i) => {
      const q = w.queue[i + 1]; place(q, [x, 0, z], [x + 4, z - 0.6]); q.setHat(n, 99, 0.09, f + i * 20); q.setFace("bored", false, blinkAt(f, 0.1 + i * 0.2)); breathe(q, f, 6 + i, frozen);
    });
    w.falling.forEach((b, i) => {
      const t = sawT - 1 - i * 1.5;
      if (t < 0 || t > 40) { b.visible = false; return; }
      b.visible = true;
      const y0 = 4 + 2.05 * 0 + 1.42 + 0.275 + (6 + i * 2) * 0.55;
      const y = Math.max(0.28, y0 - 0.5 * 0.045 * t * t);
      b.position.set(15.4 - 0.12 * t - i * 0.3, y, -12.6 + 0.08 * t + i * 0.2);
      b.rotation.set(y > 0.3 ? t * 0.09 : 0.3, 0, y > 0.3 ? t * 0.13 * (i % 2 ? 1 : -1) : 0.2 * i);
    });

    // ---- the town's people
    w.extras.forEach((e, i) => {
      const s = e.root.userData.seed as number;
      if (si < 6) {
        const [x, z] = TOWN[i];
        const a = f * 0.012 + s;
        place(e, [x + Math.cos(a) * 1.2, 0, z + Math.sin(a) * 1.2]);
        e.root.rotation.y = -a + Math.PI; // walking around a small loop
        const sw = Math.sin(f * 0.25 + s) * 0.45;
        e.legL.rotation.x = sw; e.legR.rotation.x = -sw; e.armL.rotation.x = -sw * 0.7; e.armR.rotation.x = sw * 0.7;
        e.hips.position.y = Math.abs(Math.cos(f * 0.25 + s)) * 0.08;
        e.setFace(i % 4 === 0 ? "bored" : i % 4 === 1 ? "smile" : i % 4 === 2 ? "neutral" : "smug", false, blinkAt(f, s));
      } else {
        const [x, z] = RING[i === 11 ? 15 : i];
        place(e, [x, 0, z], [H[0] + 1.5, H[2]]);
        let ee: Expr = i % 3 === 0 ? "suspicious" : i % 3 === 1 ? "neutral" : "bored";
        if (frozen) ee = "suspicious";
        if (si >= 15) { ee = i % 2 ? "shocked" : "awe"; e.head.rotation.x = -0.4; }
        if (si >= 17 && i % 4 === 0) { e.armL.rotation.z = -2.5; e.armR.rotation.z = 2.5; }
        e.setFace(ee, false, !frozen && si < 15 && blinkAt(f, s));
        breathe(e, f, s, frozen);
      }
      e.setHat(e.root.userData.hat, 99, 0.07, f + s * 10);
    });

    w.root.updateMatrixWorld(true);
    this.stickers.forEach((s) => poseSticker(s, f));
  }
}