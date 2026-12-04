import 'katex/dist/katex.min.css?kawa-katex'
import './katex.css'

/**
 * Page component that carries the KaTeX styles. The Markdown plugin adds it
 * once to each page with math, so the stylesheet and fonts land in that page's
 * chunk and pages without math never load them. It renders nothing.
 */
export default function KawaKatexStyles(): null {
  return null
}
