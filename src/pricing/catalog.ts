import list from '../../data/price-list.json' with { type: 'json' }

export const PRODUCTS = ['business_card', 'flyer', 'poster', 'banner', 'sticker', 'artwork'] as const
export type Product = (typeof PRODUCTS)[number]
export type Value = string | number | boolean
export type Fields = Record<string, Value | null>

export type FieldSpec =
  | { kind: 'choice'; options: readonly Value[] }
  | { kind: 'integer'; min: number; max?: number }

const choice = (...options: Value[]): FieldSpec => ({ kind: 'choice', options })
const integer = (min: number, max?: number): FieldSpec => ({ kind: 'integer', min, max })
const inches = (p: { minInches: number; maxInches: number }) => integer(p.minInches, p.maxInches)

export const CATALOG: Record<Product, Record<string, FieldSpec>> = {
  business_card: {
    quantity: choice(...Object.keys(list.businessCard.perPiece).map(Number)),
    sides: choice(1, 2),
  },
  flyer: {
    quantity: integer(list.flyer.minimum),
    size: choice(...Object.keys(list.flyer.size)),
    stock: choice(...Object.keys(list.flyer.stock)),
    sides: choice(1, 2),
  },
  poster: {
    quantity: integer(list.poster.minimum),
    size: choice(...Object.keys(list.poster.size)),
    stock: choice(...Object.keys(list.poster.stock)),
  },
  banner: {
    quantity: integer(list.banner.minimum),
    width: inches(list.banner),
    height: inches(list.banner),
    material: choice(...Object.keys(list.banner.perSquareFoot)),
    grommets: choice(false, true),
  },
  sticker: {
    quantity: integer(list.sticker.minimum),
    width: inches(list.sticker),
    height: inches(list.sticker),
    material: choice(...Object.keys(list.sticker.perSquareInch)),
  },
  artwork: { quantity: integer(list.artwork.minimum) },
}

export function isValid(spec: FieldSpec, value: unknown): value is Value {
  if (spec.kind === 'choice') return spec.options.some((option) => option === value)
  return Number.isSafeInteger(value) && (value as number) >= spec.min && (value as number) <= (spec.max ?? Infinity)
}
