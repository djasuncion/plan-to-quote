import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { request, savedRun, type Hashes, type Request, type SavedRun } from '../src/reading/schema.ts'

export type SetName = 'dev' | 'holdout'
export const SET_DIR: Record<SetName, string> = { dev: 'data/dev', holdout: 'eval/holdout' }
export const PROMPT_FILE = 'prompts/read.md'

const sha = (data: string | Buffer) => createHash('sha256').update(data).digest('hex')
const text = (path: string) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n')

export function requestIds(set: SetName): string[] {
  const dir = SET_DIR[set]
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

export function loadRequest(set: SetName, id: string): Request {
  return request.parse(JSON.parse(text(join(SET_DIR[set], id, 'request.json'))))
}

export const imagePath = (set: SetName, r: Request) => (r.image ? join(SET_DIR[set], r.id, r.image) : null)

export function currentHashes(set: SetName, r: Request): Hashes {
  const image = imagePath(set, r)
  return {
    prompt: sha(text(PROMPT_FILE)),
    schema: sha(text('src/reading/schema.ts')),
    priceList: sha(text('data/price-list.json')),
    request: sha(text(join(SET_DIR[set], r.id, 'request.json')) + (image ? sha(readFileSync(image)) : '')),
  }
}

export const runPath = (set: SetName, id: string) => join('data/runs', set, `${id}.json`)

export function loadRun(set: SetName, id: string): SavedRun | null {
  const path = runPath(set, id)
  return existsSync(path) ? savedRun.parse(JSON.parse(text(path))) : null
}

export const readText = text
