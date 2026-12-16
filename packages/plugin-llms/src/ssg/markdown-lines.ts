export interface MarkdownLine {
  line: string
  /** Whether the line belongs to a fenced code block, its fences included. */
  code: boolean
}

/** Splits Markdown into lines and marks the lines of fenced code blocks. */
export function* markdownLines(markdown: string): Generator<MarkdownLine> {
  let fence: { character: string, length: number } | undefined

  for (const line of markdown.split('\n')) {
    if (fence) {
      if (isClosingFence(line, fence)) {
        fence = undefined
      }
      yield { line, code: true }
      continue
    }

    const opening = line.match(/^\s*(`{3,}|~{3,})/)
    if (opening) {
      fence = {
        character: opening[1][0],
        length: opening[1].length,
      }
      yield { line, code: true }
      continue
    }

    yield { line, code: false }
  }
}

function isClosingFence(
  line: string,
  fence: { character: string, length: number },
): boolean {
  const value = line.trim()
  return value.length >= fence.length
    && [...value].every(character => character === fence.character)
}
