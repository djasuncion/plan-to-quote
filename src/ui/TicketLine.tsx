import type { Dispatch } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { CATALOG, type Product, type Value } from '../pricing/catalog.ts'
import { formatCents, type PricedLine } from '../pricing/price.ts'
import type { Action, EditField, EditLine } from './quote.ts'
import { covers } from './marks.ts'

export const PRODUCT_NAME: Record<Product, string> = {
  business_card: 'Business cards',
  flyer: 'Flyers',
  poster: 'Posters',
  banner: 'Banner',
  sticker: 'Stickers',
  artwork: 'Artwork design',
}

const show = (value: Value) => (value === true ? 'yes' : value === false ? 'no' : String(value))
const UNIT: Record<string, string> = { width: ' (in)', height: ' (in)', size: ' (in)' }

type FieldProps = {
  line: EditLine
  name: string
  field: EditField
  dispatch: Dispatch<Action>
  selected: string | null
  onSelect: (key: string) => void
}

function FieldRow({ line, name, field, dispatch, selected, onSelect }: FieldProps) {
  const spec = CATALOG[line.product][name]!
  const id = `${line.id}-${name}`
  const key = `${line.id}.${name}`
  const open = field.value === null
  const set = (value: Value | null) => dispatch({ type: 'set', line: line.id, field: name, value })
  const describedBy = open ? `${id}-question` : undefined
  return (
    <div className="field" data-open={open} data-on={field.source ? covers(selected, key) : false}>
      <label htmlFor={id}>{name + (UNIT[name] ?? '')}</label>
      {spec.kind === 'choice' ? (
        <NativeSelect
          id={id}
          value={open ? '' : show(field.value!)}
          aria-describedby={describedBy}
          onChange={(e) => set(spec.options.find((o) => show(o) === e.target.value) ?? null)}
        >
          {open && <NativeSelectOption value="">choose</NativeSelectOption>}
          {spec.options.map((o) => (
            <NativeSelectOption key={show(o)} value={show(o)}>{show(o)}</NativeSelectOption>
          ))}
        </NativeSelect>
      ) : (
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={spec.min}
          max={spec.max}
          step={1}
          value={open ? '' : String(field.value)}
          aria-describedby={describedBy}
          onChange={(e) => set(e.target.value === '' ? null : Number(e.target.value))}
        />
      )}
      <span className="origin">
        {field.change === 'asked' && !open && 'answered by you'}
        {field.change === 'edited' && 'changed by you'}
        {!field.change && field.source && (
          <Button variant="link" size="xs" onClick={() => onSelect(key)} aria-label={`Show source of ${line.id} ${name}`}>
            source
          </Button>
        )}
        {!field.change && !field.source && !line.added && !open && 'shop default'}
      </span>
      {open && !field.question && (
        <p className="question" id={`${id}-question`}><span aria-hidden="true">?</span> Enter a value.</p>
      )}
      {open && field.question && (
        <p className="question" id={`${id}-question`}>
          <span aria-hidden="true">?</span> {field.question}{' '}
          {field.suggested !== null && (
            <Button variant="outline" size="xs" aria-label={`Confirm ${show(field.suggested)} for ${line.id} ${name}`} onClick={() => set(field.suggested)}>
              Confirm {show(field.suggested)}
            </Button>
          )}
        </p>
      )}
    </div>
  )
}

type Props = {
  line: EditLine
  priced: PricedLine | null
  dispatch: Dispatch<Action>
  selected: string | null
  onSelect: (key: string) => void
}

export function TicketLine({ line, priced, dispatch, selected, onSelect }: Props) {
  const on = selected === line.id || (selected?.startsWith(`${line.id}.`) ?? false)
  const hasOpen = Object.values(line.fields).some((f) => f.value === null)
  return (
    <li className="line" data-on={on} data-line={line.id}>
      <div className="line-head">
        <h3>
          {line.added ? (
            <span>{line.id} {PRODUCT_NAME[line.product]} <small>added by you, no source</small></span>
          ) : (
            <button type="button" aria-pressed={on} onClick={() => onSelect(line.id)} title="Show where this came from">
              {line.id} {PRODUCT_NAME[line.product]}
            </button>
          )}
        </h3>
        <span className="price" key={priced?.cents ?? 'open'}>{priced ? formatCents(priced.cents) : 'no price yet'}</span>
      </div>
      <div className="fields">
        {Object.entries(line.fields).map(([name, field]) => (
          <FieldRow key={name} {...{ line, name, field, dispatch, selected, onSelect }} />
        ))}
      </div>
      {!priced && !hasOpen && <p className="question"><span aria-hidden="true">?</span> A value is outside the price list.</p>}
      <div className="line-foot">
        {priced ? (
          <details>
            <summary>How this price was made</summary>
            <dl>
              {priced.steps.map((step) => (
                <div key={step.label}><dt>{step.label}</dt><dd>{step.detail}</dd></div>
              ))}
            </dl>
          </details>
        ) : <span />}
        <Button variant="ghost" size="xs" aria-label={`Remove ${line.id} ${PRODUCT_NAME[line.product]}`} onClick={() => dispatch({ type: 'remove', line: line.id })}>
          Remove {line.id}
        </Button>
      </div>
    </li>
  )
}
