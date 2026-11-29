import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { CATALOG } from '../src/pricing/catalog.ts'
import { checkRun } from '../src/reading/check.ts'
import { runJsonSchema, type Request, type SavedRun } from '../src/reading/schema.ts'
import { currentHashes, imagePath, loadRequest, loadRun, PROMPT_FILE, readText, requestIds, runPath, type SetName } from './store.ts'

const MODEL = 'claude-opus-5-5'
// npm installs a .cmd wrapper on Windows, which spawnSync cannot run with safe arguments.
const CLAUDE =
  process.platform === 'win32'
    ? join(process.env.APPDATA ?? '', 'npm/node_modules/@anthropic-ai/claude-code/bin/claude.exe')
    : 'claude'
const set = process.argv[process.argv.indexOf('--set') + 1] as SetName
if (set !== 'dev' && set !== 'holdout') throw new Error('Use --set dev or --set holdout')

const ids = requestIds(set)
const saved = ids.map((id) => loadRun(set, id))
if (set === 'holdout') {
  const dirty = spawnSync('git', ['status', '--porcelain', '--', 'prompts', 'src', 'scripts', 'data/price-list.json', 'eval'], { encoding: 'utf8' })
  if (dirty.status !== 0 || dirty.stdout.trim()) throw new Error('Commit the prompt, schema and code before the final run')
  if (ids.length !== 12) throw new Error('The holdout must have 12 requests')
  if (saved.every(Boolean)) throw new Error('The final run is complete and cannot be repeated')
  saved.forEach((run, i) => {
    if (run && JSON.stringify(run.hashes) !== JSON.stringify(currentHashes(set, loadRequest(set, ids[i]!)))) {
      throw new Error('Files changed since the final run started')
    }
  })
}

const options = JSON.stringify(CATALOG, null, 1)
const system = readText(PROMPT_FILE).replace('{{OPTIONS}}', options)
// An empty folder, so no project files or rules are near the call.
const cwd = mkdtempSync(join(tmpdir(), 'ptq-'))

function ask(r: Request): unknown {
  const image = imagePath(set, r)
  const content = [
    ...(image ? [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: readFileSync(image).toString('base64') } }] : []),
    { type: 'text', text: `Request kind: ${r.kind}\n<request>\n${r.text}\n</request>` },
  ]
  const args = ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--model', MODEL,
    '--tools', '', '--safe-mode', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence',
    '--system-prompt', system, '--json-schema', JSON.stringify(runJsonSchema())]
  const result = spawnSync(CLAUDE, args, {
    cwd,
    input: JSON.stringify({ type: 'user', message: { role: 'user', content } }) + '\n',
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  if (result.error) throw result.error
  const events = result.stdout.split('\n').filter(Boolean).map((line) => JSON.parse(line))
  const last = events.find((event) => event.type === 'result')
  if (!last || last.is_error) throw new Error(`Claude call did not finish: ${last?.subtype ?? result.stderr.slice(0, 300)}`)
  return last.structured_output ?? last.result
}

for (const [i, id] of ids.entries()) {
  if (set === 'holdout' && saved[i]) continue
  const r = loadRequest(set, id)
  const attempts: SavedRun['attempts'] = []
  while (attempts.length < 2) {
    const output = ask(r)
    const checked = checkRun(output, r)
    attempts.push({ output, errors: 'errors' in checked ? checked.errors : [] })
    if ('run' in checked) break
  }
  const run: SavedRun = { id, set, model: MODEL, date: new Date().toISOString(), hashes: currentHashes(set, r), attempts }
  mkdirSync(dirname(runPath(set, id)), { recursive: true })
  writeFileSync(runPath(set, id), JSON.stringify(run, null, 2) + '\n')
  console.log(`${id}: ${attempts.length} attempt(s), ${attempts.at(-1)!.errors.length ? 'failed' : 'accepted'}`)
}
