# AI companions for Claude sessions: design

Date: 2026-12-26. Status: approved; slice 1 built.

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

- Per-companion memory workspace (the folder leaves room for it).
- Buttons that hand work to caretaker or to other sessions.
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

**Companion pack** — `companions/<id>/` in this repo (the plugin's `packs`
option points elsewhere)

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
  expressive poses. It lives in the conversation, so a compaction can thin it.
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
persona, the `pose` tool. Open: re-sending the persona after a compaction.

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
3. Later, each its own decision: memory workspace, bridge to caretaker and
   other sessions, a mini avatar above the prompt.

## Left to the builder

Timings, pane layout, wording of the injected section, test shape.
