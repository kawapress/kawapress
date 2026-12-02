/**
 * Compiles the TypeScript sources of a staged package into JavaScript next to them.
 *
 * The workspace runs the `.ts` sources: Jiti loads the CLIs and Vite loads the site
 * config and everything the browser needs. A published package ships the sources and,
 * beside every `.ts` module, a `.js` twin with the same exports, so Node imports the
 * CLI and the Generator Plugins directly instead of transpiling them on every start.
 * Vue SFCs and CSS stay source: the site's Vite compiles them, as before.
 *
 * The twins sit next to their sources on purpose. Paths a module computes from
 * `import.meta.url` (a `.vue` file, the browser entry) keep pointing where they did,
 * and Vite, which tries `.js` before `.ts` for an import without extension, loads one
 * copy of each module whether a `.vue` file or a compiled module imports it.
 */

import { existsSync } from 'node:fs'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve } from 'node:path'
import ts from 'typescript'

import { testFilePattern } from './constants.mjs'

/** Directories below a package that never hold published modules. */
const skippedDirectories = new Set(['node_modules', 'fixtures', 'testing', '__tests__', 'test', 'tests'])

/** Extensions an import already names; only extensionless TypeScript imports are rewritten. */
const keptExtensionPattern = /\.(?:[cm]?js|json|vue|css|scss|svg|png|jpe?g|gif|webp|wasm|txt|md)$/i

const compilerOptions = {
  module: ts.ModuleKind.ESNext,
  target: ts.ScriptTarget.ES2023,
  // The same per-file view Vite's transform has, so a module compiles the way the
  // workspace already runs it.
  isolatedModules: true,
  verbatimModuleSyntax: false,
  useDefineForClassFields: true,
  removeComments: false,
  sourceMap: false,
}

/** Every `.ts` module of a package that ships, as absolute paths. */
export async function findCompilableModules(packageDir) {
  const modules = []
  async function walk(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name)
      if (entry.isDirectory()) {
        if (!skippedDirectories.has(entry.name))
          await walk(path)
        continue
      }
      const relativePath = relative(packageDir, path).replaceAll('\\', '/')
      if (
        entry.isFile()
        && entry.name.endsWith('.ts')
        && !entry.name.endsWith('.d.ts')
        && !testFilePattern.test(relativePath)
      ) {
        modules.push(path)
      }
    }
  }
  await walk(join(packageDir, 'src'))
  return modules.sort()
}

/**
 * The specifier a compiled module needs for `specifier`, imported from `file`:
 * `./a` becomes `./a.js` or `./a/index.js`. Bare and already explicit specifiers stay.
 */
export function resolveCompiledSpecifier(specifier, file) {
  if (!specifier.startsWith('./') && !specifier.startsWith('../'))
    return specifier
  if (keptExtensionPattern.test(specifier))
    return specifier

  const base = resolve(dirname(file), specifier)
  if (existsSync(`${base}.ts`))
    return `${specifier}.js`
  if (existsSync(join(base, 'index.ts')))
    return `${specifier.replace(/\/$/, '')}/index.js`
  if (specifier.endsWith('.ts') && existsSync(base))
    return `${specifier.slice(0, -'.ts'.length)}.js`
  throw new Error(
    `Cannot compile ${file}: the import ${JSON.stringify(specifier)} names no TypeScript module. `
    + 'Name the file with its extension, or import a module next to it.',
  )
}

function createSpecifierTransformer(file) {
  return (context) => {
    const { factory } = context
    const rewrite = node => factory.createStringLiteral(resolveCompiledSpecifier(node.text, file))

    const visit = (node) => {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
        return factory.updateImportDeclaration(
          node,
          node.modifiers,
          node.importClause,
          rewrite(node.moduleSpecifier),
          node.attributes,
        )
      }
      if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        return factory.updateExportDeclaration(
          node,
          node.modifiers,
          node.isTypeOnly,
          node.exportClause,
          rewrite(node.moduleSpecifier),
          node.attributes,
        )
      }
      if (
        ts.isCallExpression(node)
        && node.expression.kind === ts.SyntaxKind.ImportKeyword
        && node.arguments.length > 0
        && ts.isStringLiteralLike(node.arguments[0])
      ) {
        return factory.updateCallExpression(node, node.expression, node.typeArguments, [
          rewrite(node.arguments[0]),
          ...node.arguments.slice(1),
        ])
      }
      return ts.visitEachChild(node, visit, context)
    }
    return sourceFile => ts.visitNode(sourceFile, visit)
  }
}

/** Compiles one module and returns its JavaScript. */
export function compileModule(source, file) {
  const result = ts.transpileModule(source, {
    compilerOptions,
    fileName: file,
    reportDiagnostics: true,
    transformers: { after: [createSpecifierTransformer(file)] },
  })
  const errors = (result.diagnostics ?? []).filter(d => d.category === ts.DiagnosticCategory.Error)
  if (errors.length > 0) {
    const message = ts.formatDiagnostics(errors, {
      getCanonicalFileName: name => name,
      getCurrentDirectory: () => dirname(file),
      getNewLine: () => '\n',
    })
    throw new Error(`Cannot compile ${file}:\n${message}`)
  }
  return result.outputText
}

/**
 * Points every export condition except `types` at the compiled twin of its `.ts`
 * target. `types` keeps the source, which TypeScript reads as it always did.
 */
export function compileExportTargets(exportsField, hasTwin) {
  if (typeof exportsField === 'string')
    return exportsField.endsWith('.ts') && hasTwin(exportsField) ? `${exportsField.slice(0, -3)}.js` : exportsField
  if (!exportsField || typeof exportsField !== 'object')
    return exportsField
  return Object.fromEntries(Object.entries(exportsField).map(([key, value]) => [
    key,
    key === 'types' ? value : compileExportTargets(value, hasTwin),
  ]))
}

/** Writes the `.js` twins of a staged package and points its manifest at them. */
export async function compileStagedPackage(packageDir) {
  const modules = await findCompilableModules(packageDir)
  for (const file of modules) {
    const output = compileModule(await readFile(file, 'utf8'), file)
    await writeFile(`${file.slice(0, -'.ts'.length)}.js`, output)
  }

  const manifestPath = join(packageDir, 'package.json')
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  if (manifest.exports) {
    manifest.exports = compileExportTargets(
      manifest.exports,
      target => existsSync(join(packageDir, `${target.slice(0, -'.ts'.length)}.js`)),
    )
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
  }
  return modules.length
}
