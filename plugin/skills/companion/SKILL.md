---
name: companion
description: Turn this session into a companion, a persona with a role and an animated avatar beside the chat. Use when the user asks to activate, switch or turn off a companion. Argument, the companion's name, or "off".
---

Companion requested: $ARGUMENTS

Call the `mcp__companion__activate` tool with that name (`off` turns the companion off). If its schema is not loaded, load it first with ToolSearch (`select:mcp__companion__activate`). Then do what its result says.

If no name was given, ask the user which companion they want: one of their own (the folders in `~/.claude/companions`), or one that comes with the plugin:

- `hoot`: the owl, plans the work
- `chip`: the beaver, builds it
- `scout`: the hound, tracks bugs down
- `quibble`: the hedgehog, reviews the code

If the tool does not exist, the companion mod is not loaded in this session: say so and stop.
