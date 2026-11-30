/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VERSION: string
  readonly CHARACTERS: typeof import("../scripts/define.ts").characters
}
