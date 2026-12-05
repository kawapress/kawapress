import type { IoriPageFont } from './fonts'

const loaded = new Set<string>()

/**
 * Keeps the font subsets of every page the reader has opened. Each page's
 * `<style>` leaves the head on navigation, which would drop the faces the
 * header and the shared characters already use; holding them as `FontFace`
 * objects keeps the text from flashing back to the fallback font.
 *
 * The faces are only registered, never loaded here: the browser fetches a
 * subset when a character needs it, so a system with PingFang and Songti
 * downloads none of them.
 */
export function keepPageFonts(fonts: readonly IoriPageFont[] | undefined): void {
  if (!fonts || typeof FontFace === 'undefined') {
    return
  }
  for (const font of fonts) {
    if (loaded.has(font.src)) {
      continue
    }
    loaded.add(font.src)
    const face = new FontFace(font.family, `url(${JSON.stringify(font.src)}) format("woff2")`, {
      display: 'swap',
      unicodeRange: font.unicodeRange,
    })
    document.fonts.add(face)
    face.loaded.catch(() => {
      loaded.delete(font.src)
      document.fonts.delete(face)
    })
  }
}
