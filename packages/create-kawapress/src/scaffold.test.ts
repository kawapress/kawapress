import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { assertEmptyTargetDirectory, writeProject } from './scaffold'

let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'create-kawapress-'))
})

afterEach(async () => {
  await rm(root, { force: true, recursive: true })
})

describe('assertEmptyTargetDirectory', () => {
  it('accepts a directory that does not exist yet', async () => {
    await expect(assertEmptyTargetDirectory(join(root, 'missing'))).resolves.toBeUndefined()
  })

  it('accepts an empty directory', async () => {
    await expect(assertEmptyTargetDirectory(root)).resolves.toBeUndefined()
  })

  it('accepts a directory that only contains .git', async () => {
    await mkdir(join(root, '.git'))

    await expect(assertEmptyTargetDirectory(root)).resolves.toBeUndefined()
  })

  it('refuses a directory that contains .git alongside existing project files', async () => {
    await mkdir(join(root, '.git'))
    await writeFile(join(root, 'README.md'), '# Existing')

    await expect(assertEmptyTargetDirectory(root)).rejects.toThrow(
      `Cannot create a project in ${root}: the directory is not empty.\n`
      + 'Remove or move these entries first: README.md\n'
      + 'Or choose a directory that does not exist yet.',
    )
  })

  it('lists the entries that block the target directory', async () => {
    await writeFile(join(root, 'notes.txt'), 'hello')
    await mkdir(join(root, 'src'))

    await expect(assertEmptyTargetDirectory(root)).rejects.toThrow(
      `Cannot create a project in ${root}: the directory is not empty.\n`
      + 'Remove or move these entries first: notes.txt, src\n'
      + 'Or choose a directory that does not exist yet.',
    )
  })
})

describe('writeProject', () => {
  it('writes every planned file with rendered content', async () => {
    const directory = join(root, 'my-site')

    const written = await writeProject({
      directory,
      projectName: 'my-site',
      title: 'My Docs',
      kawapressVersion: '0.0.1',
      language: 'en',
      secondLanguage: 'zh-CN',
    })

    expect(written).toEqual([
      '.gitignore',
      'package.json',
      'kawapress.config.ts',
      'index.md',
      'guide/getting-started.md',
      'zh/index.md',
      'zh/guide/getting-started.md',
    ])
    expect(JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'))).toMatchObject({
      name: 'my-site',
      private: true,
      type: 'module',
      devDependencies: { kawapress: '^0.0.1' },
    })
    expect(await readFile(join(directory, 'kawapress.config.ts'), 'utf8')).toContain(
      'title: "My Docs",',
    )
    expect(await readFile(join(directory, 'zh/guide/getting-started.md'), 'utf8')).toContain(
      '[回到首页](/zh/)',
    )
  })

  it('writes an iori blog with @kawapress/preset-iori, config, and a dated post', async () => {
    const directory = join(root, 'my-blog')

    const written = await writeProject({
      directory,
      projectName: 'my-blog',
      title: '小川的博客',
      preset: 'iori',
      kawapressVersion: '0.10.9',
      ioriVersion: '0.5.2',
      language: 'zh-CN',
      secondLanguage: 'none',
    })

    expect(written).toEqual([
      '.gitignore',
      'package.json',
      'kawapress.config.ts',
      'index.md',
      'about.md',
      'posts/hello-kawapress.md',
    ])
    expect(JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'))).toMatchObject({
      name: 'my-blog',
      private: true,
      type: 'module',
      devDependencies: {
        '@kawapress/preset-iori': '^0.5.2',
        'kawapress': '^0.10.9',
      },
    })
    const config = await readFile(join(directory, 'kawapress.config.ts'), 'utf8')
    expect(config).toContain('import { iori } from \'@kawapress/preset-iori\'')
    expect(config).toContain('lang: \'zh-CN\'')
    expect(config).toContain('link: \'/posts/\'')
    expect(config).toContain('link: \'/about\'')

    const post = await readFile(join(directory, 'posts/hello-kawapress.md'), 'utf8')
    expect(post).toContain('date: "2026-12-20"')
  })

  it('scaffolds into an initialized git repository that only contains .git', async () => {
    const directory = join(root, 'git-repo')
    await mkdir(join(directory, '.git'), { recursive: true })
    await writeFile(join(directory, '.git', 'HEAD'), 'ref: refs/heads/main\n')

    await writeProject({
      directory,
      projectName: 'git-repo',
      title: 'Git Repo',
      kawapressVersion: '0.0.1',
      language: 'en',
      secondLanguage: 'none',
    })

    expect(existsSync(join(directory, '.git', 'HEAD'))).toBe(true)
    expect(existsSync(join(directory, 'kawapress.config.ts'))).toBe(true)
  })

  it('creates the target directory when it does not exist', async () => {
    const directory = join(root, 'nested', 'my-site')

    await writeProject({
      directory,
      projectName: 'my-site',
      title: 'My Docs',
      kawapressVersion: '0.0.1',
      language: 'en',
      secondLanguage: 'none',
    })

    expect(await readFile(join(directory, '.gitignore'), 'utf8')).toBe(
      'node_modules\ndist\n.DS_Store\n',
    )
  })

  it('does not write anything into a directory with existing content', async () => {
    const directory = join(root, 'my-site')
    await mkdir(directory)
    await writeFile(join(directory, 'index.md'), '# Existing')

    await expect(writeProject({
      directory,
      projectName: 'my-site',
      title: 'My Docs',
      kawapressVersion: '0.0.1',
      language: 'en',
      secondLanguage: 'none',
    })).rejects.toThrow('the directory is not empty')

    expect(await readFile(join(directory, 'index.md'), 'utf8')).toBe('# Existing')
  })
})
