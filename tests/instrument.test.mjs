import assert from "node:assert/strict";
import { test } from "node:test";
import { comparison, detectPads, preview } from "../portfolio/instrument.mjs";
import { makeLoop } from "../portfolio/lib/loops.mjs";

test("the same four inputs follow the detected key of each recording", () => {
  const first = preview(0);
  const second = preview(1);
  assert.equal(first.key, "F♯ minor");
  assert.equal(second.key, "D minor");
  for (const track of [first, second]) {
    assert.equal(track.checks, 3);
    assert.deepEqual(
      track.pads.map((p) => p.shortcut),
      ["A", "D", "G", "K"],
    );
  }
  assert.deepEqual(
    first.pads.map((p) => p.note),
    [66, 69, 73, 78],
  );
  assert.deepEqual(
    second.pads.map((p) => p.note),
    [62, 65, 69, 74],
  );
  assert.deepEqual(
    first.pads.map((p) => p.label),
    ["F♯", "A", "C♯", "F♯"],
  );
  assert.deepEqual(
    second.pads.map((p) => p.label),
    ["D", "F", "A", "D"],
  );
});

test("insufficient or conflicting audio cannot supply a made-up key", () => {
  const rate = 8000;
  const samples = new Float32Array(rate * 9);
  assert.equal(detectPads(samples, rate), null);
  function chord(i, notes) {
    return notes.reduce((sum, note) => {
      const hz = 440 * 2 ** ((note - 69) / 12);
      return sum + 0.2 * Math.sin((2 * Math.PI * hz * i) / rate);
    }, 0);
  }
  const c = samples.map((_, i) => chord(i, [60, 64, 67]));
  assert.equal(detectPads(c, rate).key, "C major");
  assert.equal(detectPads(c.subarray(0, rate * 8), rate), null);
  const change = c.map((sample, i) =>
    i < 6 * rate ? sample : chord(i, [57, 60, 64]),
  );
  assert.equal(detectPads(change, rate), null);
});

test("the preview mixes actual tones over two bars of the original loop at the indicated times", () => {
  for (const index of [0, 1]) {
    const { data, pads, rate, bpm, waveform } = preview(index);
    const beat = 60 / bpm;
    const original = makeLoop(index, rate);
    assert.equal(data.length, Math.round(8 * beat * rate));
    assert.equal(Math.abs(data.at(-1)), 0);
    assert.ok(data.every((x) => Math.abs(x) < 1));
    assert.equal(Math.max(...waveform), 1);
    assert.equal(data[400], Math.fround(0.43 * original[400]));
    pads.forEach((pad, i) => {
      const first = Math.round(pad.start * rate);
      assert.equal(first, Math.round((2 + i) * beat * rate));
      assert.equal(Math.round((pad.end - pad.start) * rate), pad.tone.length);
      assert.ok(pad.tone.some((x) => Math.abs(x) > 0.1));
      for (let j = 0; j < pad.tone.length; j += 67) {
        const expected = 0.43 * original[first + j] + pad.tone[j];
        assert.ok(Math.abs(data[first + j] - expected) < 1e-6);
      }
    });
  }
});

test("one press plays both complete phrases and changes the display on the exact audio boundary", () => {
  const { data, at } = comparison();
  const first = preview(0),
    second = preview(1);
  const boundary = first.data.length / first.rate;
  assert.equal(data.length, first.data.length + second.data.length);
  assert.deepEqual(data.subarray(0, first.data.length), first.data);
  assert.deepEqual(data.subarray(first.data.length), second.data);
  assert.equal(at(0).track, first);
  assert.equal(at(boundary - 1 / first.rate).track, first);
  assert.equal(at(boundary).track, second);
  assert.equal(at(boundary).time, 0);
  for (const pad of second.pads) {
    const pos = at(boundary + pad.start);
    assert.equal(pos.track, second);
    assert.ok(Math.abs(pos.time - pad.start) < 1e-9);
  }
});
