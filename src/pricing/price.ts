import list from '../../data/price-list.json' with { type: 'json' }
import { CATALOG, isValid, type Fields, type Product, type Value } from './catalog.ts'

export type Step = { label: string; detail: string }
export type PricedLine = { cents: number; steps: Step[] }
type Rate = { mills: bigint; per: bigint; parts: Step[] }

const mills = (n: number) => `$${Math.trunc(n / 1000)}.${String(n % 1000).padStart(3, '0')}`
const part = (label: string, n: number): Step => ({ label, detail: mills(n) })

function flat(parts: [string, number][]): Rate {
  return {
    mills: BigInt(parts.reduce((sum, [, n]) => sum + n, 0)),
    per: 1n,
    parts: parts.filter(([, n]) => n > 0).map(([label, n]) => part(label, n)),
  }
}

// Fields are checked against CATALOG before this, so the lookups cannot miss.
const look = (table: Record<string, number>, key: Value) => table[String(key)]!

function rateFor(product: Product, f: Record<string, Value>): Rate {
  switch (product) {
    case 'business_card':
      return flat([
        [`${f.quantity} cards, per card`, look(list.businessCard.perPiece, f.quantity!)],
        ['Two sides', f.sides === 2 ? list.businessCard.twoSides : 0],
      ])
    case 'flyer':
      return flat([
        [`Flyer ${f.size}`, look(list.flyer.size, f.size!)],
        ['Cover stock', look(list.flyer.stock, f.stock!)],
        ['Two sides', f.sides === 2 ? list.flyer.twoSides : 0],
      ])
    case 'poster':
      return flat([
        [`Poster ${f.size}`, look(list.poster.size, f.size!)],
        ['Matte', look(list.poster.stock, f.stock!)],
      ])
    case 'banner': {
      const area = Number(f.width) * Number(f.height)
      const perFoot = look(list.banner.perSquareFoot, f.material!)
      const grommets = f.grommets ? list.banner.grommets : 0
      const parts = [
        { label: `${f.material}, ${f.width} x ${f.height} in`, detail: `${mills(perFoot)} x ${area}/144 sq ft` },
      ]
      if (grommets) parts.push(part('Grommets', grommets))
      return { mills: BigInt(perFoot * area + grommets * 144), per: 144n, parts }
    }
    case 'sticker': {
      const area = Number(f.width) * Number(f.height)
      const perInch = look(list.sticker.perSquareInch, f.material!)
      return {
        mills: BigInt(perInch * area),
        per: 1n,
        parts: [{ label: `${f.material}, ${f.width} x ${f.height} in`, detail: `${mills(perInch)} x ${area} sq in` }],
      }
    }
    case 'artwork':
      return flat([['Artwork, per design', list.artwork.perPiece]])
  }
}

function tiersFor(product: Product): number[][] | null {
  if (product === 'business_card' || product === 'artwork') return null
  return list[product].tiers
}

export function priceLine(product: Product, fields: Fields): PricedLine | null {
  const specs = Object.entries(CATALOG[product])
  if (!specs.every(([name, spec]) => isValid(spec, fields[name]))) return null
  const f = fields as Record<string, Value>
  const quantity = Number(f.quantity)
  const rate = rateFor(product, f)
  const tiers = tiersFor(product)
  const percent = tiers ? tiers.filter(([from]) => quantity >= from!).at(-1)![1]! : 100
  const top = rate.mills * BigInt(quantity) * BigInt(percent)
  const bottom = rate.per * 100n * 10n
  const cents = Number((top * 2n + bottom) / (bottom * 2n))
  return {
    cents,
    steps: [
      ...rate.parts,
      { label: 'Quantity', detail: `x ${quantity}` },
      ...(tiers ? [{ label: 'Quantity multiplier', detail: `x ${percent}%` }] : []),
      { label: 'Rounded to the cent', detail: `${exactDollars(top, bottom)} = ${formatCents(cents)}` },
    ],
  }
}

// top / bottom is in cents. Shown to 1/100,000 of a dollar, cut off after that.
function exactDollars(top: bigint, bottom: bigint): string {
  const units = (top * 1000n) / bottom
  const cut = (top * 1000n) % bottom === 0n ? '' : '...'
  const decimals = String(units % 100000n).padStart(5, '0').replace(/0{1,3}$/, '')
  return `$${units / 100000n}.${decimals}${cut}`
}

export function rushCents(subtotalCents: number): number {
  return Number((BigInt(subtotalCents) * BigInt(list.rushPercent) + 50n) / 100n)
}

export type QuoteTotals = {
  lines: (PricedLine | null)[]
  subtotal: number
  rush: number
  minimum: number
  /** null while any line is incomplete */
  total: number | null
  complete: boolean
}

export function priceQuote(lines: { product: Product; fields: Fields }[], rush: boolean): QuoteTotals {
  const priced = lines.map((line) => priceLine(line.product, line.fields))
  const subtotal = priced.reduce((sum, line) => sum + (line ? line.cents : 0), 0)
  const rushAmount = rush ? rushCents(subtotal) : 0
  const before = subtotal + rushAmount
  const complete = priced.every((line) => line !== null)
  const minimum = complete && lines.length > 0 && before < list.minimumCents ? list.minimumCents - before : 0
  return {
    lines: priced,
    subtotal,
    rush: rushAmount,
    minimum,
    total: complete ? before + minimum : null,
    complete,
  }
}

export function formatCents(cents: number): string {
  const whole = String(Math.trunc(cents / 100)).replace(/\B(?=(\d{3})+$)/g, ',')
  return `$${whole}.${String(cents % 100).padStart(2, '0')}`
}
