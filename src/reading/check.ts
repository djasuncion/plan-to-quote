import { CATALOG, isValid, type Product } from '../pricing/catalog.ts'
import { readRun, type ReadRun, type Request, type Source } from './schema.ts'

const PRICE_KEY = /price|rate|cost|total|cents|amount|fee|charge|usd|dollar/i

export function priceKeys(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.flatMap(priceKeys)
  if (raw === null || typeof raw !== 'object') return []
  return Object.entries(raw).flatMap(([key, value]) => [
    ...(PRICE_KEY.test(key) ? [key] : []),
    ...priceKeys(value),
  ])
}

export function countQuote(text: string, quote: string): number {
  let count = 0
  for (let at = text.indexOf(quote); at !== -1; at = text.indexOf(quote, at + 1)) count++
  return count
}

export function sourceError(source: Source, request: Request): string | null {
  if ('quote' in source) {
    const found = countQuote(request.text, source.quote)
    return found === 1 ? null : `quote found ${found} times: ${source.quote}`
  }
  if (request.kind === 'message') return 'image box on a message'
  const inside = source.width > 0 && source.height > 0 && source.x + source.width <= 1 && source.y + source.height <= 1
  return inside ? null : 'box outside the image'
}

export const isSizeField = (product: Product, name: string) =>
  product !== 'business_card' && ['size', 'width', 'height'].includes(name)

const DEFAULTS: Record<string, boolean> = { grommets: false }

/** Returns the accepted run, or the reasons it fails. */
export function checkRun(raw: unknown, request: Request): { run: ReadRun } | { errors: string[] } {
  const parsed = readRun.safeParse(raw)
  if (!parsed.success) return { errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) }
  const run = parsed.data
  const errors = priceKeys(raw).map((key) => `price field: ${key}`)
  const check = (source: Source | null, where: string) => {
    const problem = source && sourceError(source, request)
    if (problem) errors.push(`${where}: ${problem}`)
  }
  if (new Set(run.lines.map((line) => line.id)).size !== run.lines.length) errors.push('repeated line id')
  for (const line of run.lines) {
    const specs = CATALOG[line.product]
    line.sources.forEach((source) => check(source, line.id))
    const names = line.fields.map((field) => field.name).sort()
    if (names.join() !== Object.keys(specs).sort().join()) {
      errors.push(`${line.id}: fields must be exactly ${Object.keys(specs).join(', ')}`)
      continue
    }
    for (const field of line.fields) {
      const where = `${line.id}.${field.name}`
      const spec = specs[field.name]!
      check(field.source, where)
      if (field.value === null) {
        if (!field.question) errors.push(`${where}: empty without a question`)
        continue
      }
      if (field.question) errors.push(`${where}: has both a value and a question`)
      if (!isValid(spec, field.value)) errors.push(`${where}: value is not in the price list`)
      if (!field.source && DEFAULTS[field.name] !== field.value) errors.push(`${where}: value without a source`)
    }
  }
  check(run.rush.source, 'rush')
  if (run.rush.value && !run.rush.source) errors.push('rush without a source')
  run.notes.forEach((note) => check(note.source, 'note'))
  return errors.length > 0 ? { errors } : { run }
}
