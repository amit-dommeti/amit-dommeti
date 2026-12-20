// A rating compares one offer against the *other* eligible vehicles in its market.
export const money = n => n == null ? '—' : '$' + Math.round(n).toLocaleString('en-US')
export const count = n => n.toLocaleString('en-US')
export const name = c => [c.year, c.model === 'RAV4' ? 'Toyota RAV4' : 'Lexus ' + c.model, c.trim].join(' ')
export const cost = c => c.price + (Number(c.shipping) || 0)
export const spot = c => c.pickupOnly ? 'Atlanta pickup' : c.city + ', ' + c.state
export const rates = ['STEAL', 'Good deal', 'Fair price', 'High price', 'Bad deal', 'Limited data', 'Check history']

function comparable(c) {
  return !c.risk && !c.pickupOnly && c.drive && c.fuel && c.fuel !== 'Unlisted'
    && c.trim && !['Trim unlisted', 'Base'].includes(c.trim)
    && (c.condition !== 'CPO' || c.certification)
    && (c.condition === 'New' || Number.isFinite(c.miles))
}

function segment(c) {
  const program = c.condition === 'CPO' ? c.certification : ''
  return [c.year, c.model, c.trim, c.fuel, c.condition, c.drive, program].join('|')
}

function sameMileageBand(a, b) {
  return a.condition === 'New' || Math.abs(a.miles - b.miles) <= 15000
}

function median(sorted) {
  const mid = sorted.length / 2
  return Math.round((cost(sorted[Math.floor(mid)]) + cost(sorted[Math.ceil(mid) - 1])) / 2)
}

// Both the calculator and the fee slider use this same ceiling. Prices are in whole USD.
export function threshold(c, shipping = c.shipping || 0) {
  if (!c.median || c.risk || c.pickupOnly || (c.condition === 'New' && !c.msrp)) return null
  const stickerLimit = c.condition === 'New' ? c.msrp - 1 : Infinity
  const target = Math.min(Math.floor(c.median * 92 / 100), c.median - 3000, stickerLimit)
  return target > shipping ? Math.floor(target - shipping) : null
}

export function rating(c, extra = 0) {
  if (c.risk) return 6
  if (!c.median || c.pickupOnly) return 5
  const discount = (c.median - cost(c) - extra) / c.median
  const ceiling = threshold(c)
  if (ceiling != null && c.price + extra <= ceiling) return 0
  if (discount >= .03) return 1
  if (discount <= -.08) return 4
  if (discount <= -.03) return 3
  return 2
}

export function grade(rows) {
  const groups = new Map()
  const ids = new Set()
  for (const c of rows) {
    if (!c.vin || ids.has(c.vin)) throw new Error('Expected one offer per vehicle ID')
    if (!Number.isFinite(c.price) || c.price <= 0) throw new Error('Expected positive asking prices')
    ids.add(c.vin)
    if (!comparable(c)) continue
    const key = segment(c)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(c)
  }

  return rows.map(c => {
    const group = comparable(c) ? groups.get(segment(c)) : []
    const peers = group.filter(p => p.vin !== c.vin && sameMileageBand(c,p))
      .sort((a,b) => cost(a) - cost(b))
    const sellers = new Set(peers.map(p => p.seller))
    const benchmark = peers.length >= 4 && sellers.size >= 2 ? median(peers) : null
    const diff = benchmark ? benchmark - cost(c) : 0
    const result = {
      ...c, peers, median: benchmark, diff, pct: benchmark ? diff / benchmark : 0,
      stickerCheck: c.condition === 'New' && !(c.msrp > cost(c)),
    }
    return { ...result, rate: rating(result) }
  })
}
