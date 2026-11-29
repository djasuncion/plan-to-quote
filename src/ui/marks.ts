import type { Source } from '../reading/schema.ts'
import type { EditQuote } from './quote.ts'

/** A key is "L1" for a line, "L1.size" for a field, "rush" or "note0". */
export type Mark = { key: string; label: string; source: Source }

const readable = (text: string) => text.replaceAll('_', ' ')

export function marksFor(quote: EditQuote): Mark[] {
  const marks: Mark[] = []
  for (const line of quote.lines) {
    const label = `${line.id} ${readable(line.product)}`
    line.sources.forEach((source) => marks.push({ key: line.id, label, source }))
    for (const [name, field] of Object.entries(line.fields)) {
      if (field.source && field.change !== 'edited') marks.push({ key: `${line.id}.${name}`, label: `${label}, ${name}`, source: field.source })
    }
  }
  if (quote.rush.source) marks.push({ key: 'rush', label: 'rush service', source: quote.rush.source })
  quote.notes.forEach((note, i) => marks.push({ key: `note${i}`, label: `note, ${note.category}`, source: note.source }))
  return marks
}

/** Selecting a line covers its fields. Selecting a field covers only that field. */
export const covers = (selected: string | null, key: string) =>
  selected !== null && (key === selected || key.startsWith(`${selected}.`))

export type Segment = { text: string; marks: Mark[] }

/** Splits text at every mark boundary, shortest (most specific) mark first. */
export function segments(text: string, marks: Mark[]): Segment[] {
  const spans = marks.flatMap((mark) => {
    if (!('quote' in mark.source)) return []
    const start = text.indexOf(mark.source.quote)
    return [{ mark, start, end: start + mark.source.quote.length }]
  })
  const cuts = [...new Set([0, text.length, ...spans.flatMap((s) => [s.start, s.end])])].sort((a, b) => a - b)
  return cuts.slice(1).map((end, i) => {
    const start = cuts[i]!
    const inside = spans.filter((s) => s.start <= start && s.end >= end).sort((a, b) => a.end - a.start - (b.end - b.start))
    return { text: text.slice(start, end), marks: inside.map((s) => s.mark) }
  })
}
