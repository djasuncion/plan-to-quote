import { CATALOG, isValid, type Fields, type Product, type Value } from '../pricing/catalog.ts'
import { isSizeField } from './check.ts'
import type { ReadRun, Request, Source } from './schema.ts'

export type DraftField = {
  value: Value | null
  source: Source | null
  question: string | null
  suggested: Value | null
}
export type DraftLine = { id: string; product: Product; sources: Source[]; fields: Record<string, DraftField> }
export type Draft = {
  lines: DraftLine[]
  rush: { value: boolean; source: Source | null }
  notes: ReadRun['notes']
}

export const SIZE_QUESTION = 'Please confirm this size. It was read from an image.'

/** Turns an accepted run into a draft quote. Sizes on image requests always become questions. */
export function toDraft(run: ReadRun, request: Request): Draft {
  return {
    rush: run.rush,
    notes: run.notes,
    lines: run.lines.map((line) => ({
      id: line.id,
      product: line.product,
      sources: line.sources,
      fields: Object.fromEntries(
        line.fields.map((field) => {
          const { name, ...rest } = field
          const spec = CATALOG[line.product][name]!
          const suggested = rest.suggested !== null && isValid(spec, rest.suggested) ? rest.suggested : null
          const forced = request.kind !== 'message' && isSizeField(line.product, name) && rest.value !== null
          const draft: DraftField = forced
            ? { value: null, source: rest.source, question: SIZE_QUESTION, suggested: rest.value }
            : { ...rest, suggested }
          return [name, draft]
        }),
      ),
    })),
  }
}

export const lineFields = (line: DraftLine): Fields =>
  Object.fromEntries(Object.entries(line.fields).map(([name, field]) => [name, field.value]))

/** Image sizes the AI left unasked, before toDraft corrected them. */
export function unaskedImageSizes(run: ReadRun, request: Request): number {
  if (request.kind === 'message') return 0
  return run.lines.flatMap((line) =>
    line.fields.filter((field) => isSizeField(line.product, field.name) && field.value !== null),
  ).length
}
