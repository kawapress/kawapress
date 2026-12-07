import type { SitePage } from 'kawapress/generator'
import type { Buffer } from 'node:buffer'
import type { Plugin } from 'vite'
import { readFile, writeFile } from 'node:fs/promises'

export const COVER_POSITION_ENDPOINT = '/__kawapress/iori-cover-position'

const POSITION_RE = /^center\s+(\d{1,3})%$/

/**
 * Updates or inserts `cover.position` inside a Markdown file's YAML frontmatter
 * without disturbing the rest of the file. Returns `null` if no `cover` key exists.
 */
export function updateCoverPositionInSource(source: string, position: string): string | null {
  const fmMatch = source.match(/^---(\r?\n)([\s\S]*?)\r?\n---(?=\r?\n|$)/)
  if (!fmMatch) {
    return null
  }
  const eol = fmMatch[1]
  const fmBody = fmMatch[2]
  const lines = fmBody.split(/\r?\n/)

  const coverIndex = lines.findIndex(line => /^cover\s*:/.test(line))
  if (coverIndex === -1) {
    return null
  }

  const coverLine = lines[coverIndex]
  const inlineValue = coverLine.replace(/^cover\s*:\s*/, '').trim()

  if (inlineValue.length > 0) {
    // Convert `cover: /path/to/img.jpg` into object form with `src` and `position`.
    lines.splice(coverIndex, 1, 'cover:', `  src: ${inlineValue}`, `  position: ${position}`)
  }
  else {
    // Find indented child lines belonging to `cover:`.
    let end = coverIndex + 1
    let indent = '  '
    let positionIndex = -1
    while (end < lines.length) {
      const line = lines[end]
      if (line.trim() === '') {
        end++
        continue
      }
      const indentMatch = line.match(/^(\s+)/)
      if (!indentMatch) {
        break
      }
      if (end === coverIndex + 1) {
        indent = indentMatch[1]
      }
      if (new RegExp(`^${indent}position\\s*:`).test(line)) {
        positionIndex = end
      }
      end++
    }
    if (positionIndex !== -1) {
      lines[positionIndex] = `${indent}position: ${position}`
    }
    else {
      lines.splice(coverIndex + 1, 0, `${indent}position: ${position}`)
    }
  }

  const updatedFm = `---${eol}${lines.join(eol)}${eol}---`
  return updatedFm + source.slice(fmMatch[0].length)
}

function normalizePath(path: string): string {
  const trimmed = path.trim().replace(/\/+$/, '')
  return trimmed === '' ? '/' : trimmed
}

export interface IoriCoverDevPluginOptions {
  listPages: () => Promise<SitePage[]>
}

/**
 * Dev-only Vite middleware that persists dragged cover `object-position`
 * back into the page's Markdown frontmatter.
 */
export function ioriCoverDevPlugin(options: IoriCoverDevPluginOptions): Plugin {
  return {
    name: 'kawapress:iori-cover-dev',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(COVER_POSITION_ENDPOINT, (req, res, next) => {
        if (req.method !== 'POST') {
          next()
          return
        }
        let body = ''
        req.on('data', (chunk: Buffer | string) => {
          body += typeof chunk === 'string' ? chunk : chunk.toString('utf8')
        })
        req.on('end', () => {
          void (async () => {
            try {
              const parsed = JSON.parse(body) as { path?: string, position?: string }
              const rawPath = typeof parsed.path === 'string' ? parsed.path : ''
              const position = typeof parsed.position === 'string' ? parsed.position.trim() : ''
              const posMatch = position.match(POSITION_RE)
              if (!rawPath || !posMatch) {
                res.statusCode = 400
                res.end(JSON.stringify({ error: 'Invalid path or position' }))
                return
              }
              const pct = Math.max(0, Math.min(100, Number(posMatch[1])))
              const normalizedPosition = `center ${pct}%`
              const targetPath = normalizePath(rawPath)

              const pages = await options.listPages()
              const match = pages.find(page =>
                page.file && normalizePath(page.routePath) === targetPath,
              )
              if (!match?.file) {
                res.statusCode = 404
                res.end(JSON.stringify({ error: 'Page source file not found' }))
                return
              }

              const source = await readFile(match.file, 'utf8')
              const updated = updateCoverPositionInSource(source, normalizedPosition)
              if (updated === null) {
                res.statusCode = 400
                res.end(JSON.stringify({ error: 'No cover frontmatter key found in file' }))
                return
              }

              await writeFile(match.file, updated, 'utf8')
              res.statusCode = 200
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ ok: true, position: normalizedPosition }))
            }
            catch (error: unknown) {
              res.statusCode = 500
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }))
            }
          })()
        })
      })
    },
  }
}
