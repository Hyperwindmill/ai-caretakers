---
name: companion-create
description: Create a new companion pack (persona plus animated avatar) in this chat. Use when the user asks to create, design or add a companion, or to add poses to one. Optional argument, what they already said about it.
---

Create a companion pack. What the user already said: $ARGUMENTS

The packs folder is `~/.claude/companions` (or the folder the plugin's `packs` option names); create it if it is missing, and write there with its absolute path. A pack is `<packs>/<id>/`, where `<id>` is a lowercase slug (`a-z`, `0-9`, `-`). `${CLAUDE_PLUGIN_ROOT}/companions/quibble/` is a working example, with its generator: read it first. Never write in the plugin's own folder, which an update replaces, unless the user is developing the plugin itself. Never overwrite an existing pack without the user's yes, and say so when a name is already one of the plugin's: the user's pack takes its place.

## In caretaker

You are in caretaker, not in Claude Code, when your instructions say that you are a caretaker agent, or when you read this with `read_skill`. Then this section wins over the rest; in Claude Code, skip it.

- The names above that start with a dollar sign were not filled in. Take what the user already said from the chat.
- **Check first that you can write in the packs folder**, before any question. With the `bash` tool you can: `mkdir -p ~/.claude/companions`. Without it, your file tools reach only your working directory, so it has to be `~/.claude/companions` itself. If neither holds, stop: tell the user to give this agent the `bash` tool, or to use an agent whose working directory is `~/.claude/companions`, with `read_file` and `write`. In that folder, give the file tools paths like `<id>/persona.md`: they do not understand `~`.
- The example is among the plugins caretaker downloaded: `ls -d "${CARETAKER_HOME:-$HOME/.caretaker}"/plugin-cache/*/plugin/companions/quibble`. If it is not there, or you have no `bash`, go on without it: what follows says all that a pack needs.
- With no `bash`, or no `python3`, write no `poses.py`. Write the drawings yourself, one file at a time: `idle.svg` first, then each other pose as a copy of it where only the eyes, mouth, arms, props and motion change. Then read every file again and go through the list of step 4 by eye, and tell the user that no program checked them.
- Leave `workspace` out of `companion.json`: caretaker does not support it yet.
- The user looks at the poses in caretaker's **Companions** page, which shows each one, moving. There is no need to give them `preview.html`.
- To hand it over, say: choose it from the **Companion** menu in the panel on the right of the chat (above the message box in older versions), where it shows up once this turn ends; change its texts in the Companions page. If they see neither, the plugin's switch in Settings → Plugins is off. The same companion is there in Claude Code on this computer. Skip `/companion:companion`, `mcp__companion__app` and the companions app: they are not here.

## 1. Ask who it is

Ask in the user's language, **one question at a time**, each with a default they can accept (the question tool, if you have it, with your proposal as the first option). Skip what they already told you. Never answer for them: with no answer, stop here.

1. Role: what work does it help with?
2. Knowledge: what should it know (stack, project, rules, sources)?
3. Voice: how does it talk?
4. Look: which animal or character, and its name?

Draw an original character: never someone else's copyrighted one.

## 2. Write the text files

`companion.json`:

```json
{
  "name": "Display name",
  "role": "One line, shown under the avatar",
  "poses": { "pose-name": "when to use it" }
}
```

Add `"workspace": true` only if the companion should have a folder of its own, for files its personality tells it to read or keep. Then set which folder it is on this computer as the `companion-app` skill says.

`poses` lists only the expressive poses, one or two that fit the role. The four state poses are never listed.

`persona.md`: the text the session takes on. Who it is, what it knows, how it talks. Under 30 lines. The work comes first, and the file must say so: answers stay as accurate, complete and direct as without the companion; the character is in the tone, and never goes into code, commits or anything sent to other people. Write only knowledge the user gave you or that you checked.

## 3. Draw the poses

| Pose | The mod shows it when | Draw |
| --- | --- | --- |
| `idle` | nothing is happening | calm: breathing, blinking |
| `working` | a tool is running | busy with a prop of its trade |
| `waiting` | the session waits on the user | looking at the viewer, asking |
| `error` | a tool failed | upset, dizzy, funny, not alarming |
| expressive | the session calls it | the moment its `companion.json` line describes |

**One base character, every pose derived from it.** Poses drawn one at a time drift into different animals. So write a generator, `<pack>/poses.py` (Python, standard library only), that holds the character once and writes all `poses/*.svg`:

- Fix first: canvas `viewBox="0 0 200 200"`, a palette of at most six colours, and named parts (body, head, ears, belly, eyes, mouth, arms, feet, shadow).
- The base is a function or template with one slot per thing that may change: eyes, mouth, arms, props, motion CSS. A pose fills the slots. It never redraws, recolours or rescales the other parts.
- Big shapes and thick lines: the avatar is seen about 200 px wide, on light and dark backgrounds.
- Keep the character inside x 20-180, y 30-180; props and marks may use the corners.

Each SVG has `xmlns`, a `<title>`, animation in CSS or SMIL that loops, no script, no external reference, and stays far under 131072 characters. The window backdrop refuses a pose with an embedded picture or font, a `data:` URL, a DOCTYPE or CDATA, a backslash in `<style>`, or a character reference other than `&amp;`, `&lt;`, `&gt;`, `&quot;` and `&apos;`: use none of them.

## 4. Check, then preview

Make `poses.py` end by checking the pack and writing the preview, so one command does all three:

```bash
python3 <pack>/poses.py
```

It must fail, naming the problem, unless all of this holds:

- `companion.json` parses and has `name` and `role`; `persona.md` exists.
- `idle`, `working`, `waiting`, `error` and every pose listed in `companion.json` have their file, and no other SVG is in `poses/`.
- Every SVG is well-formed XML with `viewBox="0 0 200 200"` and a `<title>`, has no `<script>`, and is under 131072 characters.

It writes `<pack>/preview.html`: all poses on a light and a dark background, as `<img>` data URIs (base64), which is how the pane draws them. If you can screenshot a page, open the preview and look before showing it: same character in every pose, nothing clipped, every face readable on both backgrounds. Do not commit the preview.

## 5. Hand it over

Give the user the preview link and tell them to activate it with `/companion:companion <id>`. To change a pose later, edit `poses.py` and run step 4 again.

A companion made here is only on this computer. Call `mcp__companion__app` with action `status`: if it names an app, send the new or changed companion there as the `companion-app` skill says; if not, offer once, in one line, to put it in their companions app, a private page that keeps their companions on every computer.
