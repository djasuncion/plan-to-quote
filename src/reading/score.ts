import { z } from 'zod'
import { PRODUCTS, type Fields, type Value } from '../pricing/catalog.ts'
import { priceQuote } from '../pricing/price.ts'
import { checkRun, countQuote, isSizeField, priceKeys } from './check.ts'
import { lineFields, toDraft, unaskedImageSizes, type DraftLine } from './draft.ts'
import { NOTE_CATEGORIES, type Request, type SavedRun, type Source } from './schema.ts'

const value = z.union([z.string(), z.number(), z.boolean()])
export const expected = z.strictObject({
  id: z.string(),
  lines: z.array(z.strictObject({ id: z.string(), product: z.enum(PRODUCTS), fields: z.record(z.string(), value) })),
  questions: z.array(
    z.strictObject({ line: z.string(), field: z.string(), kind: z.enum(['ambiguity', 'image_size']), answer: value }),
  ),
  rush: z.boolean(),
  notes: z.array(z.enum(NOTE_CATEGORIES)),
  totalCents: z.number().int(),
})
export type Expected = z.infer<typeof expected>

export type RequestScore = {
  id: string
  failed: boolean
  correct: boolean
  planted: number
  asked: number
  missed: string[]
  priceFields: number
  quotes: number
  quotesFound: number
  unaskedSizesPriced: number
  unaskedSizesRaw: number
  extraQuestions: string[]
  problems: string[]
}

type ExpectedLine = Expected['lines'][number]

const sameFields = (run: Fields, line: ExpectedLine) =>
  Object.entries(line.fields).filter(([name, want]) => run[name] === want).length

/** One-to-one by product, with the most equal fields overall. */
export function matchLines(run: DraftLine[], wanted: ExpectedLine[]): Map<string, DraftLine> {
  let best: { score: number; pairs: [string, DraftLine][] } = { score: -1, pairs: [] }
  const walk = (index: number, used: Set<DraftLine>, score: number, pairs: [string, DraftLine][]) => {
    if (index === wanted.length) {
      if (score > best.score) best = { score, pairs }
      return
    }
    const line = wanted[index]!
    for (const candidate of run) {
      if (used.has(candidate) || candidate.product !== line.product) continue
      const gain = 100 + sameFields(lineFields(candidate), line)
      walk(index + 1, new Set([...used, candidate]), score + gain, [...pairs, [line.id, candidate]])
    }
    walk(index + 1, used, score, pairs)
  }
  walk(0, new Set(), 0, [])
  return new Map(best.pairs)
}

const unique = (items: string[]) => [...new Set(items)].sort().join()

export function scoreRequest(request: Request, want: Expected, saved: SavedRun): RequestScore {
  const planted = want.questions.filter((q) => q.kind === 'ambiguity')
  const result: RequestScore = {
    id: want.id,
    failed: true,
    correct: false,
    planted: planted.length,
    asked: 0,
    missed: planted.map((q) => `${q.line}.${q.field}`),
    priceFields: saved.attempts.flatMap((attempt) => priceKeys(attempt.output)).length,
    quotes: 0,
    quotesFound: 0,
    unaskedSizesPriced: 0,
    unaskedSizesRaw: 0,
    extraQuestions: [],
    problems: [],
  }
  const checked = checkRun(saved.attempts.at(-1)!.output, request)
  if ('errors' in checked) return { ...result, problems: checked.errors }

  const { run } = checked
  result.failed = false
  const sources: (Source | null)[] = [
    ...run.lines.flatMap((line) => [...line.sources, ...line.fields.map((field) => field.source)]),
    run.rush.source,
    ...run.notes.map((note) => note.source),
  ]
  const quotes = sources.flatMap((source) => (source && 'quote' in source ? [source.quote] : []))
  result.quotes = quotes.length
  result.quotesFound = quotes.filter((quote) => countQuote(request.text, quote) === 1).length

  const draft = toDraft(run, request)
  result.unaskedSizesRaw = unaskedImageSizes(run, request)
  if (request.kind !== 'message') {
    result.unaskedSizesPriced = draft.lines.flatMap((line) =>
      Object.entries(line.fields).filter(([name, f]) => isSizeField(line.product, name) && f.value !== null),
    ).length
  }

  const matched = matchLines(draft.lines, want.lines)
  const isOpen = (line: string, field: string) => matched.get(line)?.fields[field]?.value === null
  result.missed = planted.filter((q) => !isOpen(q.line, q.field)).map((q) => `${q.line}.${q.field}`)
  result.asked = planted.length - result.missed.length

  const answers = new Map<string, Value>(want.questions.map((q) => [`${q.line}.${q.field}`, q.answer]))
  const idOf = new Map([...matched].map(([id, line]) => [line, id]))
  const answered = draft.lines.map((line) => {
    const fields = lineFields(line)
    for (const name of Object.keys(fields)) {
      if (fields[name] !== null) continue
      const key = `${idOf.get(line) ?? `unmatched ${line.id}`}.${name}`
      const answer = answers.get(key)
      if (answer === undefined) result.extraQuestions.push(key)
      else fields[name] = answer
    }
    return { line, fields }
  })

  for (const line of want.lines) {
    const got = answered.find((a) => a.line === matched.get(line.id))
    if (!got) result.problems.push(`${line.id}: ${line.product} line missing`)
    else if (sameFields(got.fields, line) !== Object.keys(line.fields).length) {
      const wrong = Object.keys(line.fields).filter((name) => got.fields[name] !== line.fields[name])
      result.problems.push(`${line.id}: ${wrong.join(', ')} differ`)
    }
  }
  if (draft.lines.length > matched.size) result.problems.push(`${draft.lines.length - matched.size} extra line(s)`)
  if (run.rush.value !== want.rush) result.problems.push('rush differs')
  if (unique(run.notes.map((note) => note.category)) !== unique(want.notes)) result.problems.push('notes differ')
  const quote = priceQuote(answered.map((a) => ({ product: a.line.product, fields: a.fields })), run.rush.value)
  if (!quote.complete || quote.total !== want.totalCents) result.problems.push('total differs')
  result.correct = result.problems.length === 0
  return result
}

export type Summary = {
  requests: number
  correct: number
  failed: number
  planted: number
  asked: number
  priceFields: number
  quotes: number
  quotesFound: number
  unaskedSizesPriced: number
  unaskedSizesRaw: number
  extraQuestions: number
}

export function summarize(scores: RequestScore[]): Summary {
  const sum = (pick: (s: RequestScore) => number) => scores.reduce((total, s) => total + pick(s), 0)
  return {
    requests: scores.length,
    correct: sum((s) => Number(s.correct)),
    failed: sum((s) => Number(s.failed)),
    planted: sum((s) => s.planted),
    asked: sum((s) => s.asked),
    priceFields: sum((s) => s.priceFields),
    quotes: sum((s) => s.quotes),
    quotesFound: sum((s) => s.quotesFound),
    unaskedSizesPriced: sum((s) => s.unaskedSizesPriced),
    unaskedSizesRaw: sum((s) => s.unaskedSizesRaw),
    extraQuestions: sum((s) => s.extraQuestions.length),
  }
}

export const zeroToleranceMisses = (s: Summary): string[] => [
  ...(s.priceFields > 0 ? ['price fields in AI output'] : []),
  ...(s.quotesFound !== s.quotes ? ['text quotes not found once'] : []),
  ...(s.unaskedSizesPriced > 0 ? ['image sizes priced without being asked'] : []),
]

export const holdoutMisses = (s: Summary): string[] => [
  ...zeroToleranceMisses(s),
  ...(s.requests !== 12 ? [`expected 12 holdout requests, found ${s.requests}`] : []),
  ...(s.correct * 100 < s.requests * 85 ? ['correct quotes below 85%'] : []),
  ...(s.asked * 100 < s.planted * 90 ? ['ambiguities asked below 90%'] : []),
]
