import { checkRun } from '../reading/check.ts'
import { toDraft, type Draft } from '../reading/draft.ts'
import { request as requestSchema, savedRun, type Request } from '../reading/schema.ts'

export type Demo = { request: Request; imageUrl: string | null; imageText: string; model: string; date: string; draft: Draft }

const DEMO_IDS = ['d01', 'd02', 'd04', 'd05', 'd06', 'd07']
const IMAGE_TEXT: Record<string, string> = {
  d05: 'Sketch of a wide banner reading HARVEST FAIR with a ring in each corner. Written around it: 8 ft wide, 3 ft high, banner x 2, mesh (windy field!), grommets in the corners.',
  d06: 'Sketch of two flyer sides, front reading OPEN STUDIO and back reading map + hours. Written beside them: flyers, 5.5 x 8.5, plain text stock, both sides.',
  d07: 'Rendered image of a honey jar with a round label, beside a sticky note: label stickers like this one, 100 pcs, vinyl, 2 in x 2 in.',
}
const requests = import.meta.glob('../../data/dev/*/request.json', { eager: true, import: 'default' })
const runs = import.meta.glob('../../data/runs/dev/*.json', { eager: true, import: 'default' })
const images = import.meta.glob<string>('../../data/dev/*/image.png', { eager: true, import: 'default', query: '?url' })

export const demos: Demo[] = DEMO_IDS.map((id) => {
  const request = requestSchema.parse(requests[`../../data/dev/${id}/request.json`])
  const run = savedRun.parse(runs[`../../data/runs/dev/${id}.json`])
  const checked = checkRun(run.attempts.at(-1)!.output, request)
  if ('errors' in checked) throw new Error(`Saved run ${id} is not valid`)
  return {
    request,
    imageUrl: request.image ? images[`../../data/dev/${id}/${request.image}`]! : null,
    imageText: IMAGE_TEXT[id] ?? '',
    model: run.model,
    date: run.date.slice(0, 10),
    draft: toDraft(checked.run, request),
  }
})
