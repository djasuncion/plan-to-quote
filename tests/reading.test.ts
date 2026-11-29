import { describe, expect, it } from 'vitest'
import { checkRun, countQuote, priceKeys } from '../src/reading/check.ts'
import { SIZE_QUESTION, toDraft, unaskedImageSizes } from '../src/reading/draft.ts'
import type { ReadRun, Request } from '../src/reading/schema.ts'

const message: Request = { id: 't1', kind: 'message', title: 'T', text: '10 posters 18x24 satin please. Thanks. Thanks', image: null }
const sketch: Request = { ...message, kind: 'sketch', text: '', image: 'image.png' }
const box = { x: 0.1, y: 0.1, width: 0.2, height: 0.2 }

type Field = ReadRun['lines'][number]['fields'][number]
const field = (name: string, value: Field['value'], source: Field['source']): Field =>
  ({ name, value, source, question: null, suggested: null })

const poster = (): ReadRun => ({
  lines: [{
    id: 'L1', product: 'poster', sources: [{ quote: '10 posters' }],
    fields: [
      field('quantity', 10, { quote: '10' }),
      field('size', '18x24', { quote: '18x24' }),
      field('stock', 'satin', { quote: 'satin' }),
    ],
  }],
  rush: { value: false, source: null },
  notes: [],
})

const errors = (raw: unknown, request = message) => {
  const result = checkRun(raw, request)
  return 'errors' in result ? result.errors.join('|') : 'accepted'
}
const change = (edit: (run: ReadRun) => void) => {
  const run = poster()
  edit(run)
  return run
}

describe('checkRun', () => {
  it('accepts a correct run', () => expect(errors(poster())).toBe('accepted'))
  it('rejects a price field anywhere', () => {
    expect(errors({ ...poster(), total: 5 })).not.toBe('accepted')
    const run = poster() as unknown as { lines: Record<string, unknown>[] }
    run.lines[0]!.unitPrice = 1
    expect(errors(run)).not.toBe('accepted')
    expect(priceKeys(run)).toEqual(['unitPrice'])
  })
  it('rejects unknown keys', () => expect(errors({ ...poster(), extra: 1 })).not.toBe('accepted'))
  it('rejects text that is not a run', () => expect(errors('hello')).not.toBe('accepted'))
  it('rejects a quote that is missing or repeated', () => {
    expect(errors(change((r) => { r.lines[0]!.sources = [{ quote: 'banner' }] }))).toContain('found 0')
    expect(errors(change((r) => { r.lines[0]!.sources = [{ quote: 'Thanks' }] }))).toContain('found 2')
  })
  it('counts overlapping quotes', () => expect(countQuote('aaa', 'aa')).toBe(2))
  it('rejects boxes outside the image and on messages', () => {
    const boxed = (b: typeof box) => change((r) => {
      r.lines[0]!.sources = [b]
      r.lines[0]!.fields.forEach((f) => { f.source = b })
    })
    expect(errors(boxed(box), sketch)).toBe('accepted')
    expect(errors(boxed({ ...box, x: 0.9 }), sketch)).toContain('outside')
    expect(errors(boxed({ ...box, width: 0 }), sketch)).toContain('outside')
    expect(errors(boxed(box))).toContain('on a message')
  })
  it('rejects values that are not in the price list', () =>
    expect(errors(change((r) => { r.lines[0]!.fields[1]!.value = '11x17' }))).toContain('not in the price list'))
  it('rejects a value without a source, unless it is a default', () => {
    expect(errors(change((r) => { r.lines[0]!.fields[2]!.source = null }))).toContain('without a source')
    const banner = change((r) => {
      r.lines[0]!.product = 'banner'
      const s = { quote: '10 posters' }
      r.lines[0]!.fields = [field('quantity', 1, s), field('width', 48, s), field('height', 24, s),
        field('material', 'mesh', s), field('grommets', false, null)]
    })
    expect(errors(banner)).toBe('accepted')
    banner.lines[0]!.fields[4]!.value = true
    expect(errors(banner)).toContain('without a source')
  })
  it('rejects missing fields, empty fields without a question, and both at once', () => {
    expect(errors(change((r) => { r.lines[0]!.fields.pop() }))).toContain('fields must be')
    expect(errors(change((r) => { r.lines[0]!.fields[2]!.value = null }))).toContain('without a question')
    expect(errors(change((r) => { r.lines[0]!.fields[2]!.question = 'Which?' }))).toContain('both a value')
  })
  it('rejects rush without a source and repeated line ids', () => {
    expect(errors(change((r) => { r.rush.value = true }))).toContain('rush without')
    expect(errors(change((r) => { r.lines.push(r.lines[0]!) }))).toContain('repeated line id')
  })
})

describe('toDraft', () => {
  const run = poster()
  it('keeps message sizes', () => expect(toDraft(run, message).lines[0]!.fields.size!.value).toBe('18x24'))
  it.each(['sketch', 'photo'] as const)('always asks for sizes on a %s', (kind) => {
    const size = toDraft(run, { ...sketch, kind }).lines[0]!.fields.size!
    expect(size).toMatchObject({ value: null, question: SIZE_QUESTION, suggested: '18x24' })
    expect(unaskedImageSizes(run, { ...sketch, kind })).toBe(1)
  })
  it('drops a suggestion that is not in the price list', () => {
    const odd = change((r) => { Object.assign(r.lines[0]!.fields[1]!, { value: null, question: 'Size?', suggested: '11x17' }) })
    expect(toDraft(odd, message).lines[0]!.fields.size!.suggested).toBeNull()
  })
})
