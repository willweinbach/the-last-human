import {clamp} from '../../shared/site.ts'

type Measure = (words: string) => number

/** Group speech into two-line phrases. A name always consumes space on the
 * first line. Use a real font measurement when available. */
export function captionPages(line: string, width: number, tag: number, measure: Measure) {
  const words = line.trim().split(/\s+/).filter(Boolean)
  const pages: string[] = []
  let from = 0
  while (from < words.length) {
    let row = 0,
      lineText = '',
      end = from,
      pause = 0,
      sentence = 0
    for (; end < words.length; end++) {
      const word = words[end],
        add = lineText ? lineText + ' ' + word : word
      if (measure(add) > width - (row ? 0 : tag)) {
        if (row) break
        row = 1
        lineText = word
      } else lineText = add
      if (/[.?!…][”'"]?$/.test(word)) sentence = end + 1
      if (/[,—][”'"]?$/.test(word)) pause = end + 1
    }
    if (end < words.length) {
      if (sentence - from >= (end - from) * 0.45) end = sentence
      else if (pause - from >= (end - from) * (words.length - end < 3 ? 0.4 : 0.64)) end = pause
      else if (words.length - end < 3 && end - from >= 5) {
        // Keep the last instruction legible instead of flashing a single
        // word on its own. Only move words that fit alongside the ending.
        const start = Math.max(from + 3, words.length - 4)
        if (measure(words.slice(start).join(' ')) <= width) end = Math.min(end, start)
      }
    }
    pages.push(words.slice(from, end).join(' '))
    from = end
  }
  return pages
}

// A single unspaced transcription or identifier can be wider than a
// complete line. Break only those pages, without splitting a grapheme.
function fitPlanPage(page: string, width: number, measure: Measure) {
  if (!page.split(' ').some(word => measure(word) > width)) return page
  const rows: string[] = []
  let row = ''
  for (const {segment} of new Intl.Segmenter().segment(page)) {
    if (row && measure(row + segment) > width) {
      rows.push(row.trim())
      row = ''
    }
    row += segment
  }
  rows.push(row.trim())
  return rows
}

export class CaptionFlow {
  private box: HTMLElement
  private context = document.createElement('canvas').getContext('2d')
  private previous = ''
  private layout = ''
  private speaker = ''
  private metrics?: {measure: Measure; available: number; tag: number}
  private pages: string[] = []
  private started = 0
  constructor(el: HTMLElement) {
    this.box = el
  }
  current(name: string, line: string, t: number, live: boolean, size: number, position?: number) {
    if (!line) {
      this.previous = ''
      return ''
    }
    const panel = document.body.dataset.panel
    const touch = document.documentElement.hasAttribute('data-touch')
    const layout = `${name}-${innerWidth}-${innerHeight}-${panel}-${size}-${touch}`
    if (!this.metrics || this.layout !== layout || !this.previous) {
      const ctx = this.context
      const style = getComputedStyle(this.box)
      const em = parseFloat(style.fontSize) || 16
      const small = innerWidth <= 540 || innerWidth / innerHeight <= 0.8
      const area = panel
        ? 0.9
        : touch && innerHeight <= 500
          ? 0.55
          : small
            ? 0.91
            : touch
              ? 0.59
              : 0.67
      const limit = parseFloat(style.maxWidth) || Infinity
      const available = Math.max(8 * em, Math.min(limit, 42 * em, innerWidth * area) - 2 * em)
      const spacing = parseFloat(style.letterSpacing) || 0
      if (ctx) {
        ctx.font = `${style.fontWeight} ${em}px ${style.fontFamily}`
        if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`
      }
      const measure = (text: string) => {
        const width = ctx?.measureText(text).width ?? [...text].length * em * 0.6
        return ctx && 'letterSpacing' in ctx ? width : width + spacing * [...text].length
      }
      this.metrics = {measure, available, tag: measure(name) + em}
    }
    if (this.previous !== line || this.layout !== layout) {
      const {measure, available, tag} = this.metrics
      this.pages = captionPages(line, available, tag, measure)
      if (panel === 'map') this.pages = this.pages.flatMap(page => fitPlanPage(page, available, measure))
      // A panel, resize or text-size change reflows the current utterance.
      // The radio keeps playing, so keep the same position in the line.
      if (!this.previous || !line.startsWith(this.previous) || name !== this.speaker || t < this.started)
        this.started = t
      this.speaker = name
      this.previous = line
      this.layout = layout
    }
    if (live) return this.pages.at(-1) ?? line
    const duration = clamp(1.04 + line.length * 0.046, 2.85, 10.1)
    const elapsed = clamp((t - this.started) / duration)
    const offset = position ?? elapsed * line.length
    let sum = 0
    for (const page of this.pages) {
      sum += page.length
      if (panel !== 'map' || line[sum] === ' ') sum++
      if (offset < sum) return page
    }
    return this.pages.at(-1) ?? line
  }
}
