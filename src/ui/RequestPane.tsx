import type { Demo } from './saved.ts'
import { covers, segments, type Mark } from './marks.ts'

type Props = { demo: Demo; marks: Mark[]; selected: string | null; onSelect: (key: string) => void }

const KIND = { message: 'Message', sketch: 'Sketch (drawn by code)', photo: 'Photo (rendered image)' }

export function RequestPane({ demo, marks, selected, onSelect }: Props) {
  const { request, imageUrl } = demo
  return (
    <section aria-labelledby="request-title" className="request">
      <h2 id="request-title">What the customer sent</h2>
      <p className="kind">{KIND[request.kind]}</p>
      {imageUrl && (
        <div className="image">
          <img src={imageUrl} alt={demo.imageText} width={1200} height={900} />
          {marks.map((mark) => {
            if ('quote' in mark.source) return null
            const { x, y, width, height } = mark.source
            const on = covers(selected, mark.key)
            const style = { left: `${x * 100}%`, top: `${y * 100}%`, width: `${width * 100}%`, height: `${height * 100}%` }
            return (
              <button
                key={`${mark.key} ${x} ${y}`}
                type="button"
                className="box"
                data-on={on}
                data-line={!mark.key.includes('.')}
                data-mark={mark.key}
                aria-pressed={on}
                aria-label={`Source of ${mark.label}`}
                style={style}
                onClick={() => onSelect(mark.key)}
              />
            )
          })}
        </div>
      )}
      {request.text && (
        <p className="message">
          {segments(request.text, marks).map((segment, i) => {
            const mark = segment.marks[0]
            if (!mark) return <span key={i}>{segment.text}</span>
            const on = segment.marks.some((m) => covers(selected, m.key))
            return (
              <button
                key={i}
                type="button"
                className="quote"
                data-on={on}
                data-mark={mark.key}
                aria-pressed={on}
                title={`Source of ${mark.label}`}
                onClick={() => onSelect(mark.key)}
              >
                {segment.text}
              </button>
            )
          })}
        </p>
      )}
    </section>
  )
}
