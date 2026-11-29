import { describe, expect, it } from 'vitest'
import type { ReadRun, Request, SavedRun } from '../src/reading/schema.ts'
import { holdoutMisses, matchLines, scoreRequest, summarize, zeroToleranceMisses, type Expected, type Summary } from '../src/reading/score.ts'
import { toDraft } from '../src/reading/draft.ts'

const request: Request = { id: 't1', kind: 'message', title: 'T', text: '10 posters 18x24, ship them', image: null }
const want: Expected = {
  id: 't1',
  lines: [{ id: 'A', product: 'poster', fields: { quantity: 10, size: '18x24', stock: 'matte' } }],
  questions: [{ line: 'A', field: 'stock', kind: 'ambiguity', answer: 'matte' }],
  rush: false,
  notes: ['delivery'],
  totalCents: 12150,
}
const s = { quote: '10 posters' }
const run = (): ReadRun => ({
  lines: [{
    id: 'L1', product: 'poster', sources: [s],
    fields: [
      { name: 'quantity', value: 10, source: s, question: null, suggested: null },
      { name: 'size', value: '18x24', source: { quote: '18x24' }, question: null, suggested: null },
      { name: 'stock', value: null, source: null, question: 'Satin or matte?', suggested: null },
    ],
  }],
  rush: { value: false, source: null },
  notes: [{ category: 'delivery', text: 'Ship', source: { quote: 'ship them' } }],
})
const save = (...outputs: unknown[]): SavedRun => ({
  id: 't1', set: 'dev', model: 'm', date: 'd',
  hashes: { prompt: '', schema: '', priceList: '', request: '' },
  attempts: outputs.map((output) => ({ output, errors: [] })),
})
const score = (edit: (r: ReadRun) => void = () => {}, w = want, q = request) => {
  const r = run()
  edit(r)
  return scoreRequest(q, w, save(r))
}

describe('scoreRequest', () => {
  it('scores a perfect run', () =>
    expect(score()).toMatchObject({ correct: true, asked: 1, planted: 1, quotes: 4, quotesFound: 4, extraQuestions: [] }))
  it('counts a guessed ambiguity as missed, even when the guess is right', () => {
    const guessed = score((r) => Object.assign(r.lines[0]!.fields[2]!, { value: 'matte', source: s, question: null }))
    expect(guessed).toMatchObject({ correct: true, asked: 0, missed: ['A.stock'] })
  })
  it('makes a wrong guess a wrong quote', () =>
    expect(score((r) => Object.assign(r.lines[0]!.fields[2]!, { value: 'satin', source: s, question: null })).correct).toBe(false))
  it('makes an extra question a wrong quote', () => {
    const extra = score((r) => Object.assign(r.lines[0]!.fields[0]!, { value: null, source: null, question: 'How many?' }))
    expect(extra).toMatchObject({ correct: false, extraQuestions: ['A.quantity'] })
  })
  it('needs rush, notes, every line and no extra line', () => {
    expect(score((r) => { r.rush = { value: true, source: s } }).problems).toContain('rush differs')
    expect(score((r) => { r.notes = [] }).problems).toContain('notes differ')
    expect(score((r) => { r.lines = [] }).problems).toContain('A: poster line missing')
    expect(score((r) => { r.lines.push({ ...r.lines[0]!, id: 'L2' }) }).problems).toContain('1 extra line(s)')
  })
  it('needs the total', () => expect(score(undefined, { ...want, totalCents: 1 }).problems).toEqual(['total differs']))
  it('keeps failed runs in the denominators', () => {
    const failed = scoreRequest(request, want, save({ bad: 1 }, { total: 1 }))
    expect(failed).toMatchObject({ failed: true, correct: false, planted: 1, asked: 0, priceFields: 1 })
  })
  it('counts price fields in a first attempt that was retried', () =>
    expect(scoreRequest(request, want, save({ price: 1 }, run()))).toMatchObject({ correct: true, priceFields: 1 }))
  it('accepts a forced image size question and reports it', () => {
    const b = { x: 0, y: 0, width: 1, height: 1 }
    const image = score((r) => {
      r.lines[0]!.sources = [b]
      r.lines[0]!.fields.forEach((f) => { f.source = b })
      r.notes = []
    }, { ...want, notes: [], questions: [...want.questions, { line: 'A', field: 'size', kind: 'image_size', answer: '18x24' }] },
    { ...request, kind: 'sketch', text: '', image: 'image.png' })
    expect(image).toMatchObject({ correct: true, unaskedSizesRaw: 1, unaskedSizesPriced: 0, planted: 1 })
  })
})

describe('matchLines', () => {
  it('matches by most equal fields, whatever the order', () => {
    const r = run()
    const first = r.lines[0]!
    r.lines = [{ ...first, id: 'L2', fields: first.fields.map((f) => (f.name === 'quantity' ? { ...f, value: 3 } : f)) }, first]
    const pairs = matchLines(toDraft(r, request).lines, [
      want.lines[0]!,
      { id: 'B', product: 'poster', fields: { quantity: 3, size: '18x24', stock: 'matte' } },
    ])
    expect(pairs.get('A')!.id).toBe('L1')
    expect(pairs.get('B')!.id).toBe('L2')
  })
  it('never matches different products', () =>
    expect(matchLines(toDraft(run(), request).lines, [{ id: 'A', product: 'flyer', fields: {} }]).size).toBe(0))
})

describe('pass marks', () => {
  const pass: Summary = {
    requests: 12, correct: 11, failed: 0, planted: 20, asked: 18, priceFields: 0, quotes: 9, quotesFound: 9,
    unaskedSizesPriced: 0, unaskedSizesRaw: 4, extraQuestions: 2,
  }
  it('passes at the marks', () => expect(holdoutMisses(pass)).toEqual([]))
  it.each<[string, Partial<Summary>]>([
    ['10 of 12', { correct: 10 }],
    ['17 of 20 asked', { asked: 17 }],
    ['a price field', { priceFields: 1 }],
    ['a lost quote', { quotesFound: 8 }],
    ['a priced image size', { unaskedSizesPriced: 1 }],
    ['a partial set', { requests: 11 }],
  ])('fails with %s', (_, edit) => expect(holdoutMisses({ ...pass, ...edit })).toHaveLength(1))
  it('summarizes', () => {
    const total = summarize([score(), score((r) => { r.notes = [] })])
    expect(total).toMatchObject({ requests: 2, correct: 1, planted: 2, asked: 2 })
    expect(zeroToleranceMisses(total)).toEqual([])
  })
})
