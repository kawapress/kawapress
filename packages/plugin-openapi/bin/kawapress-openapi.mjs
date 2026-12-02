#!/usr/bin/env node
import { existsSync } from 'node:fs'
import process from 'node:process'
import { consola } from 'consola'

// A published package ships the CLI compiled next to its source; the workspace
// only has the TypeScript source, which Jiti loads.
const compiled = new URL('../src/cli.js', import.meta.url)
const start = existsSync(compiled)
  ? import(compiled.href)
  : import('jiti').then(({ createJiti }) => createJiti(import.meta.url).import('../src/cli.ts'))

start.catch((error) => {
  consola.error(error)
  process.exit(1)
})
