import { useEffect, useMemo, useReducer, useState } from 'react'
import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { PRODUCTS, type Product } from '../pricing/catalog.ts'
import { formatCents, priceQuote } from '../pricing/price.ts'
import { lineFields } from '../reading/draft.ts'
import { marksFor } from './marks.ts'
import { fromDraft, reduce } from './quote.ts'
import { RequestPane } from './RequestPane.tsx'
import { demos, type Demo } from './saved.ts'
import { PRODUCT_NAME, TicketLine } from './TicketLine.tsx'

const STEP_MS = 650
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function Workbench({ demo }: { demo: Demo }) {
  const [quote, dispatch] = useReducer(reduce, demo.draft, fromDraft)
  const [selected, setSelected] = useState<string | null>(null)
  const [product, setProduct] = useState<Product>('flyer')
  const [shown, setShown] = useState(() => (calm() ? Infinity : 0))
  const reading = shown < demo.draft.lines.length

  useEffect(() => {
    if (!reading) return
    const timer = setTimeout(() => setShown((n) => n + 1), STEP_MS)
    return () => clearTimeout(timer)
  }, [reading, shown])

  const visible = reading ? quote.lines.slice(0, shown) : quote.lines
  const marks = useMemo(() => (reading ? marksFor({ ...quote, lines: quote.lines.slice(0, shown) }) : marksFor(quote)), [quote, reading, shown])
  const totals = useMemo(() => priceQuote(quote.lines.map((l) => ({ product: l.product, fields: lineFields(l) })), quote.rush.value), [quote])
  const empty = quote.lines.flatMap((l) => Object.values(l.fields)).filter((f) => f.value === null)
  const open = empty.filter((f) => f.question).length
  const missing = empty.length - open
  const waiting = [
    open > 0 && (open === 1 ? '1 open question' : `${open} open questions`),
    missing > 0 && (missing === 1 ? '1 missing value' : `${missing} missing values`),
    quote.lines.length === 0 && 'No lines on this job',
  ].filter(Boolean)
  const select = (key: string) => setSelected((now) => (now === key ? null : key))
  const reset = () => {
    dispatch({ type: 'reset', draft: demo.draft })
    setSelected(null)
  }

  return (
    <div className="bench">
      <RequestPane demo={demo} marks={marks} selected={selected} onSelect={select} />
      <section aria-labelledby="ticket-title" className="ticket">
        <i className="crop tl" /><i className="crop tr" /><i className="crop bl" /><i className="crop br" />
        <header>
          <h2 id="ticket-title">Job ticket</h2>
          <p>{demo.request.title}</p>
        </header>
        <div className="replay">
          <p>
            {reading ? 'Replaying the AI reading...' : 'AI reading: replay of a saved run'} ({demo.model}, {demo.date})
          </p>
          {calm() ? <p>Replay is off: your device asks for reduced motion.</p> : <Button variant="outline" size="xs" disabled={reading} onClick={() => { reset(); setShown(0) }}>
            Replay
          </Button>}
        </div>
        <ul className="lines">
          {visible.map((line) => (
            <TicketLine
              key={line.id}
              line={line}
              priced={totals.lines[quote.lines.indexOf(line)] ?? null}
              dispatch={dispatch}
              selected={selected}
              onSelect={select}
            />
          ))}
        </ul>
        {!reading && (
          <>
            <div className="adder">
              <label htmlFor="add-product">Add to the job</label>
              <NativeSelect id="add-product" value={product} onChange={(e) => setProduct(e.target.value as Product)}>
                {PRODUCTS.map((p) => <NativeSelectOption key={p} value={p}>{PRODUCT_NAME[p]}</NativeSelectOption>)}
              </NativeSelect>
              <Button variant="outline" size="sm" onClick={() => dispatch({ type: 'add', product })}>Add line</Button>
            </div>
            {quote.notes.length > 0 && (
              <div className="notes">
                <h3>Asked for, not priced here</h3>
                <ul>
                  {quote.notes.map((note, i) => (
                    <li key={i}>
                      <button type="button" aria-pressed={selected === `note${i}`} onClick={() => select(`note${i}`)}>{note.category}</button>: {note.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <dl className="totals">
              <div><dt>Subtotal</dt><dd>{totals.complete ? formatCents(totals.subtotal) : 'incomplete'}</dd></div>
              <div>
                <dt>
                  <label><input type="checkbox" checked={quote.rush.value} onChange={(e) => dispatch({ type: 'rush', value: e.target.checked })} /> Rush, 25%</label>{' '}
                  {quote.rush.changed ? <small>changed by you</small> : quote.rush.source && (
                    <Button variant="link" size="xs" aria-label="Show source of rush" onClick={() => select('rush')}>source</Button>
                  )}
                </dt>
                <dd>{totals.complete ? formatCents(totals.rush) : 'incomplete'}</dd>
              </div>
              {totals.minimum > 0 && <div><dt>Minimum order</dt><dd>{formatCents(totals.minimum)}</dd></div>}
            </dl>
            <p className="total" aria-live="polite" aria-atomic="true">
              <span>Total</span>
              <strong key={totals.total ?? 'open'} data-testid="total">{totals.total === null ? 'incomplete' : formatCents(totals.total)}</strong>
              {waiting.length > 0 && <span className="open">{waiting.join(', ')}</span>}
            </p>
            <div className="foot">
              <p>No tax or delivery. Every price comes from the shop price list through plain code.</p>
              <Button variant="outline" size="sm" onClick={reset}>Reset to the saved run</Button>
            </div>
          </>
        )}
      </section>
    </div>
  )
}

export function App() {
  const [id, setId] = useState(demos[0]!.request.id)
  const demo = demos.find((d) => d.request.id === id)!
  return (
    <div className="page">
      <header className="masthead">
        <div>
          <p className="shop">Quoinbury Press</p>
          <h1>Change the scope. The quote reprices.</h1>
        </div>
        <p className="disclaimer">
          Demo data. The shop, its customers and its prices are invented. AI readings are replays of saved runs; this page cannot read new requests.
        </p>
      </header>
      <nav aria-label="Saved requests">
        {demos.map((d) => (
          <button key={d.request.id} type="button" aria-pressed={d.request.id === id} onClick={() => setId(d.request.id)}>
            <b>{d.request.title}</b> <span>{d.request.kind}</span>
          </button>
        ))}
      </nav>
      <main>
        <Workbench key={id} demo={demo} />
      </main>
    </div>
  )
}
