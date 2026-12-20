// One decision per day, one builder. The first and last days stay protected.
export const capacity = 5;
const isText = x => typeof x === 'string' && x.trim().length > 0;
export function validPlan(p) {
  return p && ['productSummary', 'targetUser', 'whyNow', 'pilot', 'landingPageHeadline',
    'callToAction'].every(k => isText(p[k])) &&
    Array.isArray(p.techStack) && p.techStack.length > 0 && p.techStack.every(isText) &&
    Array.isArray(p.mvpFeatures) && p.mvpFeatures.length >= 3 && p.mvpFeatures.length <= 6 &&
    p.mvpFeatures.every(f => isText(f.name) && Number.isInteger(f.days) && f.days >= 1 && f.days <= 3);
}

export function shortlist(features) {
  let left = capacity;
  return features.map(item => {
    const selected = item.days <= left;
    if (selected) left -= item.days;
    return { ...item, selected };
  });
}

export function schedule(items) {
  const work = items.flatMap((item, i) => item.selected
    ? Array.from({length: item.days}, () => ({ name: item.name, index: i })) : []);
  const balance = capacity - work.length;
  const days = [{name:'Check assumptions', index:-1}, ...work];
  while (days.length < capacity + 1) days.push({name:'Buffer', index:-2});
  days.push({name:'Test with users', index:-1});
  return {days, balance, used:work.length};
}

// Keep the first two ranked features intact. There are at most four others.
// With the lowest priority in bit 0, increasing masks prefer preserving
// higher-ranked work. Ignore sets that include an unnecessary cut.
export function deferrals(items) {
  const needed = -schedule(items).balance;
  if (needed <= 0) return [];
  const optional = items.map((item,index) => ({...item,index}))
    .slice(2).filter(item => item.selected).reverse();
  const options = [];
  for (let mask = 1; mask < 2 ** optional.length && options.length < 2; mask++) {
    const cuts = optional.filter((_, i) => mask & (1 << i));
    const days = cuts.reduce((sum, f) => sum + f.days, 0);
    if (days < needed || cuts.some(f => days - f.days >= needed)) continue;
    options.push({indices:cuts.map(f => f.index), names:cuts.map(f => f.name), days});
  }
  return options;
}

// Select by position, not by title. Two generated features can share a name.
// The UI drops this single undo snapshot on the next manual edit or new plan.
export function previewCut(items, option) {
  const previous = items.map(f => ({...f}));
  const next = items.map((f,i) => option.indices.includes(i) ? {...f, selected:false} : {...f});
  const cuts = option.indices.map(i => items[i]);
  const title = cuts.map(f => f.short || '“' + f.name + '”').join(' + ');
  let impact = cuts.map(f => f.impact).filter(Boolean).join(' ');
  if (impact && next.slice(0,2).some(f => !f.selected)) {
    impact = 'Restore the rate card and calculator before testing automated pricing.';
  }
  return {previous, next, title, impact, days:option.days};
}

export function status({balance, used}) {
  if (!used) return 'Select a feature';
  if (!balance) return 'At capacity';
  const n = Math.abs(balance);
  return n + ' day' + (n === 1 ? '' : 's') + (balance < 0 ? ' over' : ' free');
}

// Export the same schedule that was reviewed, including the overflow.
export function markdown(p, items, source, decision) {
  const timeline = schedule(items);
  const text = value => value.replace(/\s+/g, ' ').trim().replace(/[\\`*_{}\[\]<>#~!|]/g, '\\$&');
  const bullets = entries => entries.map(x => '- ' + text(x)).join('\n') || 'None';
  const scope = selected => bullets(items.filter(x => x.selected === selected).map(x => x.name +
      ' (' + x.days + (x.days === 1 ? ' day)' : ' days)')));
  return [
    '# ' + text(p.productSummary), text(source) + ' · Effort estimates are provisional.',
    '## First user', text(p.targetUser), '## Working hypothesis', text(p.whyNow),
    '## Pilot and decision rule', text(p.pilot),
    ...(decision ? ['## Scope decision', text('Deferred ' + decision.title + ' to keep the day 7 pilot. ' + decision.impact)] : []),
    '## Selected', scope(true), '## Deferred', scope(false),
    '## Schedule', timeline.used + ' of 5 build days · ' + status(timeline),
    timeline.days.map((d, i) => (i+1) + '. ' + text(d.name)).join('\n'),
    '## Suggested tools', bullets(p.techStack),
    '## Landing page draft', text(p.landingPageHeadline), text(p.callToAction)
  ].join('\n\n') + '\n';
}
