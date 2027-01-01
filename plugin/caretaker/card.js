// <define:SHIPPED>
var define_SHIPPED_default = ["chief", "chip", "hoot", "quibble", "scout", "scratch"];

// plugin/caretaker/src/card.tsx
import { useMemo as useMemo2 } from "react";
import { useChoice, useFilesVersion, useSession } from "@caretaker/ui";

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

// plugin/caretaker/src/companion.ts
import { useEffect, useMemo, useState } from "react";
import { useToolCall } from "@caretaker/ui";

// plugin/caretaker/src/packs.ts
import { caretaker } from "@caretaker/ui";

// plugin/caretaker/src/meta.ts
var isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function parseMeta(text) {
  try {
    const meta = JSON.parse(text ?? "");
    return isRecord(meta) ? meta : null;
  } catch {
    return null;
  }
}
function posesOf(meta) {
  const poses = isRecord(meta.poses) ? Object.entries(meta.poses) : [];
  return Object.fromEntries(poses.filter((p) => isSlug(p[0]) && typeof p[1] === "string"));
}

// plugin/caretaker/src/packs.ts
var HOME = "~/.claude/companions";
function reader(id, isOwn) {
  if (isOwn) return async (file) => (await caretaker.files.read(`${HOME}/${id}/${file}`))?.content ?? null;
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
  const inside = await caretaker.files.list(HOME);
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
var BEHIND = "backdrop";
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

// plugin/caretaker/src/card.tsx
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
var CSS = `
.card{box-sizing:border-box;min-height:100%;padding:12px;display:grid;grid-template:"pic line" auto "text text" auto/112px minmax(0,1fr);align-content:center;align-items:center;gap:8px 12px;line-height:1.4}
.card img{grid-area:pic;display:block;width:100%;aspect-ratio:1}
.card .text{grid-area:text}
.text{overflow-wrap:anywhere}
.text strong{color:var(--caretaker-text);display:block;font-size:16px}
.role,.note{color:var(--caretaker-muted)}
.card .line{grid-area:line;margin:0;padding:8px 12px;justify-self:start;overflow-wrap:anywhere;background:var(--caretaker-surface);border:1px solid var(--caretaker-border);border-radius:12px}
.card:not(.speaks) .line{visibility:hidden}
.note{margin:0;padding:6px 0}
@media (min-width:380px){
.card{grid-template:"pic text"/minmax(0,2fr) minmax(0,3fr);column-gap:20px}
.card.speaks{grid-template:"pic text" 1fr "pic line" 1fr/minmax(0,2fr) minmax(0,3fr)}
.card img{max-width:200px;justify-self:center}
.card.speaks .text{align-self:end}
.card .line{align-self:start}
.card:not(.speaks) .line{display:none}
}
`;
function Card() {
  const { state } = useSession();
  const choice = useChoice(MENU);
  const isBehind = useChoice(SEAT) === BEHIND;
  const files = useFilesVersion();
  const listed = useListed(files);
  const chosen = listed?.find((c) => c.id === choice);
  const { pack, isBroken } = usePack(chosen, files);
  const flash = useFlash(pack);
  const { pose, line } = currentPose({ state, flash }, pack?.svgs ?? {}, Date.now());
  const svg = pack?.svgs[pose];
  const src = useMemo2(() => svg && picture(svg), [svg]);
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx("style", { children: CSS }),
    pack && isBehind ? /* @__PURE__ */ jsxs("div", { className: "text note", children: [
      /* @__PURE__ */ jsx("strong", { children: pack.name }),
      /* @__PURE__ */ jsx("span", { className: "role", children: pack.role })
    ] }) : pack ? /* @__PURE__ */ jsxs("div", { className: line ? "card speaks" : "card", children: [
      /* @__PURE__ */ jsx("img", { src, alt: `${pack.name}: ${pose}` }),
      /* @__PURE__ */ jsxs("div", { className: "text", children: [
        /* @__PURE__ */ jsx("strong", { children: pack.name }),
        /* @__PURE__ */ jsx("span", { className: "role", children: pack.role })
      ] }),
      /* @__PURE__ */ jsx("p", { className: "line", role: "status", children: line })
    ] }) : isBroken ? /* @__PURE__ */ jsxs("p", { className: "note", children: [
      "The companion “",
      choice,
      "” could not be read."
    ] }) : listed && choice && !chosen ? /* @__PURE__ */ jsx("p", { className: "note", children: "No companion yet: choose one from the menu." }) : null
  ] });
}
export {
  Card as default
};
