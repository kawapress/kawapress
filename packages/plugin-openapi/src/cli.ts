import { resolve } from 'node:path'
import { defineCommand, runMain } from 'citty'
import { runSnapshot } from './commands'
import { DEFAULT_SNAPSHOT_DIR } from './options'

const snapshot = defineCommand({
  meta: { name: 'snapshot', description: 'Write the API snapshot of the spec\'s current info.version' },
  args: {
    spec: {
      type: 'string',
      description: 'The OpenAPI document',
      required: true,
    },
    dir: {
      type: 'string',
      description: `Snapshot folder (default: ${DEFAULT_SNAPSHOT_DIR})`,
    },
    force: {
      type: 'boolean',
      description: 'Overwrite the snapshot of this version',
      default: false,
    },
  },
  async run({ args }) {
    const result = await runSnapshot(resolve(args.spec), resolve(args.dir ?? DEFAULT_SNAPSHOT_DIR), { force: args.force })
    console.log(result.written ? `Wrote ${result.file}` : `Kept ${result.file}; pass --force to overwrite it.`)
  },
})

const main = defineCommand({
  meta: { name: 'kawapress-openapi', description: 'Tools for @kawapress/plugin-openapi' },
  subCommands: { snapshot },
})

runMain(main)
