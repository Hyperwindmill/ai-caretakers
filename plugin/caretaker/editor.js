// <define:SHIPPED>
var define_SHIPPED_default = ["chief", "chip", "hoot", "quibble", "scout", "scratch"];

// plugin/caretaker/src/editor.tsx
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { caretaker as caretaker2, useFilesVersion } from "@caretaker/ui";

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

// plugin/caretaker/src/edit.ts
var PERSONA = "persona";
var POSE = "pose:";
var poseField = (pose) => POSE + pose;
function toDisk(meta, persona) {
  const parsed = parseMeta(meta?.content ?? null);
  return parsed && meta && persona && { meta: parsed, metaVersion: meta.version, persona: persona.content, personaVersion: persona.version };
}
function fieldsOf(disk) {
  return {
    name: String(disk.meta.name ?? ""),
    role: String(disk.meta.role ?? ""),
    [PERSONA]: disk.persona.replace(/\r\n?/g, "\n"),
    // as a text box gives it back
    ...Object.fromEntries(Object.entries(posesOf(disk.meta)).map(([pose, when]) => [poseField(pose), when]))
  };
}
var start = (disk) => ({ disk, draft: {}, clash: [], isStale: false });
var isDirty = (work) => Object.keys(work.draft).length > 0;
var valueOf = (work, field) => work.draft[field] ?? fieldsOf(work.disk)[field] ?? "";
function edit(work, field, value) {
  const { [field]: _, ...rest } = work.draft;
  const isSame = value === fieldsOf(work.disk)[field];
  return { ...work, draft: isSame ? rest : { ...rest, [field]: value }, clash: isSame ? work.clash.filter((f) => f !== field) : work.clash };
}
var sameFiles = (a, b) => a.metaVersion === b.metaVersion && a.personaVersion === b.personaVersion;
function look(work, disk) {
  if (sameFiles(work.disk, disk)) return work.isStale ? { ...work, isStale: false } : work;
  return isDirty(work) ? { ...work, isStale: true } : start(disk);
}
function reload(work, disk) {
  const [was, now] = [fieldsOf(work.disk), fieldsOf(disk)];
  const draft = Object.fromEntries(Object.entries(work.draft).filter(([field, value]) => field in now && value !== now[field]));
  const clash = Object.keys(draft).filter((field) => work.clash.includes(field) || was[field] !== now[field]);
  return { disk, draft, clash, isStale: false };
}
function toFiles(work) {
  const has = (field) => field in work.draft;
  const text = (field) => valueOf(work, field).trim();
  const poses = Object.fromEntries(Object.keys(work.draft).filter((f) => f.startsWith(POSE)).map((f) => [f.slice(POSE.length), text(f)]));
  const isMeta = Object.keys(work.draft).some((field) => field !== PERSONA);
  const meta = { ...work.disk.meta, name: text("name"), role: text("role"), ...Object.keys(poses).length ? { poses: { ...work.disk.meta.poses, ...poses } } : {} };
  return {
    ...has(PERSONA) ? { persona: `${text(PERSONA)}
` } : {},
    ...isMeta ? { meta: `${JSON.stringify(meta, null, 2)}
` } : {}
  };
}
function wrote(work, sent, file, version) {
  const isPersona = "persona" in file;
  const disk = isPersona ? { ...work.disk, persona: file.persona, personaVersion: version } : { ...work.disk, meta: parseMeta(file.meta), metaVersion: version };
  const isDone = (field) => field === PERSONA === isPersona && work.draft[field] === sent[field];
  return {
    ...work,
    disk,
    draft: Object.fromEntries(Object.entries(work.draft).filter(([field]) => !isDone(field))),
    clash: work.clash.filter((field) => !isDone(field))
  };
}
function missing(work) {
  const empty = Object.keys(fieldsOf(work.disk)).filter((field) => field in work.draft && !valueOf(work, field).trim());
  if (!empty.length) return null;
  return empty.some((f) => f.startsWith(POSE)) ? "Say when each pose is used." : "Name, role and personality are all needed.";
}

// plugin/caretaker/src/packs.ts
import { caretaker } from "@caretaker/ui";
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
async function readDrawings(read, poses) {
  const names = [.../* @__PURE__ */ new Set([...STATE_POSES, ...poses])];
  const drawn = await Promise.all(names.map(async (pose) => [pose, await read(`poses/${pose}.svg`)]));
  return Object.fromEntries(drawn.filter((d) => d[1] !== null));
}
var picture = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

// plugin/caretaker/src/editor.tsx
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
var STATES = { idle: "at rest", working: "working", waiting: "waiting for you", error: "something failed" };
var GONE = "The files of this companion are gone, or cannot be read. What you typed is still here.";
var keyOf = (c) => `${c.isOwn ? "own" : "shipped"}/${c.id}`;
var CSS = `
.companions{color-scheme:dark;box-sizing:border-box;max-width:1080px;margin:0 auto;padding:24px clamp(14px,3vw,32px) 48px;font-size:14px;line-height:1.5}
:root[data-theme=light] .companions{color-scheme:light}
.companions *{box-sizing:border-box;min-width:0}
.companions h1{font-size:22px;line-height:1.2;margin:0 0 4px}
.companions .back+h1{margin-bottom:16px}
.companions h2{font-size:15px;margin:28px 0 10px}
.companions p{margin:0}
.companions .muted{color:var(--caretaker-muted)}
.companions code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.92em;color:var(--caretaker-accent);overflow-wrap:anywhere}
.companions :focus-visible{outline:2px solid var(--caretaker-accent);outline-offset:2px}
.companions button{font:inherit;color:inherit;cursor:pointer}
.companions .cards{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,160px),1fr));gap:14px}
.companions .card{width:100%;height:100%;padding:12px;text-align:start;display:flex;flex-direction:column;gap:2px;background:var(--caretaker-surface);border:1px solid var(--caretaker-border);border-radius:12px}
.companions .card:hover{border-color:var(--caretaker-accent)}
.companions .card img{width:100%;max-width:120px;aspect-ratio:1;align-self:center;margin-bottom:6px}
.companions .card small{font-size:12px;color:var(--caretaker-muted)}
.companions .unsaved{color:var(--caretaker-accent)}
.companions .back{background:none;border:0;padding:6px 0;margin-bottom:8px;color:var(--caretaker-accent)}
.companions .open{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:28px;align-items:start}
.companions .stage{background:var(--caretaker-surface);border:1px solid var(--caretaker-border);border-radius:12px;padding:14px;text-align:center}
.companions .stage img{width:100%;max-width:240px;aspect-ratio:1}
.companions .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.companions .act{background:var(--caretaker-surface);border:1px solid var(--caretaker-border);border-radius:8px;padding:6px 12px;min-height:34px}
.companions .act:hover:enabled,.companions .act[aria-pressed=true]{border-color:var(--caretaker-accent)}
.companions .act.main{background:var(--caretaker-button);border-color:transparent;color:#fff;font-weight:600}
.companions .act:disabled{opacity:.5;cursor:default}
.companions .fields{display:grid;gap:16px}
.companions .field{display:grid;gap:5px}
.companions .field label{font-weight:600}
.companions input,.companions textarea{font:inherit;color:inherit;width:100%;padding:8px 10px;background:var(--caretaker-surface);border:1px solid var(--caretaker-border);border-radius:8px}
.companions textarea{resize:vertical}
.companions [readonly]{background:none}
.companions .notice{border:1px solid var(--caretaker-accent);border-radius:8px;padding:10px 12px;display:grid;gap:8px}
.companions .theirs{white-space:pre-wrap;overflow-wrap:anywhere;max-height:180px;overflow:auto;margin:0;padding:8px 10px;border-inline-start:2px solid var(--caretaker-accent);font:inherit}
.companions .bad{color:var(--caretaker-danger)}
@media (max-width:680px){.companions .open{grid-template-columns:minmax(0,1fr)}.companions .stage img{max-width:150px}}
`;
async function readDisk(c) {
  if (c.isOwn) {
    const [meta2, persona2] = await Promise.all(["companion.json", "persona.md"].map((file) => caretaker2.files.read(`${HOME}/${c.id}/${file}`)));
    return toDisk(meta2, persona2);
  }
  const read = reader(c.id, false);
  const [meta, persona] = await Promise.all([read("companion.json"), read("persona.md")]);
  return toDisk(meta === null ? null : { content: meta, version: "" }, persona === null ? null : { content: persona, version: "" });
}
function Card({ c, files, isUnsaved, onOpen }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let isOld = false;
    reader(c.id, c.isOwn)("poses/idle.svg").then((found) => isOld || setSvg(found ?? ""), () => void 0);
    return () => {
      isOld = true;
    };
  }, [c.id, c.isOwn, files]);
  return /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsxs("button", { type: "button", className: "card", onClick: onOpen, children: [
    svg ? /* @__PURE__ */ jsx("img", { src: picture(svg), alt: "" }) : null,
    /* @__PURE__ */ jsx("strong", { children: c.label }),
    /* @__PURE__ */ jsx("small", { children: c.role }),
    isUnsaved ? /* @__PURE__ */ jsx("small", { className: "unsaved", children: "Not saved yet" }) : null
  ] }) });
}
function Look({ name, poses, svgs }) {
  const [asked, setPose] = useState("idle");
  const pose = asked in svgs ? asked : "idle";
  return /* @__PURE__ */ jsxs("div", { className: "stage", children: [
    svgs[pose] ? /* @__PURE__ */ jsx("img", { src: picture(svgs[pose]), alt: `${name}: ${pose}` }) : /* @__PURE__ */ jsx("p", { className: "muted", children: "No drawing." }),
    /* @__PURE__ */ jsx("div", { className: "row", style: { justifyContent: "center", margin: "10px 0" }, children: Object.keys(svgs).map((p) => /* @__PURE__ */ jsx("button", { type: "button", className: "act", "aria-pressed": p === pose, onClick: () => setPose(p), children: p }, p)) }),
    /* @__PURE__ */ jsx("p", { className: "muted", children: STATES[pose] ? `Shown by itself: ${STATES[pose]}.` : `Shown when ${poses[pose] || "the agent likes"}.` })
  ] });
}
function Field({ label, field, rows, work, onWork }) {
  const id = useId();
  const props = {
    id,
    value: valueOf(work, field),
    readOnly: !onWork,
    onChange: (e) => onWork?.((w) => edit(w, field, e.target.value))
  };
  const theirs = fieldsOf(work.disk)[field] ?? "";
  return /* @__PURE__ */ jsxs("div", { className: "field", children: [
    /* @__PURE__ */ jsx("label", { htmlFor: id, children: label }),
    rows ? /* @__PURE__ */ jsx("textarea", { rows, ...props }) : /* @__PURE__ */ jsx("input", { autoComplete: "off", ...props }),
    onWork && work.clash.includes(field) ? /* @__PURE__ */ jsxs("div", { className: "notice", children: [
      /* @__PURE__ */ jsx("p", { children: "This changed in the file too. Above is your text; the file says:" }),
      /* @__PURE__ */ jsx("pre", { className: "theirs", children: theirs }),
      /* @__PURE__ */ jsx("div", { className: "row", children: /* @__PURE__ */ jsx("button", { type: "button", className: "act", onClick: () => onWork((w) => edit(w, field, theirs)), children: "Use the file’s" }) })
    ] }) : null
  ] });
}
function Detail({ c, work, files, onWork }) {
  const [svgs, setSvgs] = useState({});
  const [note, setNote] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const saves = useRef(0);
  const change = useCallback((next) => {
    setNote(null);
    onWork((w) => w && next(w));
  }, [onWork]);
  useEffect(() => {
    let isOld = false;
    const round = saves.current;
    const read = async () => {
      const disk = await readDisk(c);
      if (isOld || round !== saves.current) return;
      if (!disk) return setNote({ text: GONE, isBad: true });
      setNote((was) => was?.text === GONE ? null : was);
      onWork((w) => w ? look(w, disk) : start(disk));
      const drawn = await readDrawings(reader(c.id, c.isOwn), Object.keys(posesOf(disk.meta)));
      if (!isOld) setSvgs((was) => JSON.stringify(was) === JSON.stringify(drawn) ? was : drawn);
    };
    read().catch((e) => isOld || setNote({ text: `Could not be read: ${e.message}`, isBad: true }));
    return () => {
      isOld = true;
    };
  }, [c.id, c.isOwn, files, onWork]);
  if (!work) return /* @__PURE__ */ jsx("p", { className: note ? "bad" : "muted", role: "status", children: note ? "This companion cannot be read: its companion.json or its persona.md is missing or broken." : "Loading…" });
  const takeFiles = async () => {
    try {
      const disk = await readDisk(c);
      if (!disk) return setNote({ text: GONE, isBad: true });
      setNote(null);
      onWork((w) => w && reload(w, disk));
    } catch (e) {
      setNote({ text: `Could not be read: ${e.message}`, isBad: true });
    }
  };
  const save = async () => {
    const lack = missing(work);
    if (lack) return setNote({ text: lack, isBad: true });
    const { persona, meta } = toFiles(work);
    saves.current += 1;
    setIsSaving(true);
    setNote({ text: "Saving…" });
    try {
      const now = await readDisk(c);
      if (!now || now.metaVersion !== work.disk.metaVersion || now.personaVersion !== work.disk.personaVersion) throw Object.assign(new Error("changed"), { code: "changed" });
      if (persona !== void 0) {
        const { version } = await caretaker2.files.write(`${HOME}/${c.id}/persona.md`, persona, { version: work.disk.personaVersion });
        onWork((w) => w && wrote(w, work.draft, { persona }, version));
      }
      if (meta !== void 0) {
        const { version } = await caretaker2.files.write(`${HOME}/${c.id}/companion.json`, meta, { version: work.disk.metaVersion });
        onWork((w) => w && wrote(w, work.draft, { meta }, version));
      }
      setNote({ text: "Saved. Claude Code uses it too, from the next time you turn it on there." });
    } catch (e) {
      const { code, message } = e;
      if (code === "changed") {
        setNote(null);
        onWork((w) => w && { ...w, isStale: true });
      } else setNote({ text: `Not saved: ${message}`, isBad: true });
    } finally {
      saves.current += 1;
      setIsSaving(false);
    }
  };
  const poses = posesOf(work.disk.meta);
  const onField = c.isOwn ? change : null;
  return /* @__PURE__ */ jsxs("div", { className: "open", children: [
    /* @__PURE__ */ jsx(Look, { name: valueOf(work, "name"), poses, svgs }),
    /* @__PURE__ */ jsxs("div", { className: "fields", children: [
      /* @__PURE__ */ jsx("p", { className: "muted", children: c.isOwn ? /* @__PURE__ */ jsxs(Fragment, { children: [
        "Yours, in ",
        /* @__PURE__ */ jsxs("code", { children: [
          HOME,
          "/",
          c.id
        ] }),
        "."
      ] }) : "Comes with the plugin: you can read it here, not change it." }),
      /* @__PURE__ */ jsx(Field, { label: "Name", field: "name", work, onWork: onField }),
      /* @__PURE__ */ jsx(Field, { label: "Role", field: "role", work, onWork: onField }),
      /* @__PURE__ */ jsx(Field, { label: "Personality", field: PERSONA, rows: 16, work, onWork: onField }),
      Object.keys(poses).map((pose) => /* @__PURE__ */ jsx(Field, { label: `Pose “${pose}”: when to use it`, field: poseField(pose), rows: 2, work, onWork: onField }, pose)),
      c.isOwn && work.isStale ? /* @__PURE__ */ jsxs("div", { className: "notice", role: "alert", children: [
        /* @__PURE__ */ jsx("p", { children: "The files of this companion changed outside this page, so nothing was saved over them. Reload to take in what changed: what you typed stays." }),
        /* @__PURE__ */ jsx("div", { className: "row", children: /* @__PURE__ */ jsx("button", { type: "button", className: "act", onClick: () => void takeFiles(), children: "Reload" }) })
      ] }) : null,
      c.isOwn ? /* @__PURE__ */ jsxs("div", { className: "row", children: [
        /* @__PURE__ */ jsx("button", { type: "button", className: "act main", disabled: isSaving || work.isStale || !isDirty(work), onClick: () => void save(), children: "Save" }),
        isDirty(work) ? /* @__PURE__ */ jsx("button", { type: "button", className: "act", disabled: isSaving, onClick: () => change((w) => ({ ...w, draft: {}, clash: [] })), children: "Undo my changes" }) : null,
        /* @__PURE__ */ jsx("span", { role: "status", className: note?.isBad ? "bad" : "muted", children: note?.text ?? (isDirty(work) ? "Not saved yet. Leaving this page for the chat loses it." : "") })
      ] }) : null
    ] })
  ] });
}
function Editor() {
  const files = useFilesVersion();
  const [shipped, setShipped] = useState([]);
  const [own, setOwn] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);
  const [works, setWorks] = useState({});
  useEffect(() => {
    void listShipped().then(setShipped);
  }, []);
  useEffect(() => {
    let isOld = false;
    listOwn().then(
      (found) => {
        if (!isOld) {
          setOwn(found);
          setError("");
        }
      },
      (e) => {
        if (!isOld) setError(`Your companions could not be read: ${e.message}`);
      }
    );
    return () => {
      isOld = true;
    };
  }, [files]);
  const key = open ? keyOf(open) : "";
  const onWork = useCallback((next) => setWorks((all) => ({ ...all, [key]: next(all[key]) })), [key]);
  const cards = (list) => /* @__PURE__ */ jsx("ul", { className: "cards", children: list.map((c) => {
    const work = works[keyOf(c)];
    return /* @__PURE__ */ jsx(Card, { c, files, isUnsaved: !!work && isDirty(work), onOpen: () => setOpen(c) }, keyOf(c));
  }) });
  return /* @__PURE__ */ jsxs("main", { className: "companions", children: [
    /* @__PURE__ */ jsx("style", { children: CSS }),
    open ? /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx("button", { type: "button", className: "back", onClick: () => setOpen(null), children: "‹ All companions" }),
      /* @__PURE__ */ jsx("h1", { children: works[key] ? valueOf(works[key], "name") || open.id : open.label }),
      /* @__PURE__ */ jsx(Detail, { c: open, work: works[key], files, onWork }, key)
    ] }) : /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx("h1", { children: "Companions" }),
      /* @__PURE__ */ jsx("p", { className: "muted", children: "Choose who is with you from the Companion menu, in the panel beside the chat." }),
      /* @__PURE__ */ jsx("h2", { children: "Yours" }),
      error ? /* @__PURE__ */ jsx("p", { className: "bad", role: "alert", children: error }) : null,
      own?.length ? cards(own) : own ? /* @__PURE__ */ jsxs("p", { className: "muted", children: [
        "None yet. Ask an agent that has this plugin to make one with its ",
        /* @__PURE__ */ jsx("code", { children: "companion-create" }),
        " skill: it will show up here."
      ] }) : null,
      /* @__PURE__ */ jsx("h2", { children: "With the plugin" }),
      cards(shipped)
    ] })
  ] });
}
export {
  Editor as default
};
