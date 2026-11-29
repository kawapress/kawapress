import type { ApiModel } from '../types'
import type { TranslationFile } from './files'
import type { TranslationReader } from './load'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadFixtureModel } from '../../fixtures/load-model'
import { isSourceLanguage, parseTranslationFile, serializeTranslationFile } from './files'
import { localizeForLanguage } from './load'
import { localizeModel } from './overlay'
import { describeCounts, stateOf } from './status'
import { syncTranslationFile } from './sync'
import { collectTexts, MODULE_KEY } from './texts'

let model: ApiModel

beforeAll(async () => {
  model = await loadFixtureModel()
})

function textsOf(symbol: string): Map<string, string> {
  return collectTexts(model.entries[0]).get(symbol)!
}

describe('collectTexts', () => {
  it('keys the module texts under $module, then the symbols sorted by name', () => {
    const texts = collectTexts(model.entries[0])
    expect([...texts.keys()].slice(0, 3)).toEqual([MODULE_KEY, 'Counter', 'Loader'])
    expect([...texts.get(MODULE_KEY)!.keys()]).toEqual([
      'entry.summary',
      'entry.description',
      'category.Creating',
      'category.Counting',
      'category.Loading',
    ])
  })

  it('names usage texts, parameters, nested fields and members', () => {
    const keys = [...textsOf('defineLoader').keys()]
    expect(keys).toEqual(expect.arrayContaining([
      'summary',
      'description',
      'usage.0.title',
      'usage.0.returns',
      'usage.0.example.0',
      'usage.0.param.loader',
      'usage.0.field.loader.name',
      'usage.0.field.loader.load',
      'usage.0.field.loader.load.context.root',
      'usage.0.field.loader.load.context.read',
      'usage.0.field.loader.settings.retries',
      'usage.1.title',
      'usage.1.summary',
      'usage.1.param.pattern',
    ]))
    expect([...textsOf('Thing').keys()]).toEqual(['summary', 'member.name', 'member.size', 'member.rename', 'member.rename:deprecated', 'member.remove'])
    expect([...textsOf('createThing').keys()]).toContain('usage.0.example.0')
  })

  it('skips empty texts', () => {
    expect([...textsOf('createThing').keys()]).not.toContain('usage.1.summary')
    expect(textsOf('Thing').has('member.id')).toBe(false)
  })
})

describe('translation state', () => {
  it('is translated only for a written text of the current English without a leftover previous', () => {
    expect(stateOf({ original: 'A', text: 'a' }, 'A')).toBe('translated')
    expect(stateOf({ original: 'A', text: '' }, 'A')).toBe('missing')
    expect(stateOf(undefined, 'A')).toBe('missing')
    expect(stateOf({ original: 'old', text: 'a' }, 'A')).toBe('stale')
    expect(stateOf({ original: 'A', text: 'a', previous: 'b' }, 'A')).toBe('stale')
    expect(stateOf({ original: 'A', text: '', previous: 'b' }, 'A')).toBe('stale')
  })

  it('describes the counts', () => {
    expect(describeCounts({ missing: 12, stale: 3 })).toBe('3 stale, 12 missing')
    expect(describeCounts({ missing: 1, stale: 0 })).toBe('1 missing')
    expect(describeCounts({ missing: 0, stale: 0 })).toBeUndefined()
  })

  it('treats English as the language of the source', () => {
    expect(isSourceLanguage('en')).toBe(true)
    expect(isSourceLanguage('en-US')).toBe(true)
    expect(isSourceLanguage(undefined)).toBe(true)
    expect(isSourceLanguage('zh-CN')).toBe(false)
  })
})

describe('localizeModel', () => {
  const symbolOf = (localized: ApiModel, name: string) => localized.entries[0].categories.flatMap(category => category.symbols).find(item => item.name === name)!

  function file(): TranslationFile {
    return {
      [MODULE_KEY]: {
        'entry.summary': { original: 'Fixture library for the reader tests.', text: '读者测试用的示例库。' },
        'category.Creating': { original: 'Creating', text: '创建' },
      },
      Thing: {
        'summary': { original: 'A thing.', text: '一个东西。' },
        // English changed since: stays English and counts as stale.
        'member.name': { original: 'Name of the old thing.', text: '旧东西的名字。' },
        'member.size': { original: 'Optional size.', text: '' },
      },
      defineLoader: {
        'usage.0.title': { original: 'Read local files', text: '读取本地文件' },
        'usage.0.field.loader.load.context.root': { original: 'Root folder of the site.', text: '站点根目录。' },
        'usage.0.field.loader.settings.retries': { original: 'Retries before giving up.', text: '放弃前的重试次数。' },
      },
    }
  }

  it('uses a translation whose original is the current English', () => {
    const { model: localized } = localizeModel(model, new Map([['fixture-lib', file()]]))

    expect(localized.entries[0].summary).toBe('读者测试用的示例库。')
    expect(localized.entries[0].categories[0].title).toBe('创建')
    expect(symbolOf(localized, 'Thing').summary).toBe('一个东西。')
    expect(symbolOf(localized, 'defineLoader').usages[0].title).toBe('读取本地文件')
    const [loader] = symbolOf(localized, 'defineLoader').usages[0].parameters
    expect(loader.fields![1].fields![0].summary).toBe('站点根目录。')
    expect(loader.fields![2].fields![0].summary).toBe('放弃前的重试次数。')
  })

  it('keeps the English of a stale or missing text', () => {
    const { model: localized } = localizeModel(model, new Map([['fixture-lib', file()]]))
    const thing = symbolOf(localized, 'Thing')
    expect(thing.members.find(member => member.name === 'name')?.summary).toBe('Name of the thing.')
    expect(thing.members.find(member => member.name === 'size')?.summary).toBe('Optional size.')
    expect(symbolOf(localized, 'Counter').summary).toBe('Counts things.')
  })

  it('counts the stale and missing texts of each module', () => {
    const { counts } = localizeModel(model, new Map([['fixture-lib', file()]]))
    const total = [...collectTexts(model.entries[0]).values()].reduce((sum, texts) => sum + texts.size, 0)
    expect(counts.get('fixture-lib')?.stale).toBe(1)
    expect(counts.get('fixture-lib')?.missing).toBe(total - 6 - 1)
  })

  it('leaves the model alone without a file', () => {
    const { model: localized, counts } = localizeModel(model, new Map())
    expect(symbolOf(localized, 'Thing').summary).toBe('A thing.')
    expect(counts.get('fixture-lib')?.stale).toBe(0)
  })
})

describe('localizeForLanguage', () => {
  const location = { folder: '/site/api-i18n', root: '/site' }
  function reader(files: Record<string, string>): TranslationReader {
    return {
      list: async (folder, lang) => Object.keys(files).filter(path => path.startsWith(`${folder}/${lang}/`)),
      read: async path => files[path],
    }
  }

  it('says nothing for a language without translation files, or for English', async () => {
    expect((await localizeForLanguage(model, 'zh-CN', location, reader({}))).warnings).toEqual([])
    expect((await localizeForLanguage(model, 'en', location, reader({}))).warnings).toEqual([])
    expect((await localizeForLanguage(model, undefined, location, reader({}))).model).toBe(model)
  })

  it('writes one line per module with texts still to do', async () => {
    const files = { '/site/api-i18n/zh-CN/fixture-lib.json': serializeTranslationFile({ Thing: { 'summary': { original: 'old', text: '旧' }, 'member.size': { original: 'Optional size.', text: '' } } }) }
    const { warnings } = await localizeForLanguage(model, 'zh-CN', location, reader(files))
    expect(warnings).toHaveLength(1)
    expect(warnings[0]).toMatch(/^api-i18n\/zh-CN\/fixture-lib\.json: 1 stale, \d+ missing$/)
  })

  it('reports a file that is not valid', async () => {
    const files = { '/site/api-i18n/zh-CN/fixture-lib.json': '{ nope' }
    await expect(localizeForLanguage(model, 'zh-CN', location, reader(files))).rejects.toThrow(/api-i18n\/zh-CN\/fixture-lib\.json is not valid JSON/)
    expect(() => parseTranslationFile('{"A":{"k":{"original":1,"text":""}}}', 'f.json')).toThrow(/needs string `original` and `text`/)
  })
})

describe('syncTranslationFile', () => {
  const entry = () => model.entries[0]

  it('creates the skeleton with empty texts, module first, symbols sorted, in source order', () => {
    const { file, added, removed, counts } = syncTranslationFile(entry(), undefined)
    expect(Object.keys(file).slice(0, 2)).toEqual([MODULE_KEY, 'Counter'])
    expect(file.Thing['member.size']).toEqual({ original: 'Optional size.', text: '' })
    expect(removed).toBe(0)
    expect(added).toBe(counts.missing)
    expect(counts.stale).toBe(0)
  })

  it('keeps what is translated and up to date', () => {
    const first = syncTranslationFile(entry(), undefined).file
    first.Thing.summary.text = '一个东西。'
    const { file, added, changed } = syncTranslationFile(entry(), first)
    expect(file.Thing.summary).toEqual({ original: 'A thing.', text: '一个东西。' })
    expect([added, changed]).toEqual([0, 0])
  })

  it('moves the old translation of changed English to previous, which stays stale until it is removed', () => {
    const first = syncTranslationFile(entry(), undefined).file
    first.Thing.summary = { original: 'An old thing.', text: '旧东西。' }
    const { file, changed, counts, pending } = syncTranslationFile(entry(), first)
    expect(file.Thing.summary).toEqual({ original: 'A thing.', text: '', previous: '旧东西。' })
    expect(changed).toBe(1)
    expect(counts.stale).toBe(1)
    expect(pending.stale).toEqual(['Thing summary'])

    // Writing the translation but leaving previous in place keeps it stale; removing previous finishes it.
    file.Thing.summary.text = '一个东西。'
    expect(syncTranslationFile(entry(), file).counts.stale).toBe(1)
    delete file.Thing.summary.previous
    expect(syncTranslationFile(entry(), file).counts.stale).toBe(0)
  })

  it('keeps the earlier previous when English changes again before it was translated', () => {
    const first = syncTranslationFile(entry(), undefined).file
    first.Thing.summary = { original: 'Even older.', text: '', previous: '最早的翻译' }
    expect(syncTranslationFile(entry(), first).file.Thing.summary.previous).toBe('最早的翻译')
  })

  it('removes keys and symbols that are gone', () => {
    const first = syncTranslationFile(entry(), undefined).file
    first.Thing.gone = { original: 'x', text: 'y' }
    first.Vanished = { summary: { original: 'x', text: 'y' }, other: { original: 'x', text: 'y' } }
    const { file, removed } = syncTranslationFile(entry(), first)
    expect(file.Thing.gone).toBeUndefined()
    expect(file.Vanished).toBeUndefined()
    expect(removed).toBe(3)
  })

  it('writes two-space JSON with a trailing newline and a stable order', () => {
    const { file } = syncTranslationFile(entry(), undefined)
    const text = serializeTranslationFile(file)
    expect(text.startsWith('{\n  "$module": {\n    "entry.summary": {\n      "original": "Fixture library for the reader tests.",\n      "text": ""\n    }')).toBe(true)
    expect(text.endsWith('}\n')).toBe(true)
    expect(serializeTranslationFile(syncTranslationFile(entry(), parseTranslationFile(text, 'f.json')).file)).toBe(text)
  })
})
