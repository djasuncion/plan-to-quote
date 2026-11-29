import { join } from 'node:path'
import { expected, holdoutMisses, scoreRequest, summarize, zeroToleranceMisses, type Summary } from '../src/reading/score.ts'
import { currentHashes, loadRequest, loadRun, readText, requestIds, SET_DIR, type SetName } from './store.ts'

const details = process.argv.includes('--details')

function scoreSet(set: SetName) {
  const ids = requestIds(set)
  const stale: string[] = []
  const missing: string[] = []
  const scores = ids.flatMap((id) => {
    const run = loadRun(set, id)
    if (!run) {
      missing.push(id)
      return []
    }
    const request = loadRequest(set, id)
    if (JSON.stringify(run.hashes) !== JSON.stringify(currentHashes(set, request))) stale.push(id)
    const want = expected.parse(JSON.parse(readText(join(SET_DIR[set], id, 'expected.json'))))
    return [scoreRequest(request, want, run)]
  })
  return { scores, stale, missing, summary: summarize(scores) }
}

const percent = (part: number, whole: number) => (whole === 0 ? 'n/a' : `${((part / whole) * 100).toFixed(1)}%`)

function print(name: string, s: Summary) {
  console.log(`\n${name} (${s.requests} requests)`)
  console.log(`  correct quotes      ${s.correct}/${s.requests}  ${percent(s.correct, s.requests)}`)
  console.log(`  ambiguities asked   ${s.asked}/${s.planted}  ${percent(s.asked, s.planted)}`)
  console.log(`  price fields        ${s.priceFields}`)
  console.log(`  text quotes found   ${s.quotesFound}/${s.quotes}`)
  console.log(`  image sizes priced  ${s.unaskedSizesPriced}  (AI left unasked: ${s.unaskedSizesRaw})`)
  console.log(`  extra questions     ${s.extraQuestions}`)
  console.log(`  failed runs         ${s.failed}`)
}

const failures: string[] = []
const dev = scoreSet('dev')
if (dev.scores.length > 0) {
  print('dev: tuning data, not the result', dev.summary)
  if (dev.stale.length > 0) console.log(`  stale runs          ${dev.stale.join(', ')}`)
  failures.push(...zeroToleranceMisses(dev.summary).map((miss) => `dev: ${miss}`))
  if (details) for (const s of dev.scores) console.log(s)
}

const holdout = scoreSet('holdout')
if (holdout.scores.length === 0) {
  console.log('\nholdout: not run')
} else {
  print('holdout', holdout.summary)
  for (const s of holdout.scores) {
    if (!s.correct) console.log(`  miss ${s.id}: ${s.problems.join('; ')}${s.missed.length ? `; not asked: ${s.missed.join(', ')}` : ''}`)
  }
  if (holdout.missing.length > 0) failures.push(`holdout: ${holdout.missing.length} runs missing`)
  if (holdout.stale.length > 0) failures.push(`holdout: hashes differ for ${holdout.stale.join(', ')}`)
  failures.push(...holdoutMisses(holdout.summary).map((miss) => `holdout: ${miss}`))
}

for (const failure of failures) console.error(`FAIL ${failure}`)
process.exitCode = failures.length > 0 ? 1 : 0
