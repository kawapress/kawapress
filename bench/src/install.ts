import type { SiteKind } from './sites.ts'
import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { basename, join } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const require = createRequire(import.meta.url)

/**
 * The Vuesho release the benchmark compares against. It is not a workspace
 * dependency, because it needs Node 24 and its dependency tree would land in the
 * repository lockfile; bump it here when a new release should be measured.
 */
export const VUESHO_VERSION = '0.1.2'
/** The Node major Vuesho declares in its `engines` field. */
export const VUESHO_MIN_NODE_MAJOR = 24

/** Where the KawaPress under test comes from. */
export type KawapressSource
  = | { kind: 'local' }
    | { kind: 'npm', version: string }

export interface ToolInstall {
  kind: SiteKind
  /** Directory holding `package.json` and `node_modules`; the sites live below it. */
  dir: string
  /** The installed version of the generator package itself. */
  version: string
  /** Absolute path of the generator's CLI script. */
  bin: string
  /** What was installed, for the report, for example `npm vitepress@1.6.4`. */
  source: string
}

export interface InstallOptions {
  /** `bench/.sites`; every tool gets `<installRoot>/<kind>`. */
  installRoot: string
  kawapress: KawapressSource
  repoRoot: string
  log: (message: string) => void
}

/**
 * Installs every compared generator the way a user gets it: from npm, into a
 * directory of its own, with nothing linked from this workspace. KawaPress from
 * the checkout is packed with the release scripts first, so the benchmark runs
 * the exact files `pnpm release` would publish.
 */
export async function installTools(
  kinds: readonly SiteKind[],
  options: InstallOptions,
): Promise<Partial<Record<SiteKind, ToolInstall>>> {
  if (kinds.includes('vuesho'))
    assertNodeForVuesho()

  const installs: Partial<Record<SiteKind, ToolInstall>> = {}
  for (const kind of kinds) {
    const dir = join(options.installRoot, kind)
    await rm(dir, { recursive: true, force: true })
    await mkdir(dir, { recursive: true })
    const manifest = await toolManifest(kind, dir, options)
    await writeFile(join(dir, 'package.json'), `${JSON.stringify(manifest.packageJson, null, 2)}\n`)
    options.log(`installing ${manifest.source} into ${dir}`)
    await npm(['install', '--no-audit', '--no-fund', '--loglevel=error'], dir)
    installs[kind] = {
      kind,
      dir,
      version: readInstalledVersion(dir, kind),
      bin: resolveInstalledBin(dir, kind),
      source: manifest.source,
    }
  }
  return installs
}

export function assertNodeForVuesho(): void {
  const major = Number(process.versions.node.split('.')[0])
  if (major < VUESHO_MIN_NODE_MAJOR) {
    throw new Error(
      `Benchmark: Vuesho needs Node ${VUESHO_MIN_NODE_MAJOR} or newer, and every tool runs on the Node `
      + `that runs the benchmark (${process.version}), so they share one runtime. Run the benchmark `
      + `with Node ${VUESHO_MIN_NODE_MAJOR}+, or leave Vuesho out with \`--tools kawapress,vitepress\`.`,
    )
  }
}

interface ToolManifest {
  packageJson: Record<string, unknown>
  source: string
}

async function toolManifest(kind: SiteKind, dir: string, options: InstallOptions): Promise<ToolManifest> {
  const base = { name: `bench-${kind}-install`, private: true, type: 'module' }

  if (kind === 'vitepress') {
    // The workspace pins VitePress through the bench catalog; install that release.
    const version = readWorkspaceVersion('vitepress')
    return {
      packageJson: { ...base, dependencies: { vitepress: version } },
      source: `npm vitepress@${version}`,
    }
  }

  if (kind === 'vuesho') {
    // `vue` and `vite` are peer dependencies; the ranges are the ones `create-vuesho` writes.
    return {
      packageJson: {
        ...base,
        dependencies: { vuesho: VUESHO_VERSION, vue: '^3.5.0', vite: '^8.0.0' },
      },
      source: `npm vuesho@${VUESHO_VERSION}`,
    }
  }

  if (options.kawapress.kind === 'npm') {
    const { version } = options.kawapress
    return {
      packageJson: { ...base, dependencies: { kawapress: version } },
      source: `npm kawapress@${version}`,
    }
  }

  const tarballs = await packWorkspace(join(dir, 'tarballs'), options)
  const specOf = (name: string) => `file:./tarballs/${basename(tarballs.get(name)!)}`
  return {
    packageJson: {
      ...base,
      dependencies: { kawapress: specOf('kawapress') },
      // The packed `kawapress` depends on its preset and plugins by version; those
      // versions may not be on npm yet, so every one of them comes from its tarball.
      overrides: Object.fromEntries([...tarballs.keys()].map(name => [name, specOf(name)])),
    },
    source: 'tarballs packed from this checkout',
  }
}

interface ReleaseScripts {
  discoverPackages: () => Promise<unknown[]>
  copyReleaseWorkspace: (packages: unknown[]) => Promise<string>
  packAndValidate: (packages: unknown[], stagingDir: string) => Promise<{ name: string, path: string }[]>
  removeStagingDir: (stagingDir: string) => Promise<void>
}

/** Packs every public package with the release scripts and copies the tarballs into `outDir`. */
async function packWorkspace(outDir: string, options: InstallOptions): Promise<Map<string, string>> {
  options.log('packing the workspace packages with the release scripts')
  const load = (file: string) => import(pathToFileURL(join(options.repoRoot, 'scripts/release', file)).href)
  const { discoverPackages } = await load('packages.mjs')
  const { copyReleaseWorkspace, packAndValidate, removeStagingDir } = await load('pack.mjs')
  const scripts: ReleaseScripts = { discoverPackages, copyReleaseWorkspace, packAndValidate, removeStagingDir }

  const packages = await scripts.discoverPackages()
  const stagingDir = await scripts.copyReleaseWorkspace(packages)
  try {
    const packed = await scripts.packAndValidate(packages, stagingDir)
    await mkdir(outDir, { recursive: true })
    const tarballs = new Map<string, string>()
    for (const { name, path } of packed) {
      const target = join(outDir, basename(path))
      await copyFile(path, target)
      tarballs.set(name, target)
    }
    return tarballs
  }
  finally {
    await scripts.removeStagingDir(stagingDir)
  }
}

async function npm(args: string[], cwd: string): Promise<void> {
  try {
    await execFileAsync('npm', args, { cwd, maxBuffer: 64 * 1024 * 1024 })
  }
  catch (error) {
    const stderr = (error as { stderr?: string }).stderr ?? ''
    throw new Error(`Benchmark: \`npm ${args.join(' ')}\` failed in ${cwd}.\n${stderr.trim()}`)
  }
}

function readWorkspaceVersion(packageName: string): string {
  const manifestPath = require.resolve(`${packageName}/package.json`)
  return readManifest(manifestPath).version
}

function readInstalledVersion(dir: string, packageName: string): string {
  return readManifest(join(dir, 'node_modules', packageName, 'package.json')).version
}

function resolveInstalledBin(dir: string, packageName: string): string {
  const manifestPath = join(dir, 'node_modules', packageName, 'package.json')
  const manifest = readManifest(manifestPath)
  const bin = typeof manifest.bin === 'string' ? manifest.bin : manifest.bin?.[packageName]
  if (!bin) {
    throw new Error(
      `Benchmark: package \`${packageName}\` in ${manifestPath} declares no \`bin\` entry, so the benchmark cannot start it.`,
    )
  }
  return join(dir, 'node_modules', packageName, bin)
}

interface Manifest {
  version: string
  bin?: string | Record<string, string>
}

function readManifest(manifestPath: string): Manifest {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8')) as Partial<Manifest>
  if (!manifest.version)
    throw new Error(`Benchmark: ${manifestPath} has no version field, so the report cannot record it.`)
  return manifest as Manifest
}
