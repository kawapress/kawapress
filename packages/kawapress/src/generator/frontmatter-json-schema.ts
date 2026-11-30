import type { FrontmatterRules } from '../core/frontmatter-schema'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { createEditorJsonSchema } from '../core/frontmatter-schema'

/** Where the editor schema is written, relative to the site root. */
export const FRONTMATTER_JSON_SCHEMA_PATH = 'node_modules/.kawapress/frontmatter.schema.json'

/**
 * Writes the JSON Schema of the site's frontmatter for editors. The file is
 * only rewritten when its content changes, so an editor watching it does not
 * reload on every start.
 */
export async function writeFrontmatterJsonSchema(
  root: string,
  rules: FrontmatterRules,
): Promise<string> {
  const path = join(root, FRONTMATTER_JSON_SCHEMA_PATH)
  const content = `${JSON.stringify(createEditorJsonSchema(rules.entries), null, 2)}\n`
  const previous = await readFile(path, 'utf8').catch(() => undefined)
  if (previous !== content) {
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, content)
  }
  return path
}
