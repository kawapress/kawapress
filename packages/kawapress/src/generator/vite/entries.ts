import { fileURLToPath } from 'node:url'

export const entryServerPath = fileURLToPath(new URL('../../client/entries/entry-server.ts', import.meta.url))
export const entryClientPath = fileURLToPath(new URL('../../client/entries/entry-client.ts', import.meta.url))

/**
 * Input name of the client entry in the client build. Every page is an input
 * too, so every page chunk is an entry in the Vite manifest; this name is what
 * tells the client entry apart from them.
 */
export const ENTRY_CLIENT_INPUT = 'entry-client'

/**
 * Output directory and file name of the built server entry. The `.mjs`
 * extension keeps it an ES module whatever the `type` of the site's
 * `package.json` is.
 */
export const SERVER_OUT_DIR = 'dist/.server'
export const SERVER_ENTRY_FILE = 'entry-server.mjs'
