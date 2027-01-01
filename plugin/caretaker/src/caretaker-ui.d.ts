// What caretaker gives its plugins' pages (its guide: guide/extending/extensions).
declare module '@caretaker/ui' {
  type Encoding = { encoding?: 'utf8' | 'base64' }
  export const caretaker: {
    getContext(): { panel?: boolean } // whether the panel's sections are on screen; missing before 0.64
    subscribe(listener: () => void): () => void // calls back when the context changes; returns the way to stop
    setOptions(menu: string, options: { value: string; label: string }[]): void
    setInstructions(text: string): void
    // A refusal is an Error with a `code`: denied, changed, invalid, failed.
    files: {
      list(path: string): Promise<{ name: string; kind: 'file' | 'folder' }[]>
      read(path: string, how?: Encoding): Promise<{ content: string; version: string } | null>
      write(path: string, content: string, how: Encoding & { version: string | null }): Promise<{ version: string }>
      remove(path: string, how?: { version?: string }): Promise<null>
    }
  }
  export function useSession(): { state: 'idle' | 'working' | 'waiting' | 'error' }
  export function useChoice(menu: string): string | undefined // none until the menu has options
  export function useToolCall(tool: string, handler: (args: unknown) => void): void
  export function useFilesVersion(): number
}
declare const SHIPPED: string[] // the folders in plugin/companions, put in by build.mjs
