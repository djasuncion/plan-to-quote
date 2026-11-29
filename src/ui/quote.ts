import { CATALOG, type Product, type Value } from '../pricing/catalog.ts'
import type { Draft, DraftField, DraftLine } from '../reading/draft.ts'

export type Change = 'asked' | 'edited' | null
export type EditField = DraftField & { change: Change }
export type EditLine = Omit<DraftLine, 'fields'> & { fields: Record<string, EditField>; added: boolean }
export type EditQuote = { lines: EditLine[]; rush: Draft['rush'] & { changed: boolean }; notes: Draft['notes']; nextId: number }

export type Action =
  | { type: 'reset'; draft: Draft }
  | { type: 'set'; line: string; field: string; value: Value | null }
  | { type: 'add'; product: Product }
  | { type: 'remove'; line: string }
  | { type: 'rush'; value: boolean }

export const fromDraft = (draft: Draft): EditQuote => ({
  lines: draft.lines.map((line) => ({
    ...line,
    added: false,
    fields: Object.fromEntries(Object.entries(line.fields).map(([name, field]) => [name, { ...field, change: null }])),
  })),
  rush: { ...draft.rush, changed: false },
  notes: draft.notes,
  nextId: 1,
})

const emptyField = (product: Product, name: string): EditField => {
  const spec = CATALOG[product][name]!
  const first = spec.kind === 'choice' ? spec.options[0]! : spec.min
  return { value: first, source: null, question: null, suggested: null, change: null }
}

export function reduce(quote: EditQuote, action: Action): EditQuote {
  switch (action.type) {
    case 'reset':
      return fromDraft(action.draft)
    case 'set':
      return {
        ...quote,
        lines: quote.lines.map((line) => {
          if (line.id !== action.line) return line
          const field = line.fields[action.field]!
          const change: Change = line.added ? null : field.question ? 'asked' : 'edited'
          return { ...line, fields: { ...line.fields, [action.field]: { ...field, value: action.value, change } } }
        }),
      }
    case 'add': {
      const names = Object.keys(CATALOG[action.product])
      const fields = Object.fromEntries(names.map((name) => [name, emptyField(action.product, name)]))
      const line: EditLine = { id: `N${quote.nextId}`, product: action.product, sources: [], fields, added: true }
      return { ...quote, lines: [...quote.lines, line], nextId: quote.nextId + 1 }
    }
    case 'remove':
      return { ...quote, lines: quote.lines.filter((line) => line.id !== action.line) }
    case 'rush':
      return { ...quote, rush: { ...quote.rush, value: action.value, changed: true } }
  }
}
