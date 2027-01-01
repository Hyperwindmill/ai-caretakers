# AI Caretakers

<p align="center">
  <img src="docs/images/the-team.webp" width="640" alt="A group selfie of the six companions: Hoot the owl, Chip the beaver, Chief the tiger, Scratch the cat, Scout the hound and Quibble the hedgehog, under a banner that says The Team!">
</p>

Companions for Claude Code and
[caretaker](https://github.com/Hyperwindmill/caretaker-cli): small animated animals, each with a job and a
personality. Turn one on and the session takes on its role and voice, while its
avatar shows what the session is doing.

The picture above is their group portrait. As avatars they are drawn more simply,
and they move:

<table>
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="plugin/companions/hoot/poses/plan.svg" width="150" alt="Hoot, an owl, following a route on a map"><br>
      <b>Hoot</b>, the owl<br>
      Plans the work: the goal, the steps, the risks
    </td>
    <td align="center" valign="top" width="33%">
      <img src="plugin/companions/chip/poses/working.svg" width="150" alt="Chip, a beaver in a hard hat, hammering a log"><br>
      <b>Chip</b>, the beaver<br>
      Builds it, one log at a time
    </td>
    <td align="center" valign="top" width="33%">
      <img src="plugin/companions/scout/poses/working.svg" width="150" alt="Scout, a hound, searching with a magnifying glass"><br>
      <b>Scout</b>, the hound<br>
      Tracks bugs down to their cause
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="plugin/companions/quibble/poses/working.svg" width="150" alt="Quibble, a hedgehog with a monocle, marking a page in red"><br>
      <b>Quibble</b>, the hedgehog<br>
      Reviews the code and lets nothing slide
    </td>
    <td align="center" valign="top" width="33%">
      <img src="plugin/companions/scratch/poses/working.svg" width="150" alt="Scratch, a cat with a beanie and headphones, at a turntable"><br>
      <b>Scratch</b>, the alley cat<br>
      Spars with people who make music
    </td>
    <td align="center" valign="top" width="33%">
      <img src="plugin/companions/chief/poses/working.svg" width="150" alt="Chief, a tiger in a pinstripe suit, sorting cards by priority"><br>
      <b>Chief</b>, the tiger<br>
      Keeps the whole picture and says what comes first
    </td>
  </tr>
</table>

They talk to you in your language. The character stays in the tone: it is told
to keep out of your code and commits.

## Install

In a terminal, with [Claude Code](https://code.claude.com/docs) installed:

```bash
claude plugin install companion --marketplace Hyperwindmill/ai-caretakers
```

Then open a new local session. The personality and the menu to choose a companion
are the same everywhere; the avatar depends on where you are:

| Where | The avatar |
| --- | --- |
| Claude desktop app, Code tab | Lives behind the conversation |
| VS Code | Has a panel of its own |
| Terminal | Is not drawn |

To update:

```bash
claude plugin marketplace update ai-caretakers
claude plugin update companion@ai-caretakers
```

## Use

Above the message box, the **Companion** menu lists every companion, yours
included. Pick one and the avatar changes at once; the session takes on the
character with your next message. **Off** turns it off.

The commands do the same, and more:

| Command | What it does |
| --- | --- |
| `/companion:companion hoot` | Turns on Hoot; any other name works the same way |
| `/companion:companion` | Turns on your favorite, or asks which one you want |
| `/companion:companion off` | Turns the companion off |
| `/companion:companion-create` | Makes a new companion with you: its job, its voice and its drawings |
| `/companion:companion-app` | Sets up your companions app |

The **companions app** is a private page in your Claude account, an artifact. You
edit your companions and options there, and find them again on your other
computers. It is optional: without it, everything stays on your computer.

A companion can also have a **workspace**, a folder of its own with files its
personality tells it to read. Ask Claude to set one; you name the folder once on
each computer.

In the desktop app, click an empty spot of the window beside the chat and the
avatar moves there and stays, for example clear of an open sidebar. Ask Claude to
put it back in its corner.

## In caretaker

The same companions live in caretaker's web GUI and desktop app, as an extension:

1. In **Settings → Plugins**, add this repository as a source.
2. Turn on the plugin's switch, read what it will be able to do, and confirm.

The companion has a section in the panel on the right of the chat: the **Companion**
menu, and under it the avatar with its name, its role and what it says. While that
section is out of sight, because you closed the panel or are looking at a canvas, the
avatar lives behind the messages. To keep it there all the time, set **Where it
lives**, under the menu, to **Behind the chat**. caretaker keeps the choice with the conversation and
gives the agent the personality with each message.

| caretaker | What you get |
| --- | --- |
| 0.65.0 or later | Everything above |
| 0.64.0 | The poses an agent chooses show only behind the messages |
| Earlier | No section and no **Where it lives**: the menu is above the message box, the avatar always behind the messages |

Your own companions are the same ones: both read `~/.claude/companions`. The
**Companions** page, in caretaker's menu, changes their name, role, personality and
when they use each pose.

To make a new one, ask a native agent to create a companion. Give that agent this
plugin and the `bash` tool; without `bash` it can still do it if its working
directory is `~/.claude/companions`, but nothing checks the drawings. A Claude Code
agent does it as in Claude Code, where the plugin has to be installed too.

The poses an agent chooses need the pose tool. Claude Code and ACP agents have it
as soon as the plugin is on (ACP ones from their next conversation). For a native
agent, choose `ext__companion__pose` among the agent's tools.

What stays in Claude Code: the workspace, moving the avatar with a click, and the
commands.

## Options

In Claude Code, run `/plugin configure companion@ai-caretakers`.

- **Where the avatar lives**: behind the conversation where that can be drawn
  (default), or always in a panel of its own.
- **Let the avatar wander**: behind the conversation, while the session is idle,
  it now and then peeks from an edge or takes a short stroll. On by default.
- **Your companions folder**: `~/.claude/companions`, unless you choose another.

## Someone else's companion

A companion's personality is text your session follows. Read it before you turn
on one that somebody gave you.

## Development

The plugin is in [`plugin/`](plugin/), and the reasons behind it are in the
[design notes](docs/companion-design.md).

```bash
claude plugin test plugin
claude plugin validate plugin
```

caretaker does not build plugins, so the pages it loads, `plugin/caretaker/*.js`,
are committed. After a change to `plugin/caretaker/src`, to the `plugin/hooks` files
it uses, or to the list of companions:

```bash
npm install
npm run build
```

## License

[MIT](LICENSE)
