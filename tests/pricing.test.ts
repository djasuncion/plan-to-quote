import { describe, expect, it } from 'vitest'
import { CATALOG, type Fields, type Product } from '../src/pricing/catalog.ts'
import { formatCents, priceLine, priceQuote, rushCents } from '../src/pricing/price.ts'

const cents = (product: Product, fields: Fields) => priceLine(product, fields)?.cents ?? null
const flyer = { quantity: 200, size: '8.5x11', stock: 'cover', sides: 2 }
const banner = { quantity: 1, width: 72, height: 36, material: 'vinyl', grommets: true }
const sticker = { quantity: 50, width: 2, height: 2, material: 'paper' }

describe('worked examples in the spec', () => {
  it('prices each line', () => {
    expect(cents('flyer', flyer)).toBe(7990)
    expect(cents('banner', banner)).toBe(14000)
    expect(cents('banner', { ...banner, quantity: 5 })).toBe(63000)
    expect(cents('sticker', { quantity: 300, width: 3, height: 3, material: 'vinyl' })).toBe(14175)
  })
  it('adds rush', () => {
    const quote = priceQuote([{ product: 'flyer', fields: flyer }, { product: 'banner', fields: banner }], true)
    expect(quote).toMatchObject({ subtotal: 21990, rush: 5498, minimum: 0, total: 27488, complete: true })
  })
  it('applies the minimum order', () => {
    expect(priceQuote([{ product: 'sticker', fields: sticker }], false)).toMatchObject({
      subtotal: 800, minimum: 2200, total: 3000,
    })
  })
})

describe('rush with the minimum order', () => {
  const order = (quantity: number, rush: boolean) => priceQuote([{ product: 'sticker', fields: { ...sticker, quantity } }], rush)
  it('counts rush before the minimum', () => {
    expect(order(50, true)).toMatchObject({ subtotal: 800, rush: 200, minimum: 2000, total: 3000 })
    expect(order(175, true)).toMatchObject({ subtotal: 2800, rush: 700, minimum: 0, total: 3500 })
  })
  it('adds nothing at exactly the minimum', () =>
    expect(priceQuote([{ product: 'business_card', fields: { quantity: 250, sides: 1 } }], false)).toMatchObject({
      minimum: 0, total: 3000,
    }))
})

describe('every product', () => {
  it.each<[Product, Fields, number]>([
    ['business_card', { quantity: 250, sides: 1 }, 3000],
    ['business_card', { quantity: 500, sides: 2 }, 5500],
    ['business_card', { quantity: 1000, sides: 2 }, 8000],
    ['flyer', { quantity: 25, size: '5.5x8.5', stock: 'text', sides: 1 }, 450],
    ['poster', { quantity: 1, size: '18x24', stock: 'satin' }, 1200],
    ['poster', { quantity: 1, size: '24x36', stock: 'matte' }, 2350],
    ['banner', { quantity: 1, width: 24, height: 24, material: 'mesh', grommets: false }, 3600],
    ['sticker', sticker, 800],
    ['artwork', { quantity: 1 }, 3500],
    ['artwork', { quantity: 2 }, 7000],
    ['sticker', { ...sticker, height: 3 }, 1200],
    ['banner', { quantity: 1, width: 25, height: 25, material: 'vinyl', grommets: false }, 3255],
    ['banner', { quantity: 100, width: 25, height: 25, material: 'vinyl', grommets: false }, 292969],
    ['flyer', { quantity: 1_000_001, size: '5.5x8.5', stock: 'text', sides: 1 }, 12600013],
  ])('%s %j', (product, fields, expected) => expect(cents(product, fields)).toBe(expected))
})

describe('tier boundaries', () => {
  it.each([[99, 1782], [100, 1530], [499, 7635], [500, 6300]])('flyer x%i', (quantity, expected) =>
    expect(cents('flyer', { quantity, size: '5.5x8.5', stock: 'text', sides: 1 })).toBe(expected))
  it.each([[9, 10800], [10, 10800]])('poster x%i', (quantity, expected) =>
    expect(cents('poster', { quantity, size: '18x24', stock: 'satin' })).toBe(expected))
  it.each([[4, 12000], [5, 13500]])('banner x%i', (quantity, expected) =>
    expect(cents('banner', { quantity, width: 24, height: 24, material: 'vinyl', grommets: false })).toBe(expected))
  it.each([[249, 3984], [250, 3000], [999, 11988], [1000, 9600]])('sticker x%i', (quantity, expected) =>
    expect(cents('sticker', { ...sticker, quantity })).toBe(expected))
})

describe('rounding', () => {
  it('rounds down, up and exact half cents up, once', () => {
    // 180 x 101 x 85% = 15,453 mills = 1545.3 cents
    expect(cents('flyer', { quantity: 101, size: '5.5x8.5', stock: 'text', sides: 1 })).toBe(1545)
    // 70 x 251 x 75% = 13,177.5 mills = 1317.75 cents
    expect(cents('sticker', { quantity: 251, width: 1, height: 1, material: 'vinyl' })).toBe(1318)
    // 70 x 250 x 75% = 13,125 mills = 1312.5 cents
    expect(cents('sticker', { quantity: 250, width: 1, height: 1, material: 'vinyl' })).toBe(1313)
  })
  it('rounds rush half up', () => {
    expect(rushCents(2)).toBe(1)
    expect(rushCents(1)).toBe(0)
    expect(rushCents(21990)).toBe(5498)
  })
})

describe('incomplete and invalid', () => {
  it('totals an empty quote at zero', () => expect(priceQuote([], true)).toMatchObject({ total: 0, complete: true }))
  it('does not price an open line', () => {
    const quote = priceQuote([{ product: 'flyer', fields: { ...flyer, stock: null } }], false)
    expect(quote.lines).toEqual([null])
    expect(quote).toMatchObject({ complete: false, total: null, minimum: 0 })
  })
  it.each<[Product, Fields]>([
    ['business_card', { quantity: 300, sides: 1 }],
    ['flyer', { ...flyer, quantity: 24 }],
    ['flyer', { ...flyer, quantity: 25.5 }],
    ['flyer', { ...flyer, quantity: '200' }],
    ['flyer', { ...flyer, size: 'A4' }],
    ['poster', { quantity: 0, size: '18x24', stock: 'satin' }],
    ['banner', { ...banner, width: 23 }],
    ['banner', { ...banner, height: 121 }],
    ['banner', { ...banner, grommets: 'yes' }],
    ['sticker', { ...sticker, width: 7 }],
    ['sticker', { ...sticker, material: 'foil' }],
    ['artwork', { quantity: 0 }],
  ])('rejects %s %j', (product, fields) => expect(priceLine(product, fields)).toBeNull())
  it('has no price for a missing field of any product', () => {
    for (const product of Object.keys(CATALOG) as Product[]) expect(priceLine(product, {})).toBeNull()
  })
})

describe('display', () => {
  it('formats cents', () => {
    expect(formatCents(123456789)).toBe('$1,234,567.89')
    expect(formatCents(5)).toBe('$0.05')
  })
  it('explains the price', () => {
    const steps = (product: Product, fields: Fields) => priceLine(product, fields)!.steps.map((s) => `${s.label}: ${s.detail}`)
    expect(steps('banner', banner)).toEqual([
      'vinyl, 72 x 36 in: $7.500 x 2592/144 sq ft', 'Grommets: $5.000', 'Quantity: x 1',
      'Quantity multiplier: x 100%', 'Rounded to the cent: $140.00 = $140.00',
    ])
    expect(steps('flyer', { ...flyer, quantity: 101 })).toEqual([
      'Flyer 8.5x11: $0.320', 'Cover stock: $0.090', 'Two sides: $0.060', 'Quantity: x 101',
      'Quantity multiplier: x 85%', 'Rounded to the cent: $40.3495 = $40.35',
    ])
    expect(steps('business_card', { quantity: 500, sides: 2 })).toEqual([
      '500 cards, per card: $0.090', 'Two sides: $0.020', 'Quantity: x 500', 'Rounded to the cent: $55.00 = $55.00',
    ])
    expect(steps('sticker', { ...sticker, height: 3 })[0]).toBe('paper, 2 x 3 in: $0.040 x 6 sq in')
    expect(steps('banner', { quantity: 1, width: 25, height: 25, material: 'vinyl', grommets: false }).at(-1)).toBe(
      'Rounded to the cent: $32.55208... = $32.55')
  })
})
