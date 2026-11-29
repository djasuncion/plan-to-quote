import { z } from 'zod'
import { PRODUCTS } from '../pricing/catalog.ts'

const unit = z.number().min(0).max(1)
const value = z.union([z.string(), z.number(), z.boolean()])

export const textSource = z.strictObject({ quote: z.string().min(1) })
export const imageSource = z.strictObject({ x: unit, y: unit, width: unit, height: unit })
export const source = z.union([textSource, imageSource])

export const readField = z.strictObject({
  name: z.string(),
  value: value.nullable(),
  source: source.nullable(),
  question: z.string().min(1).nullable(),
  suggested: value.nullable(),
})

export const NOTE_CATEGORIES = ['tax', 'delivery', 'discount', 'credit', 'product', 'other'] as const

export const readRun = z.strictObject({
  lines: z.array(
    z.strictObject({
      id: z.string().min(1),
      product: z.enum(PRODUCTS),
      sources: z.array(source).min(1),
      fields: z.array(readField),
    }),
  ),
  rush: z.strictObject({ value: z.boolean(), source: source.nullable() }),
  notes: z.array(z.strictObject({ category: z.enum(NOTE_CATEGORIES), text: z.string().min(1), source })),
})

export type Source = z.infer<typeof source>
export type ReadRun = z.infer<typeof readRun>
// The CLI's validator rejects the 2020-12 `$schema` key.
export function runJsonSchema() {
  const schema: Record<string, unknown> = { ...z.toJSONSchema(readRun) }
  delete schema.$schema
  return schema
}

export const request = z.strictObject({
  id: z.string(),
  kind: z.enum(['message', 'sketch', 'photo']),
  title: z.string(),
  text: z.string(),
  image: z.string().nullable(),
})
export type Request = z.infer<typeof request>

export const hashes = z.strictObject({ prompt: z.string(), schema: z.string(), priceList: z.string(), request: z.string() })
export type Hashes = z.infer<typeof hashes>

export const savedRun = z.strictObject({
  id: z.string(),
  set: z.enum(['dev', 'holdout']),
  model: z.string(),
  date: z.string(),
  hashes,
  attempts: z.array(z.strictObject({ output: z.unknown(), errors: z.array(z.string()) })).min(1).max(2),
})
export type SavedRun = z.infer<typeof savedRun>
