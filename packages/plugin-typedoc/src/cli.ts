import { resolve } from 'node:path'
import process from 'node:process'
import { defineCommand, runMain } from 'citty'
import { runSkill, runSnapshot } from './commands'
import { loadTypedocPlugin } from './load-plugin'

const rootArg = {
  root: {
    type: 'string',
    description: 'Site root with kawapress.config.ts (default: the current directory)',
  },
} as const

const snapshot = defineCommand({
  meta: { name: 'snapshot', description: 'Write the API snapshot of the current package versions' },
  args: {
    ...rootArg,
    force: {
      type: 'boolean',
      description: 'Overwrite a snapshot that exists for the version',
      default: false,
    },
  },
  async run({ args }) {
    const handle = await loadTypedocPlugin(resolve(args.root ?? process.cwd()))
    const result = await runSnapshot(handle, { force: args.force })
    for (const file of result.written) {
      console.log(`Wrote ${file}`)
    }
    for (const file of result.skipped) {
      console.log(`Kept ${file}; pass --force to overwrite it.`)
    }
  },
})

const skill = defineCommand({
  meta: { name: 'skill', description: 'Write the Agent Skill files into a folder' },
  args: {
    ...rootArg,
    out: {
      type: 'string',
      description: 'Folder to write SKILL.md and references/ into',
      required: true,
    },
  },
  async run({ args }) {
    const handle = await loadTypedocPlugin(resolve(args.root ?? process.cwd()))
    const out = resolve(args.out)
    for (const file of await runSkill(handle, out)) {
      console.log(`Wrote ${resolve(out, file)}`)
    }
  },
})

const main = defineCommand({
  meta: {
    name: 'kawapress-typedoc',
    description: 'API snapshots and Agent Skill output of @kawapress/plugin-typedoc.',
  },
  subCommands: { snapshot, skill },
})

runMain(main)
