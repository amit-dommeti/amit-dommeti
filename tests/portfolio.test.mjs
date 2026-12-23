import test from "node:test";
import { minuteBudget, routingResult } from "../portfolio/routing.mjs";
import assert from "node:assert/strict";
import { readingNook } from "../portfolio/roomedit.mjs";
import chairs from "../portfolio/lib/chairs.mjs";
import lamps from "../portfolio/lib/lamps.mjs";
import { sample } from "../portfolio/lib/inventory.mjs";
import { grade, rates, rating, threshold } from "../portfolio/lib/market.mjs";
import { makeLoop } from "../portfolio/lib/loops.mjs";
import { analyze, classify, KeyGate } from "../portfolio/lib/analysis.mjs";
import { draftChecks } from "../portfolio/lib/review.mjs";
import { example } from "../portfolio/lib/example.mjs";
import { schedule, deferrals, previewCut } from "../portfolio/lib/plan.mjs";

test("the three suggested routing scores show an error, a passing sample and excess review", () => {
  const open = routingResult(80);
  assert.equal(open.auto, 80);
  assert.equal(open.wrong, 4);
  assert.equal(open.decision, "Hold");
  const balanced = routingResult(92);
  assert.equal(balanced.auto, 56);
  assert.equal(balanced.wrong, 0);
  assert.equal(balanced.minutes, 88);
  assert.ok(balanced.passes);
  const cautious = routingResult(99);
  assert.equal(cautious.wrong, 0);
  assert.ok(cautious.minutes > minuteBudget);
  assert.equal(cautious.decision, "Over budget");
});

test("the routing counts partition the batch and both launch checks apply at every cutoff", () => {
  const passingScores = [];
  for (let threshold = 70; threshold <= 100; threshold++) {
    const r = routingResult(threshold);
    if (r.passes) passingScores.push(threshold);
    assert.equal(r.total, 100);
    assert.equal(r.correct + r.wrong, r.auto);
    assert.equal(r.auto + r.review, r.total);
    assert.equal(r.minutes, 2 * r.review);
    assert.equal(r.passes, r.wrong === 0 && r.minutes <= minuteBudget);
  }
  assert.deepEqual(passingScores, [92]);
  assert.equal(routingResult(100).accuracy, null);
});

test("Roomedit can keep either favorite with a single swap under $300", () => {
  const start = readingNook();
  assert.equal(start.subtotal, 36277);
  assert.equal(start.remaining, -6277);
  const keepChair = readingNook(start.chair.id, "lamp-2");
  const keepLamp = readingNook("chair-3", start.lamp.id);
  assert.equal(keepChair.remaining, 3224);
  assert.equal(keepLamp.remaining, 2901);
  assert.equal(keepChair.chair.id, start.chair.id);
  assert.equal(keepLamp.lamp.id, start.lamp.id);
});

test("Roomedit pairs the correct art and prices across all 16 combinations", () => {
  assert.equal(chairs.length, 4);
  assert.equal(lamps.length, 4);
  for (const chair of chairs) {
    for (const lamp of lamps) {
      const result = readingNook(chair.id, lamp.id);
      assert.ok(result.chair.height > 0 && result.lamp.height > 0);
      assert.equal(result.chair.image, "./assets/" + chair.id + ".webp");
      assert.equal(result.lamp.image, "./assets/" + lamp.id + ".webp");
      assert.equal(result.subtotal, Math.round((chair.price + lamp.price) * 100));
      assert.equal(result.remaining, 30000 - result.subtotal);
    }
  }
  assert.throws(() => readingNook("lamp-2", "chair-1"), /Unknown chair/);
});

test("Motorlist keeps the top rating through $680 and needs $320 off a $1,000 fee", () => {
  const car = grade(sample().cars).find((c) => c.vin === "DEMO-001");
  assert.equal(car.median, 44000);
  const room = threshold(car) - car.price;
  assert.equal(room, 680);
  assert.equal(rates[rating(car, room)], "STEAL");
  assert.equal(rates[rating(car, room + 1)], "Good deal");
  assert.equal(rates[rating(car, 1000)], "Good deal");
  assert.equal(car.price + 1000 - threshold(car), 320);
});

test("Settle analyzes the audio and waits for three readings before switching keys", () => {
  const gate = new KeyGate();
  const sampleRate = 22050;
  const roots = [];
  for (const index of [0, 1]) {
    const audio = makeLoop(index, sampleRate);
    // Use separate, nonoverlapping sections of each four-bar phrase.
    for (let i = 0; i < 3; i++) {
      const frame = audio.subarray(
        (i * audio.length) / 3,
        ((i + 1) * audio.length) / 3,
      );
      const estimate = analyze(frame, sampleRate);
      assert.equal(estimate?.mode, "minor");
      assert.equal(estimate.agrees, true);
      assert.equal(estimate.model.root, estimate.root);
      roots.push(gate.push(estimate)?.root ?? null);
    }
  }
  // C = 0. Keep F-sharp (6) under the fingers until D (2) is stable.
  assert.deepEqual(roots, [null, null, 6, 6, 6, 2]);
});

test("Relationship Copilot distinguishes a wrong name from a missing day", () => {
  const recipient = { name: "Maya Patel" };
  const initial = draftChecks(
    "Hi Ari, are you free for coffee [day]?",
    recipient,
  );
  assert.equal(initial.length, 2);
  assert.ok(initial.some((flag) => /greeting/i.test(flag)));
  const partial = draftChecks(
    "Hi Maya, are you free for coffee [day]?",
    recipient,
  );
  assert.equal(partial.length, 1);
  assert.match(partial[0], /placeholder/i);
  assert.deepEqual(
    draftChecks("Hi Maya, are you free for coffee Thursday?", recipient),
    [],
  );
});

test("Idea-to-App can recover day seven in two ways without removing the calculator", () => {
  const items = example.mvpFeatures.map((f, i) => ({ ...f, selected: i < 4 }));
  assert.equal(schedule(items).days.length, 9);
  const options = deferrals(items);
  assert.deepEqual(
    options.map((o) => o.names),
    [["Collect a deposit"], ["Share a proposal"]],
  );
  for (const option of options) {
    const { next, previous } = previewCut(items, option);
    assert.equal(schedule(next).days.length, 7);
    assert.ok(next.find((f) => f.name === "Calculate a quote").selected);
    assert.deepEqual(previous, items);
  }
});

test("a model disagreement blocks a strong template reading", () => {
  const gate = new KeyGate();
  const reading = classify([1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0]);
  assert.equal(reading.root, 0);
  assert.ok(reading.confidence >= gate.minConfidence);
  assert.equal(reading.model.root, 5);
  assert.equal(reading.agrees, false);
  for (let i = 0; i < gate.required; i++) {
    assert.equal(gate.push(reading), null);
    assert.equal(gate.count, 0);
  }
});
