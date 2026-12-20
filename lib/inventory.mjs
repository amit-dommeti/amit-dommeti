// Fictional sample. IDs are intentionally invalid VINs. Each group shares a comparison segment.
const groups = [
  // Year, model, trim, condition, fuel, paint order, asking prices
  [2026, 'RAV4', 'XSE', 'New', 'Plug-in hybrid', ['Blue','Silver','Gray','White','Green','Black','Red'],
    [39800, 42500, 43100, 44000, 45100, 45600, 36100]],
  [2025, 'NX', '450h+ Luxury', 'Used', 'Plug-in hybrid', ['Red','Black','White','Gray','Silver','Blue'],
    [44900, 46200, 46800, 47000, 48000, 49500]],
  [2025, 'RX', '450h+ Luxury', 'CPO', 'Plug-in hybrid', ['Silver','Blue','Green','Gray','White','Black'],
    [57900, 58200, 58750, 59100, 59900, 64300]],
  [2026, 'RAV4', 'Limited', 'New', 'Hybrid', ['Green','White','Blue','Gray','Black','Red'],
    [37400, 38000, 38300, 39750, 40750, 43500]],
  [2024, 'NX', '350 Premium', 'Used', 'Gas', ['Gray','Blue','Silver','Red','Black','White'],
    [32300, 33600, 33650, 34700, 35600, 36450]],
  [2024, 'RX', '350h Premium', 'Used', 'Hybrid', ['Black','White','Green','Gray','Blue','Red'],
    [41700, 42300, 43200, 43400, 44000, 46500]],
  [2026, 'NX', '350h', 'New', 'Hybrid', ['White','Red','Silver'], [47100, 48300, 49700]],
]
const sellers = [
  ['Cobalt Motor Co.', 'Atlanta', 5.2],
  ['Fernway Auto', 'Decatur', 8.1],
  ['Ember Motors', 'Marietta', 18.6],
  ['Ironwood Cars', 'Duluth', 25.5],
  ['Starling Auto', 'Smyrna', 12.3],
  ['Granite Lane', 'Athens', 62.4],
  ['Vista Grove', 'Roswell', 21.3],
]
const updated = '2026-06-18T16:00:00Z'
const previous = '2026-06-17T16:00:00Z'
const start = '2026-06-11T16:00:00Z'
const changed = '2026-06-14T16:00:00Z'
const changes = new Map([[1, 1500], [8, 800], [14, 600], [21, 950], [27, 400]])
const arrivals = new Set([3, 11, 17, 32])
const stickers = new Set([1, 4, 8, 10, 14, 19, 20, 30])

export function sample() {
  const cars = []
  groups.forEach(([year,model,trim,condition,fuel,paints,prices], group) => {
    prices.forEach((price,i) => {
      const id = cars.length + 1
      const vin = 'DEMO-' + String(id).padStart(3, '0')
      const [seller, city, distance] = sellers[(group + i) % sellers.length]
      const source = i === 4 ? 'Marketplace' : 'Dealer'
      const links = [{label: source, price}]
      if (i === 0) links.push({label: 'Marketplace', price: price + 500})
      const audio = stickers.has(id) || i % 3 !== 2 ? (model === 'RAV4' ? 'JBL' : 'Mark Levinson') : ''
      const drop = changes.get(id)
      const firstSeen = arrivals.has(id) ? updated : start
      const priceHistory = drop
        ? [[start, price + drop + 450, source], [changed, price + drop, source], [updated, price, source]]
        : [[firstSeen, price, source]]
      cars.push({
        vin, year, model, trim, condition, fuel, price, seller, city, distance, audio, source, links,
        state: 'GA', color: paints[i], drive: group === 4 ? 'FWD' : 'AWD',
        pickupOnly: id === 40, shipping: id === 40 ? 1200 : i === 5 ? 350 : 0,
        sticker: stickers.has(id), miles: condition === 'New' ? 8 + i : 12400 + 1800*i + 290*group,
        msrp: condition === 'New' ? Math.max(...prices) + 900 : null,
        certification: condition === 'CPO' ? 'Factory' : null,
        risk: id === 7 ? 'Accident reported' : '', accidentReported: id === 7,
        firstSeen, priceHistory, changedAt: drop ? updated : null, priceChange: drop ? -drop : null,
        interior: i % 2 ? 'Black' : 'Stone', transmission: 'Automatic',
        features: [
          'Blind spot monitor', 'Adaptive cruise', 'Heated front seats',
          ...(i % 2 === 0 ? ['Panoramic roof', 'Ventilated seats', '360° camera'] : ['Lane assist']),
          ...(i % 3 === 1 ? ['Head-up display', 'Advanced Park'] : []),
        ],
      })
    })
  })
  const local = cars.filter(c => !c.pickupOnly)
  const added = local.filter(c => c.firstSeen === updated).length
  const dropped = local.filter(c => c.priceChange < 0).length
  return {updated, cars, activity: {added, dropped, continuing: local.length - added, removed: 0, previousUpdated: previous}}
}
