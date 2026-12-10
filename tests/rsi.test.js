import test from "node:test";
import assert from "node:assert/strict";
import { calculateWilderRsi, describeRsi, describeRsiAlignment, parseCloseSeries, parseHistoricalSeries } from "../src/rsi.js";

test("Wilder RSI returns 100 for a strictly rising series", () => {
  assert.equal(calculateWilderRsi([1, 2, 3, 4, 5, 6, 7, 8], 7), 100);
});

test("Wilder RSI returns 0 for a strictly falling series", () => {
  assert.equal(calculateWilderRsi([8, 7, 6, 5, 4, 3, 2, 1], 7), 0);
});

test("Wilder RSI returns 50 for an unchanged series", () => {
  assert.equal(calculateWilderRsi([5, 5, 5, 5, 5, 5, 5, 5], 7), 50);
});

test("Wilder RSI refuses a series that is too short", () => {
  assert.equal(calculateWilderRsi([1, 2, 3], 7), null);
});

test("Wilder RSI refuses non-positive or invalid closes", () => {
  assert.equal(calculateWilderRsi([1, 2, 0, 4], 2), null);
  assert.throws(() => parseCloseSeries("10, 11; nope"), /nombre positif/);
});

test("close parser accepts comma, semicolon, and newline separators", () => {
  assert.deepEqual(parseCloseSeries("10, 11; 12\n13"), [10, 11, 12, 13]);
});

test("historical CSV accepts dated close rows and normalizes timestamps", () => {
  const result = parseHistoricalSeries("date;close\n2026-12-01;10.5\n2026-12-02;11");
  assert.equal(result.length, 2);
  assert.equal(result[0].close, 10.5);
  assert.equal(result[1].date, "2026-12-02T00:00:00.000Z");
});

test("historical CSV rejects duplicate or out-of-order dates", () => {
  assert.throws(() => parseHistoricalSeries("date,close\n2026-12-02,11\n2026-12-01,10"), /strictement croissantes/);
  assert.throws(() => parseHistoricalSeries("date,close\n2026-12-01,10\n2026-12-01,11"), /strictement croissantes/);
});

test("historical CSV rejects malformed rows and non-positive prices", () => {
  assert.throws(() => parseHistoricalSeries("date;close\nnot-a-date;10"), /date ou cours incorrect/);
  assert.throws(() => parseHistoricalSeries("2026-12-01;0"), /date ou cours incorrect/);
});

test("RSI alignment reports convergence and insufficient data", () => {
  assert.equal(describeRsiAlignment([50, 54, 51]).label, "Convergence forte");
  assert.equal(describeRsiAlignment([10, 50, 90]).label, "Divergence marquée");
  assert.equal(describeRsiAlignment([null, 50, 51]).spread, null);
});

test("RSI descriptions use the configured 30/40/60 zones", () => {
  assert.equal(describeRsi(30), "Sous 30 · zone basse");
  assert.equal(describeRsi(35), "30–40 · zone faible");
  assert.equal(describeRsi(50), "40–60 · zone neutre");
  assert.equal(describeRsi(65), "Au-dessus de 60 · zone forte");
});
