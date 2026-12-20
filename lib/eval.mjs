// A controlled offline experiment. Each row represents one labeled message.
// The score orders predictions. It is not a calibrated probability.
const misses = [
  [
    74,
    "A card I closed is still on this statement.",
    "Delivery",
    "Account history",
  ],
  [
    78,
    "I need my old card removed from my phone.",
    "Replacements",
    "Digital wallet",
  ],
  [
    82,
    "The card arrived but I never requested it.",
    "Delivery",
    "Account safety",
  ],
  [
    85,
    "Please stop whoever is using my card.",
    "Card controls",
    "Account safety",
  ],
  [
    88,
    "I recognize the shop, but only one of these two entries.",
    "Receipts",
    "Payment investigation",
  ],
  [
    91,
    "My card works, but that cash withdrawal isn’t mine.",
    "Cash access",
    "Account safety",
  ],
];

export const messages = Array.from({ length: 100 }, (_, i) => {
  // Two observations per score up to 98. The rest score 99.
  const score = Math.min(99, 70 + Math.floor(i / 2));
  const miss = i % 2 === 0 && misses.find(([s]) => s === score);
  return {
    id: i + 1,
    score,
    wrong: !!miss,
    example: miss ? miss.slice(1) : null,
  };
});

export function evaluate(threshold, rows = messages) {
  if (!Number.isInteger(threshold) || threshold < 70 || threshold > 100)
    throw new RangeError("Choose a whole score between 70 and 100.");
  const total = rows.length;
  const sent = rows.filter((row) => row.score >= threshold);
  const auto = sent.length,
    review = total - auto,
    wrong = sent.filter((row) => row.wrong).length;
  const correct = auto - wrong;
  return {
    total,
    correct,
    wrong,
    review,
    minutes: review * 2,
    auto,
    accuracy: auto ? (100 * correct) / auto : null,
  };
}
export const clears = (result) =>
  result.total > 0 && result.wrong === 0 && result.minutes <= 90;
