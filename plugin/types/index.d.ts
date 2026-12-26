export type Active = {
  id: string // folder name
  name: string
  role: string
  persona: string
  poses: Record<string, string> // expressive pose -> when to use it
  svgs: Record<string, string> // pose -> SVG document
}
export type Flash = { pose: string; line: string; until: number } // epoch ms
export type Mood = { state: 'idle' | 'working' | 'waiting'; flash: Flash | null }

declare module 'claude-code' {
  interface PluginState {
    companion: { active: Shaped<Active | null>; mood: Shaped<Mood> }
  }
}
