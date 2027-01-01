# AI companions for Claude sessions: design

Date: 2026-12-26. Status: built, up to the caretaker extension.

## Intent

A light, fun project: a companion is a persona with a role, its own knowledge
and a funny animated avatar. Activating it in a Claude session makes that
session become the companion; the avatar sits beside the chat and shows what
the session is doing. The avatar is the face of a useful persona, not a toy on
its own.

## Goals

- Activate a companion in any session by invoking a skill.
- The session takes the companion's role and voice for its whole life.
- An animated avatar beside the chat that never shows a stale pose.
- A new companion is a folder, created in a chat session by a dedicated skill.
  The mod is never touched to add one.

## Non-goals (this round)

- Per-companion memory (the workspace leaves room for it).
- Buttons that hand work to other sessions.
- A pet roaming the desktop outside the Claude window (GNOME Wayland ignores
  window positions).

## Anti-goals

- A hook that nags the agent every turn to update the avatar.
- A personality that fades after compaction.

## Approaches considered

| Question | Options | Picked | Why |
| --- | --- | --- | --- |
| Where it lives | installed artifact app floating on the desktop; Claude mod with a pane | mod | tied to a session by construction; no Wayland limits |
| Who injects the persona | the skill's own text; the mod via `prompt.compose`; the result of a tool the skill has the model call | tool result | the built-in security plugin passes a mod's `prompt.compose` and `skill.prompt` hooks by, so the first two never reach the mod |
| Who moves the avatar | the agent, reminded by a hook; the mod from session events plus an agent tool for expressive moments | mod + tool | no token cost per turn, no stale pose |
| Pose format | one SVG per pose; one SVG holding all poses; PNG sprite sheet | one SVG per pose | a model can write it in chat; adding a pose is adding a file |

## Parts

**Companion pack** — a folder. The ones shipped with the plugin are in
`plugin/companions/<id>/`; a person's own are in `~/.claude/companions/<id>/`
(the plugin's `packs` option points elsewhere) and win over a shipped one of
the same name.

```
companion.json   name, role, poses: expressive pose -> when to use it
persona.md       the system prompt (role, voice, knowledge)
poses/*.svg      one self-contained SVG per pose, CSS/SMIL animation, no script
```

Four state poses are fixed names: `idle`, `working`, `waiting`, `error`.
A missing one falls back to `idle`. Any other pose is expressive and free.

**Mod `companion`** — the engine, the same for every companion

- Activation: the `companion` skill has the model call the mod's `activate`
  tool with the name; the tool loads the pack, stores the active companion in
  session state and opens the pane.
- Persona: the tool's result carries the pack's persona and the list of
  expressive poses. It lives in the conversation, so the mod sends it again
  when a compaction drops it.
- Avatar: a pane beside the chat drawing the current pose with the `Svg`
  element.
- State poses, set by the mod alone from session events: tool running ->
  `working`; tool failed -> `error`; session waiting on the person ->
  `waiting`; otherwise `idle`.
- Tool `companion_pose(pose, line?)` for the agent: an expressive pose and an
  optional short line shown under the avatar. It reverts to the state pose
  after a few seconds.

**Skill `companion`** — the switch. Takes the companion's name; its text only
says the companion is now active.

**Skill `companion-create`** — builds a pack in a chat session: asks role,
knowledge, voice and character, one question at a time; writes
`companion.json` and `persona.md`; then writes `<pack>/poses.py`, a generator
that holds one base character and derives every pose from it, so the animal
stays the same. The same script checks the pack and writes `preview.html`
(all poses on light and dark, not committed). The mod is not involved.

## Seen running (slice 1, 2026-12-26)

In a Claude desktop session: activation, the animated avatar in the pane, the
persona, the `pose` tool.

Slice 2: the owl now draws `waiting` and `error`. A separate session that knew
only the `companion-create` skill and the owner's answers made the second
companion, `puntiglio` (six poses, one generator); its preview shows the same
character in every pose, and it was activated in a live session.

## Slices

1. Engine with the trial owl: activate it in a real session, the persona is
   in force, the owl moves by itself while the session works, the agent can
   trigger `eureka`.
2. `companion-create`: make a second, real companion in chat without touching
   the mod.
3. Later, each its own decision: memory workspace, a mini avatar above the
   prompt.

## Left to the builder

Timings, pane layout, wording of the injected section, test shape.

## Direction: where the avatar lives (decided 2026-12-26)

Decided after two throwaway spikes seen in a live session.

- **The window backdrop is the main stage.** The avatar lives behind the
  conversation and the backdrop becomes whatever we want: the companion can
  peek up from the bottom edge now and then, stand beside the chat, wander.
- **The pane stays** for people who prefer the avatar kept apart.
- **Which seats are on is an option**, to be designed later (per user, maybe
  per companion).
- Beside the prompt only a small face made of characters fits; it is a
  possible third seat, not decided.

What the spikes and the API reading established:

- Backdrop: a `ui.render` hook on `{ component: 'Backdrop' }` answers one
  `Svg`, after `$.theme.set({ backdrop: { scene, glass } })`. The SVG poses of
  a pack are reusable there as they are. Pure vector only: no script, no
  embedded image or font, no backslash in `<style>`. Seen running: the idle
  owl hopping across the window with `glass: { blur: 0, opacity: 0.75 }`.
- Setting a backdrop sets the session's theme, so it changes how the panels
  look; opacity and blur are the knobs for readability.
- Reactivity: the mod redraws the backdrop on any event (session state, tool
  calls, a timer, the `pose` tool) by answering a different SVG. A click on
  the bare backdrop reaches the mod with coordinates (`ui.pointer`). A
  `Shader` can sit over the SVG for continuous effects.
- Scripted, randomised behaviour is the mod's job: a timer picks the next
  move at random and the mod answers an SVG holding that one move ("from A to
  B in 6s, then rest"). The mod chose B, so the next move starts there and
  nothing jumps. The grain is the move, not the frame. Not tried yet: how
  smooth the hand-over between moves is, and how often a redraw is affordable.
- Beside the prompt (`BesidePrompt`): character cells only, no SVG. A pixel
  sprite in half blocks reads as coarse and out of proportion; a four-line
  face in characters whose eyes follow the session state reads well.
- A free, draggable position is not offered by the mod API: the choice is
  among these seats.

Next, in order: a backdrop seat in the real plugin driven by the same state
and poses as the pane; the random wander with peeking; then the options.

## Backdrop seat (built 2026-12-26)

- `hooks/scene.ts` composes the window's SVG: the pose in the bottom right
  corner, above the message box, and the `pose` tool's line in a bubble. It
  knows nothing of the mod, like `pack.ts`.
- The avatar has one seat at a time, since an open pane covers that corner.
  The `seat` option picks it: `backdrop` (the default) or `pane`. Where no
  attached app draws a backdrop, the pane opens.
- Turning the companion off clears the session's theme, whoever set it: the
  mod API has one theme and no way to ask whose it is.
- The engine refuses a scene that embeds anything, so a pose must be plain
  vector. All eleven poses of the two packs pass its check.
- On a phone the scene is small and the message box covers most of it.
- A session closed and opened again has its companion back. The state ends with
  the process, so the companion's id is kept with the conversation
  (`lasts: 'transcript'`) and the rest is read from its folder as it is then.
  At that point no app is attached yet: the theme is set, and the pane, the way
  out where no backdrop is drawn, waits for `session.attach` or, in a terminal,
  which raises none, for the next prompt.
- No veil from the app (`glass` at opacity 0). First use in the desktop app
  showed faint vertical stripes beside the text: the app fades its veil out
  there, and a veil of the window's own color, masked, is off by one level in
  places from 8-bit rounding. Reproduced in Chromium with a masked panel; the
  app's own code was not read. The scene keeps the text readable instead: the
  avatar is drawn at a quarter strength behind the text, and at 40% where the
  window is under 1200 px wide.


## Solid base (built 2026-12-26)

- An installed plugin is only its own folder, copied, and an update replaces
  the copy. So the shipped companions moved into `plugin/`, and a person's own
  live outside it, where an update cannot reach them.
- After a compaction the persona is sent again, whole and once. The built-in
  security plugin passes a user's mod by on `session.compact` and
  `classic.SessionStart` (the debug log says "bypassed"), so the mod looks for
  the persona in what the model is about to read (`$.session.messages({ as:
  'api' })`), before each prompt and at each main-loop tool call. A row
  appended at `turn.start` goes out a turn late, hence `prompt.submit`.
- Limit: when a compaction falls inside a turn, the first response after it has
  only the summary; the persona is back with the next tool call or prompt.
- Seen running in headless sessions, from both a manual and an automatic
  compaction. The mock tests cannot show a bypass: check such hooks live.

## A life of its own (built 2026-12-26, not yet seen in the desktop app)

- `hooks/wander.ts` holds the outings as paths of points from the avatar's
  corner, with their pace; `hooks/scene.ts` turns the walk under way into CSS.
  Neither knows of the mod. To retouch an outing, change its points.
- Three outings, picked at random every 25 to 60 seconds: it leans in from the
  right edge beside the chat, peeks up from the bottom edge, or strolls behind
  the last lines and back. The first two keep to the margin; the stroll never
  stops behind the text.
- It wanders only while the session is idle. When work starts, the session
  waits on the person, or there is a line to show, it goes straight home.
- One redraw a move. A redraw in the middle of one starts the animation as far
  along as the time that has passed, so nothing jumps; measured in Chromium,
  the hand-over between moves is within a tenth of a unit.
- The resting place is in the markup, for apps that take the animation out.
- The `wander` option turns it off.

## The starting set (2026-12-26)

The animal's natural quality suggests the job, and everything the plugin ships
is in English; a companion still talks to people in their language.

| Companion | Animal | Job | Expressive poses |
| --- | --- | --- | --- |
| `hoot` (was `gufo`) | owl | planner | `plan`, `eureka` |
| `chip` | beaver | builder | `built`, `timber` |
| `scout` | hound | debugger | `trail`, `gotcha` |
| `quibble` (was `puntiglio`) | hedgehog | reviewer | `outrage`, `approved` |
| `scratch` | alley cat | studio sparring partner, for music | `scratch`, `ears-down` |
| `chief` | tiger in a suit | chief of staff, sets priorities across jobs | `call`, `handled` |

The old names still activate the renamed two. A session where one was already
active keeps it: the session's state holds the whole pack. A cat that tests
and an elephant that writes the docs wait for later.

## The companions app (built 2026-12-26, not yet seen in the desktop app)

One private artifact is both the interface and the store: a page (`plugin/app/`)
with a gallery, an editor and the options, over the artifact's database.

- **The database is the master copy; each computer has a local one**, in
  `~/.claude/companions`: a folder per companion, `settings.json` (the options,
  which win over the plugin's own) and `app.json` (which app, and a mark of each
  companion as it was when the two sides last agreed). The avatar never waits on
  the network.
- **The page is only shell.** The shipped companions are in `shipped.json`,
  written beside it by the `app` tool's `prepare`; the person's are documents. A
  plugin update publishes the page again and leaves the database alone.
- **The mod does not call the artifact tools; Claude does.** The built-in
  security plugin may answer a mod's direct call with a refusal, by its
  documentation (not tried). So the skill, or the note `activate` returns,
  has Claude save the collections to files, and the mod's `app` tool reads
  them. Drawings never pass through the conversation. The price: the seat used
  at activation is the last one pulled, corrected a moment later by the pull.
- **Nobody's work is overwritten.** Changed on one side only, that side wins;
  changed on both, the person is asked; deleted in the app, the local one is set
  aside (`companion.removed.json`), not erased.
- **A new computer** knows no app: the `companion-app` skill looks among the
  person's own artifacts, checks that `settings/main` says `ai-companions`, asks
  if there are several, then links and pulls.
- Documents are checked before they are written: ids and pose names are slugs, a
  drawing has no script and stays under the size limit, unknown options are
  dropped. Someone else's companion is shown whole and confirmed first.
- Seen running with a real artifact and headless sessions on a computer without
  companions: one kept in the app arrived and activated, and options changed in
  the database (pane, favorite) held at the next activation. Artifact calls were
  made by the developing session; headless ones have no artifact tools, so the
  skill has not yet been run whole by one session.

## A companion's workspace (built 2026-12-26, not yet seen in the desktop app)

A folder of the companion's own, for files its personality links to. It is not
the folder the session works in.

- **The wish travels, the folder does not.** `workspace: true` is part of the
  companion, so it goes through the app. Which folder it is stays in
  `workspaces.json` on each computer, set once by the `app` tool's `workspace`
  action.
- **The person decides how it is used**, in the personality. The mod only says
  where the folder is, that a file named without a full path is in it, and that
  what must be read at the start is read before the greeting.
- **Missing folder:** the companion comes anyway, says so in one line, and is
  told not to guess what its files say. What must hold everywhere belongs in the
  personality itself.
- The mod does not read the workspace: the session does, with its own tools and
  permissions, so Claude Code may ask before reading outside the session's
  folder.
- Seen running in headless sessions: with no folder it warned; given one, it
  read the linked file and followed it; a new session did so by itself.
- Memory is not built.

## Where the person puts it (built 2026-12-26, not yet seen in the desktop app)

An open right sidebar covers the corner the avatar lives in, and a mod is not told
that the sidebar is open. So the person decides: a click on the bare window beside
the chat (`ui.pointer`, desktop only) moves the avatar there.

- The spot is the avatar's middle, as fractions of the window, kept in `spot.json`
  in the person's companions folder: one per computer, for every companion. Action
  `corner` of `mcp__companion__app` takes it back to the corner.
- The scene does not know the window's shape, so a placed avatar is drawn in a
  nested SVG moved by percentages. Size is unchanged; it is kept clear of the edges.
- Outings start from the spot: a few steps, and the stroll toward the text,
  mirrored in the left half. The bubble opens toward the middle of the window, and
  underneath near the top.
- Any click on the bare backdrop moves it. That is accepted: another click fixes it.
- If this is not enough, the next idea is a small pane with `placement: "widget"`.

## The menu above the message box (built 2026-12-28, not yet seen in the desktop app)

A mod cannot add an entry to a session's properties, so the switch is a row of its
own: a `Select` in `AbovePrompt`, on every surface that draws one.

- **A pick costs no turn.** The avatar changes at once. The model is told with the
  next prompt, or the next tool call if a turn is running, by a row the person does
  not see. It carries the new persona, or says there is none any more.
- `told` is the companion the model last heard it is. The row goes out only when that
  differs from the one that is on, so picks undone before a prompt say nothing, and
  going back to an earlier companion is told again even if its persona is still in
  the conversation. It is kept with the conversation, like `who`.
- A pick does not bring this computer up to date from the companions app, as the
  command does: that takes the model a few tool calls before it can answer.
- The list is read at the start of a session and each time a turn ends, so a companion
  just made shows up. The label takes the job from the role when it opens with a
  short one ("Planner: ...").
- Seen running in a real terminal session: on, from one to another, off, and a pick
  made just before closing, told after the session was opened again.

## In caretaker (built 2026-12-28, seen running in its web GUI)

The plugin is also an extension of caretaker: `.caretaker-plugin/extensions.json`,
and two pages in `caretaker/src`, compiled to `caretaker/*.js`. `register.tsx` is
Claude Code's alone; the scene, the walks, the persona text and the menu labels are
shared.

- **One folder.** Both read and write `~/.claude/companions`, so there is nothing to
  keep in step. The pages read it again whenever caretaker says it may have changed.
- **The persona goes with every message**, as system prompt, so none of what the
  Claude Code side does about switches and compaction is needed.
- The agent may have no pose tool, so the persona says "if you have it".
- **The workspace is not supported here yet**, an open question: it is the companion's
  own folder, not the agent's working directory, and a page may read only the folders
  its plugin declares. `workspace` in `companion.json` is kept when the page saves.
- `wander` in `settings.json` (from the companions app) counts here too; the plugin's
  own options, `seat`, `packs` and the spot do not reach caretaker.
- The backdrop covers only the messages, so it is often narrower than the scene's
  1200 pixels: there the avatar is faint, as in a narrow Claude window.
- The scene is an `<img>`: a drawing's styles stay inside it.
- **A save never covers a change made elsewhere.** The page keeps only the fields the
  person changed. When the files moved on, reloading takes them in under those fields;
  a field changed on both sides shows both texts, and the person picks.
- A page cannot list the plugin's own folder: `build.mjs` puts the names of the
  shipped companions in the compiled file. Build again after adding one.
- **Making a companion there** is the same skill, with a section for caretaker, which
  hands an agent the text of `SKILL.md` as it is: no plugin path, no arguments, no
  other file. A native agent's file tools stop at its working directory, so it needs
  `bash`, or the companions folder as its working directory.

### In the chat's panel (built 2027-01-01, seen running in its web GUI)

`card` is a second seat, a section of caretaker's panel. It only draws: the menu's
options and the agent's instructions stay with `avatar`, which is always loaded with
the chat, or the persona would go out twice.

- **One of the two draws.** While the card is on screen the avatar draws nothing and
  takes no walks. Both hear the agent's pose at once and keep their own clock, so when
  the panel opens or closes the other goes on for the time that is left.
- **Where it lives is the person's choice**, as with Claude Code's `seat`: a second
  menu, with the panel first. Behind the chat, the card keeps only name and role. It is
  caretaker's own choice and follows the person between agents; `seat` in
  `settings.json` is Claude Code's. A caretaker with no panel gets no such menu.
- What both need is in `companion.ts`. It and `avatar` import from `@caretaker/ui` only
  names every version has: a missing one stops the whole page. So the avatar reads
  `getContext().panel`, which a caretaker before 0.64 leaves undefined, and not
  `usePanelOpen`.
- Checked also on a caretaker before 0.64: it skips `ui.panel` with a warning and the
  avatar draws as before.
