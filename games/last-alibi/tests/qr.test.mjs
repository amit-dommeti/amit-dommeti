import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { qrSVG } from "../game/qr.mjs";

const base = "https://mafia-last-alibi.example.org/?room=";

test("guest links match symbols independently read by ZBar", () => {
  // Golden paths were rasterized with librsvg and Cairo, then decoded by
  // ZBar at 180, 215, 272 and 480 px. Re-scan before updating these cases.
  for (const [link, digest] of [
    [
      base + "ABCDEF",
      "6b45f649ef12a03e16cde3715ea9d8b0e1f7fce52114c35526e9700b5034fd26",
    ],
    [
      base + "ZZZZZZ",
      "0a0da2255e788f6069de6990378cd1786ba4814bdbccb23ab37d2cbccb33aacb",
    ],
    [
      "https://a.a/".padEnd(180, "z"),
      "4f58f4390825aa2c600a1dcf710c4835d8a18fc26dca393c7a610f48a096bfc4",
    ],
  ]) {
    const svg = qrSVG(link);
    const path = svg.match(/ d="([^"]+)"/)[1];
    assert.equal(createHash("sha256").update(path).digest("hex"), digest);
    assert.equal(qrSVG(link), svg);
  }
});

test("QR scales to the host screen and keeps four modules clear on all sides", () => {
  for (const length of [14, 26, 42, 62, 84, 106, 122, 152, 180]) {
    const svg = qrSVG("https://a.a/".padEnd(length, "z"));
    const [, width, height] = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
    assert.equal(width, height);
    assert.doesNotMatch(svg.split(">")[0], /\b(?:width|height)=/);
    assert.match(svg, /<rect width="100%" height="100%" fill="#fff"/);
    assert.match(svg, /<path fill="#000" d="M4 4h7v1h-7z/);
    const bars = [...svg.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)];
    assert.ok(bars.length > 90);
    for (const [, x, y, n] of bars) {
      assert.ok(+x >= 4 && +x + +n <= width - 4);
      assert.ok(+y >= 4 && +y < height - 4);
    }
  }
});

test("invalid links and overlong links fall back cleanly", () => {
  for (const link of [
    null,
    "",
    "no space",
    "javascript:alert(1)",
    "https://u:p@example.org",
  ]) {
    assert.throws(() => qrSVG(link), TypeError);
  }
  assert.throws(() => qrSVG(base.padEnd(181, "x")), RangeError);
  assert.throws(() => qrSVG(base + "🂡".repeat(40)), RangeError);
  assert.doesNotMatch(
    qrSVG(base + '"><script>evil()</script>'),
    /<script|evil|example/,
  );
});
