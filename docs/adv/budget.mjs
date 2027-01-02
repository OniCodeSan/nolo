// Reference model only. EUR cents, rates in basis points. No persistence or I/O.
function integer(n, min = 0, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new RangeError('INVALID_AMOUNT')
  return n
}

export function allocate({ dailyCents, days, googleBps }) {
  integer(dailyCents, 1)
  integer(days, 1, 366) // prototype limit
  integer(googleBps, 0, 10000)
  const total = integer(dailyCents * days)
  const google = Number((BigInt(total) * BigInt(googleBps) + 5000n) / 10000n)
  const schedule = Array.from({length: days}, (_, i) => {
    const share = Math.floor(google / days) + Number(i < google % days)
    return { day: i + 1, google: share, internal: dailyCents - share }
  })
  return { total, google, internal: total - google, schedule }
}

// One row per paid campaign and service day, already assigned to one area.
export function pool(rows) {
  const sums = new Map(), seen = new Map()
  for (const {campaignId, areaId, date, google, active} of rows) {
    if (!campaignId || !areaId || !date || typeof active !== 'boolean') throw Error('INVALID_ROW')
    const key = JSON.stringify([campaignId,date])
    const value = JSON.stringify([areaId,integer(google),active])
    if (seen.has(key)) {
      if (seen.get(key)!==value) throw Error('ALLOCATION_CONFLICT')
      continue
    }
    seen.set(key,value)
    if (!active) continue
    const bucket = JSON.stringify([areaId,date])
    sums.set(bucket,integer((sums.get(bucket) ?? 0) + google))
  }
  return Array.from(sums, ([key,reserved]) => {
    const [areaId,date] = JSON.parse(key)
    return {areaId,date,reserved}
  })
}

// Open commitments exclude amounts already settled. Missing spend never frees funds.
export function reconcile({reserved, open, spent, paused=false}) {
  integer(reserved)
  integer(open)
  if (spent == null) return {state:'pending',available:0}
  const balance = reserved - integer(open + integer(spent))
  if (balance < 0) return {state:'overrun',available:0,deficit:-balance}
  if (paused) return {state:'paused',available:0}
  return {state:balance ? 'ready':'exhausted',available:balance}
}
