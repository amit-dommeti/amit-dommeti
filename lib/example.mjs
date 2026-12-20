// A hand-written example. Only explicit generation sends text to the server.
export const example = {
  idea: 'I want to help freelance photographers turn client texts into price quotes. Maybe add a booking calendar, invoicing and a way to take deposits.',
  productSummary: 'Quote a photo shoot in minutes.',
  targetUser: 'Independent photographers who price each shoot from scratch.',
  whyNow: 'A photographer will send a quote faster if the first draft already includes their rates.',
  pilot: 'Ask five photographers to quote a past job. Continue if at least three get a sendable price in under five minutes without fixing the math.',
  mvpFeatures: [
    {name: 'Save a rate card', days: 1},
    {name: 'Calculate a quote', days: 2},
    {name: 'Share a proposal', days: 2, short: 'proposal sharing',
      impact: 'Send the quote by hand and test a mock deposit. Time the pricing step separately.'},
    {name: 'Collect a deposit', days: 2, short: 'deposits',
      impact: 'Test quote speed and PDF delivery. Leave payment intent for a later pilot.'},
    {name: 'Sync a calendar', days: 3, short: 'calendar sync',
      impact: 'Check availability manually before quoting.'}
  ],
  techStack: ['HTML form for rates and hours', 'JavaScript for totals in cents', 'Browser print view for PDF proposals'],
  landingPageHeadline: 'Send the quote before you pack your camera.',
  callToAction: 'Price a shoot'
};
