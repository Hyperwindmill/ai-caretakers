export type Active = {
  id: string // folder name
  name: string
  role: string
  persona: string
  poses: Record<string, string> // expressive pose -> when to use it
  svgs: Record<string, string> // pose -> SVG document
  workspace?: true // it counts on a folder of its own; which one is set on each computer
  folder?: { path: string; isThere: boolean } // that folder on this computer
}
export type Flash = { pose: string; line: string; until: number } // epoch ms
export type Mood = { state: 'idle' | 'working' | 'waiting' | 'error'; flash: Flash | null } // error: in caretaker, whose sessions can end in one
export type Point = readonly [right: number, down: number, lean: number] // from the avatar's corner; lean in degrees
export type Walk = { path: Point[]; start: number; ms: number } // start: epoch ms; it stays at the last point
export type Spot = { x: number; y: number } // where in the window the person put the avatar: its middle, 0 to 1 from the top left
export type Choice = { id: string; label: string } // a companion as the menu lists it
export type Pack = Omit<Active, 'id' | 'folder'>
export type Settings = { seat?: 'backdrop' | 'pane'; wander?: boolean; favorite?: string } // from the app; they win over the plugin's options
export type AppLink = { url: string; synced: Record<string, string> } // companion -> its mark when app and computer were last the same

declare module 'claude-code' {
  interface PluginState {
    companion: { active: Shaped<Active | null>; who: Shaped<string>; told: Shaped<string | null>; roster: Shaped<Choice[]>; mood: Shaped<Mood>; walk: Shaped<Walk>; spot: Shaped<Spot | null> }
  }
}
