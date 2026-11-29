import { resolve } from 'node:path'
import process from 'node:process'
import { defineCommand, runMain } from 'citty'
import { runSkill, runSnapshot } from './commands'
import { loadTypedocPlugin } from './load-plugin'
import { describeResult, runTranslations } from './translations'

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

const translations = defineCommand({
  meta: { name: 'translations', description: 'Create or update the translation files of the JSDoc text' },
  args: {
    ...rootArg,
    locale: {
      type: 'string',
      description: 'Only this language or locale key (default: every locale that needs translations)',
    },
    check: {
      type: 'boolean',
      description: 'Write nothing; exit with an error when a text is missing or stale',
      default: false,
    },
    list: {
      type: 'boolean',
      description: 'Print the keys that are missing or stale',
      default: false,
    },
  },
  async run({ args }) {
    const handle = await loadTypedocPlugin(resolve(args.root ?? process.cwd()))
    const results = await runTranslations(handle, { check: args.check, ...(args.locale ? { locale: args.locale } : {}) })
    for (const result of results) {
      const verb = args.check ? 'Checked' : result.written ? 'Wrote' : 'Kept'
      console.log(`${verb} ${result.file}: ${describeResult(result)}`)
      if (args.list) {
        for (const key of result.pending.stale) {
          console.log(`  stale   ${key}`)
        }
        for (const key of result.pending.missing) {
          console.log(`  missing ${key}`)
        }
      }
    }
    if (args.check && results.some(result => result.missing > 0 || result.stale > 0)) {
      process.exitCode = 1
    }
  },
})

const main = defineCommand({
  meta: {
    name: 'kawapress-typedoc',
    description: 'API snapshots, Agent Skill output and translations of @kawapress/plugin-typedoc.',
  },
  subCommands: { snapshot, skill, translations },
})

runMain(main)
