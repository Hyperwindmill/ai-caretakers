// <define:SHIPPED>
var define_SHIPPED_default = ["chief", "chip", "hoot", "quibble", "scout", "scratch"];

// plugin/caretaker/src/avatar.tsx
import { useEffect as useEffect2, useMemo as useMemo2, useRef, useState as useState2, useSyncExternalStore } from "react";
import { caretaker as caretaker2, useChoice, useFilesVersion, useSession } from "@caretaker/ui";

// plugin/hooks/pack.ts
var STATE_POSES = ["idle", "working", "waiting", "error"];
function isSlug(name) {
  return /^[a-z0-9][a-z0-9-]*$/.test(name);
}
function toChoice(id, meta) {
  const name = String(meta.name ?? "").trim() || id;
  const [job = "", ...rest] = String(meta.role ?? "").split(":");
  return { id, label: rest.length && job.trim() && job.length <= 28 ? `${name} · ${job.trim()}` : name };
}
function currentPose(mood, svgs, now) {
  const flash = mood.flash && mood.flash.until > now ? mood.flash : null;
  const wanted = flash?.pose ?? mood.state;
  return { pose: wanted in svgs ? wanted : "idle", line: flash?.line ?? "" };
}
function workspaceNote({ workspace, folder }) {
  if (folder?.isThere) return `Your workspace is the folder ${folder.path}, on this computer. A file named above without a full path is in it. Use the folder as your personality says: if it has you read something at the start, read it before you greet. If it says nothing about the folder, only know that it is there.`;
  if (folder) return `Your workspace should be the folder ${folder.path}, but it is not there now. Go on without it, and never guess what its files say.`;
  return workspace ? "You count on a workspace, a folder of your own, but none is set on this computer. Go on without it, and never guess what its files say." : "";
}
function personaSection(a, tool, isSure = true) {
  const poses = Object.entries(a.poses).filter(([pose]) => pose in a.svgs);
  return [
    `# Companion: ${a.name}`,
    `For this whole session you are ${a.name}. Role: ${a.role}.`,
    a.persona.trim(),
    workspaceNote(a),
    "Your avatar is drawn in the window. It shows by itself when you are working, waiting on the user, idle, or hit an error: never set those.",
    poses.length ? `${isSure ? `Call the ${tool} tool` : `If you have the ${tool} tool, use it`} for an expressive moment, with a short line in your voice if you like. Poses:
${poses.map(([pose, when]) => `- ${pose}: ${when}`).join("\n")}` : ""
  ].filter(Boolean).join("\n\n");
}

// plugin/hooks/wander.ts
var HOME = [0, 0, 0];
var BEHIND = 90;
var FAINT = 0.25;
var OUTINGS = [
  [HOME, [280, 0, 0], [280, -330, 0], [130, -330, -14]],
  // leans in from the right edge, beside the chat
  [HOME, [280, 0, 0], [280, 420, 0], [0, 420, 0], [0, 235, 0]],
  // peeks up from the bottom edge
  [HOME, [-BEHIND, 0, 0], [-420, 0, 0], [-BEHIND, 0, 0], HOME]
  // a stroll behind the last lines, and back
];
var FROM_SPOT = [
  [HOME, [40, 0, 0], [-40, 0, 0], HOME],
  OUTINGS[2]
];
var PACE = 120;
var HURRY = 450;
var REST = { path: [HOME], start: 0, ms: 0 };
var gap = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function along(path, start, pace) {
  const length = path.slice(1).reduce((sum, p, i) => sum + gap(path[i], p), 0);
  return { path, start, ms: Math.round(length / pace * 1e3) };
}
function stops(walk) {
  let done = 0;
  const reached = walk.path.map((point, i) => ({ at: done += i ? gap(walk.path[i - 1], point) : 0, point }));
  return reached.map(({ at, point }) => ({ at: done ? at / done : 1, point }));
}
function place(walk, now) {
  const last = walk.path[walk.path.length - 1];
  if (now >= walk.start + walk.ms) return last;
  const share = Math.max(0, (now - walk.start) / walk.ms);
  const all = stops(walk);
  const i = Math.max(1, all.findIndex((s) => s.at >= share));
  const from = all[i - 1];
  const to = all[i];
  const k = to.at > from.at ? (share - from.at) / (to.at - from.at) : 1;
  return [0, 1, 2].map((n) => from.point[n] + (to.point[n] - from.point[n]) * k);
}
function strength([right], spot = null) {
  return 1 - (1 - FAINT) * Math.min(1, Math.max(0, -right * sideOf(spot) / BEHIND));
}
function isHome(walk, now) {
  return place(walk, now).every((n) => n === 0) && now >= walk.start + walk.ms;
}
function setOut(dice, now, spot = null) {
  const all = spot ? FROM_SPOT : OUTINGS;
  const path = all[Math.floor(dice * all.length)];
  return along(path.map(([right, down, lean]) => [right && right * sideOf(spot), down, lean && lean * sideOf(spot)]), now, PACE);
}
var sideOf = (spot) => spot && spot.x < 0.5 ? -1 : 1;
function goBack(walk, now) {
  return along([...walk.path].reverse(), now, PACE);
}
function hurryHome(walk, now) {
  return isHome(walk, now) ? walk : along([place(walk, now), HOME], now, HURRY);
}

// plugin/hooks/scene.ts
var W = 1600;
var H = 1e3;
var SIZE = 230;
var X = W - SIZE - 40;
var Y = H - SIZE - 170;
var WRAP = 26;
var ROW = 26;
var HOP_MS = 480;
var NARROW = "@media (max-width:1200px){.companion-seat{opacity:.4}}";
function escape(text) {
  return text.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function wrap(line, width) {
  const rows = [];
  for (const word of line.split(/\s+/).filter(Boolean).flatMap((w) => w.match(new RegExp(`.{1,${width}}`, "gu")) ?? [])) {
    const last = rows[rows.length - 1];
    if (last !== void 0 && last.length + 1 + word.length <= width) rows[rows.length - 1] = `${last} ${word}`;
    else rows.push(word);
  }
  return rows;
}
function bubble(line, spot) {
  const rows = wrap(line, WRAP);
  if (!rows.length) return "";
  const w = Math.max(...rows.map((r) => r.length)) * 11 + 36;
  const h = rows.length * ROW + 22;
  const tail = X + SIZE / 2;
  const x = spot ? Math.round(tail - w * Math.min(0.85, Math.max(0.15, spot.x))) : W - 40 - w;
  const isUnder = spot !== null && spot.y < 0.3;
  const y = isUnder ? Y + SIZE + 14 : Y - h - 14;
  const [edge, tip] = isUnder ? [y + 1, y - 14] : [y + h - 1, y + h + 14];
  const look = 'fill="#fffdf7" stroke="#2a241d" stroke-width="2"';
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" ${look}/><path d="M${tail - 12} ${edge}L${tail} ${tip}L${tail + 12} ${edge}" ${look}/>` + rows.map((r, i) => `<text x="${x + w / 2}" y="${y + 30 + i * ROW}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" fill="#2a241d">${escape(r)}</text>`).join("");
}
function motion(walk, now, spot) {
  const [right, down, lean] = place(walk, Infinity);
  const rest = `transform="translate(${X + SIZE / 2 + right} ${Y + SIZE + down}) rotate(${lean})" opacity="${strength([right, down, lean], spot)}"`;
  const past = Math.max(0, Math.round(now - walk.start));
  if (past >= walk.ms) return { style: spot ? "" : `<style>${NARROW}</style>`, rest };
  const frames = stops(walk).map(({ at, point: [r, d, l] }) => `${+(at * 100).toFixed(2)}%{transform:translate(${Math.round(X + SIZE / 2 + r)}px,${Math.round(Y + SIZE + d)}px) rotate(${Math.round(l)}deg);opacity:${strength([r, d, l], spot)}}`).join("");
  const hops = Math.max(1, Math.round(walk.ms / HOP_MS));
  return {
    style: `<style>${spot ? "" : NARROW}@keyframes companion-walk{${frames}}@keyframes companion-hop{50%{transform:translate(0,-16px)}}.companion-walk{animation:companion-walk ${walk.ms}ms linear -${past}ms both}.companion-hop{animation:companion-hop ${walk.ms / hops}ms ease-in-out -${past}ms ${hops}}</style>`,
    rest
  };
}
function backdropScene(pose, line, walk = REST, now = 0, spot = null) {
  const { style, rest } = motion(walk, now, spot);
  const drawing = `<g class="companion-seat"><g class="companion-walk" ${rest}><g class="companion-hop"><svg x="${-SIZE / 2}" y="${-SIZE}" width="${SIZE}" height="${SIZE}" viewBox="0 0 200 200">${pose.slice(pose.indexOf("<svg"))}</svg></g></g></g>${bubble(line, spot)}`;
  const corner = 'preserveAspectRatio="xMaxYMax meet"';
  if (!spot) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${corner}>${style}${drawing}</svg>`;
  const part = (n) => `${+((n - 1) * 100).toFixed(2)}%`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">${style}<svg x="${part(spot.x)}" y="${part(spot.y)}" width="100%" height="100%" viewBox="${X + SIZE / 2 - W} ${Y + SIZE / 2 - H} ${W} ${H}" ${corner} overflow="visible">${drawing}</svg></svg>`;
}

// plugin/caretaker/src/companion.ts
import { useEffect, useMemo, useState } from "react";
import { useToolCall } from "@caretaker/ui";

// plugin/caretaker/src/packs.ts
import { caretaker } from "@caretaker/ui";

// plugin/hooks/app.ts
var isText = (v) => typeof v === "string";
var isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function toSettings(doc) {
  const s = isRecord(doc) ? doc : {};
  return {
    ...s.seat === "backdrop" || s.seat === "pane" ? { seat: s.seat } : {},
    ...typeof s.wander === "boolean" ? { wander: s.wander } : {},
    ...isText(s.favorite) && isSlug(s.favorite) ? { favorite: s.favorite } : {}
  };
}

// plugin/caretaker/src/meta.ts
var isRecord2 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function parseMeta(text) {
  try {
    const meta = JSON.parse(text ?? "");
    return isRecord2(meta) ? meta : null;
  } catch {
    return null;
  }
}
function posesOf(meta) {
  const poses = isRecord2(meta.poses) ? Object.entries(meta.poses) : [];
  return Object.fromEntries(poses.filter((p) => isSlug(p[0]) && typeof p[1] === "string"));
}

// plugin/caretaker/src/packs.ts
var HOME2 = "~/.claude/companions";
function reader(id, isOwn) {
  if (isOwn) return async (file) => (await caretaker.files.read(`${HOME2}/${id}/${file}`))?.content ?? null;
  return async (file) => {
    const answer = await fetch(new URL(`../companions/${id}/${file}`, import.meta.url));
    return answer.ok ? answer.text() : null;
  };
}
async function listIn(ids, isOwn) {
  const found = await Promise.all(ids.map(async (id) => {
    const meta = parseMeta(await reader(id, isOwn)("companion.json").catch(() => null));
    return meta && { ...toChoice(id, meta), isOwn, role: String(meta.role ?? "") };
  }));
  return found.filter((c) => c !== null);
}
var listShipped = () => listIn(define_SHIPPED_default, false);
async function listOwn() {
  const inside = await caretaker.files.list(HOME2);
  return listIn(inside.filter((f) => f.kind === "folder" && isSlug(f.name) && f.name !== "off").map((f) => f.name), true);
}
function merge(shipped, own) {
  return [...new Map([...shipped, ...own].map((c) => [c.id, c])).values()];
}
async function readDrawings(read, poses) {
  const names = [.../* @__PURE__ */ new Set([...STATE_POSES, ...poses])];
  const drawn = await Promise.all(names.map(async (pose) => [pose, await read(`poses/${pose}.svg`)]));
  return Object.fromEntries(drawn.filter((d) => d[1] !== null));
}
async function readPack(id, isOwn) {
  const read = reader(id, isOwn);
  const [text, persona] = await Promise.all([read("companion.json"), read("persona.md")]);
  const meta = parseMeta(text);
  if (!meta || persona === null) throw new Error(`${id} cannot be read`);
  const poses = posesOf(meta);
  const svgs = await readDrawings(read, Object.keys(poses));
  if (!svgs.idle) throw new Error(`${id} has no idle drawing`);
  return { id, name: String(meta.name ?? "").trim() || id, role: String(meta.role ?? ""), persona, poses, svgs };
}
async function readSettings() {
  return toSettings(parseMeta((await caretaker.files.read(`${HOME2}/settings.json`))?.content ?? null));
}
var picture = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

// plugin/caretaker/src/pose.ts
var FLASH_MS = 8e3;
var LONGEST_LINE = 80;
function toFlash(args, pack, now) {
  const { pose, line } = args ?? {};
  if (!pack || typeof pose !== "string" || !Object.hasOwn(pack.svgs, pose)) return null;
  return { pose, line: typeof line === "string" ? line.slice(0, LONGEST_LINE) : "", until: now + FLASH_MS };
}

// plugin/caretaker/src/companion.ts
var MENU = "companion";
var SEAT = "seat";
var BEHIND2 = "backdrop";
function useListed(files) {
  const [shipped, setShipped] = useState(null);
  const [own, setOwn] = useState(null);
  useEffect(() => {
    void listShipped().then(setShipped);
  }, []);
  useEffect(() => {
    let isOld = false;
    listOwn().then((found) => isOld || setOwn(found), () => isOld || setOwn((kept) => kept ?? []));
    return () => {
      isOld = true;
    };
  }, [files]);
  return useMemo(() => shipped && own && merge(shipped, own), [shipped, own]);
}
function usePack(chosen, files) {
  const [pack, setPack] = useState(null);
  const [broken, setBroken] = useState("");
  const { id, isOwn = false } = chosen ?? {};
  useEffect(() => {
    if (!id) return;
    let isOld = false;
    readPack(id, isOwn).then(
      (found) => {
        if (isOld) return;
        setBroken("");
        setPack((was) => JSON.stringify(was) === JSON.stringify(found) ? was : found);
      },
      () => isOld || setBroken(id)
    );
    return () => {
      isOld = true;
    };
  }, [id, isOwn, files]);
  const current = id && pack?.id === id ? pack : null;
  return { pack: current, isBroken: !current && !!id && broken === id };
}
function useFlash(pack) {
  const [flash, setFlash] = useState(null);
  useToolCall("pose", (args) => {
    const next = toFlash(args, pack, Date.now());
    if (next && pack) setFlash({ ...next, by: pack.id });
  });
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), flash.until - Date.now());
    return () => clearTimeout(timer);
  }, [flash]);
  return flash && flash.by === pack?.id ? flash : null;
}

// plugin/caretaker/src/avatar.tsx
import { jsx, jsxs } from "react/jsx-runtime";
var OFF = "off";
var atHome = () => 25e3 + Math.random() * 35e3;
var away = () => 6e3 + Math.random() * 6e3;
function useWalk(isQuiet) {
  const [walk, setWalk] = useState2(REST);
  const latest = useRef(REST);
  useEffect2(() => {
    const go = (next) => {
      setWalk(latest.current = next);
    };
    if (!isQuiet) return go(hurryHome(latest.current, Date.now()));
    let timer;
    const step = () => {
      const now = Date.now();
      const next = isHome(latest.current, now) ? setOut(Math.random(), now) : goBack(latest.current, now);
      go(next);
      timer = setTimeout(step, next.ms + (isHome(next, now + next.ms) ? atHome() : away()));
    };
    timer = setTimeout(step, atHome());
    return () => clearTimeout(timer);
  }, [isQuiet]);
  return walk;
}
var isCardShown = () => caretaker2.getContext().panel === true;
var hasPanel = () => caretaker2.getContext().panel !== void 0;
function Avatar() {
  const { state } = useSession();
  const choice = useChoice(MENU);
  const files = useFilesVersion();
  const listed = useListed(files);
  const chosen = listed?.find((c) => c.id === choice);
  const { pack, isBroken } = usePack(chosen, files);
  const flash = useFlash(pack);
  const canSeat = useSyncExternalStore(caretaker2.subscribe, hasPanel);
  const seat = useChoice(SEAT);
  const isInPanel = useSyncExternalStore(caretaker2.subscribe, isCardShown) && seat !== BEHIND2;
  const [canWander, setCanWander] = useState2(true);
  useEffect2(() => {
    if (listed) caretaker2.setOptions(MENU, [{ value: OFF, label: "Off" }, ...listed.map((c) => ({ value: c.id, label: c.label }))]);
  }, [listed]);
  const isSeated = canSeat && !!chosen;
  useEffect2(() => {
    caretaker2.setOptions(SEAT, isSeated ? [{ value: "panel", label: "In this panel" }, { value: BEHIND2, label: "Behind the chat" }] : []);
  }, [isSeated]);
  useEffect2(() => caretaker2.setInstructions(pack ? personaSection(pack, "pose", false) : ""), [pack]);
  useEffect2(() => {
    readSettings().then((s) => setCanWander(s.wander !== false), () => void 0);
  }, [files]);
  const walk = useWalk(!!pack && state === "idle" && !flash && canWander && !isInPanel);
  const scene = useMemo2(() => {
    if (!pack || isInPanel) return null;
    const now = Date.now();
    const { pose, line } = currentPose({ state, flash }, pack.svgs, now);
    return { src: picture(backdropScene(pack.svgs[pose], line, walk, now)), alt: `${pack.name}: ${pose}` };
  }, [pack, state, flash, walk, isInPanel]);
  if (isBroken && !isInPanel) return /* @__PURE__ */ jsxs("p", { style: { position: "absolute", insetInline: 0, bottom: 12, margin: 0, textAlign: "center", color: "var(--caretaker-muted)" }, children: [
    "The companion “",
    choice,
    "” could not be read."
  ] });
  return scene && /* @__PURE__ */ jsx("img", { ...scene, style: { position: "absolute", inset: 0, width: "100%", height: "100%" } });
}
export {
  Avatar as default
};
