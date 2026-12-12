import { test } from "node:test";
import assert from "node:assert/strict";
import { generateGates, center, width, LENGTH } from "../src/course.js";
import { Run } from "../src/physics.js";

const dt = 1 / 120;
const gates = generateGates();

test("Each gate scores at both inner edges and rejects both outer edges", () => {
  assert.equal(gates.length, 41);
  for (const g of gates)
    for (const sign of [-1, 1])
      for (const shift of [-0.02, 0.02]) {
        const events = [];
        const run = new Run([], gates, (k) => events.push(k));
        const offset = sign * (g.half + shift);
        Object.assign(run, { index: g.i, s: g.s - 0.0001, x: g.x + offset, o: g.offset + offset, v: 34 });
        run.step(dt, sign, true, false);
        run.step(dt, sign, true, false);
        assert.deepEqual(events, [shift > 0 ? "miss" : "gate"], "gate " + (g.i + 1));
        assert.equal(run.score, shift > 0 ? 0 : 100);
      }
});

test("Impacts reduce speed and clear the streak without repeated hits", () => {
  for (const kind of ["net", "tree"])
    for (const sign of [-1, 1]) {
      const events = [];
      const s = 20;
      const tree = { x: center(s) + sign * 7, s, r: 0.8 };
      const run = new Run(kind === "tree" ? [tree] : [], gates, (k) => events.push(k));
      const o = sign * (kind === "tree" ? 7 : width(s));
      Object.assign(run, { index: 1, s, x: center(s) + o, o, v: 28, streak: 5 });
      for (let i = 0; i < 24; i++) run.step(dt, 0, false, false);
      assert.deepEqual(events, [kind]);
      assert.ok(run.v < 16);
      assert.equal(run.streak, 0);
      assert.equal(run.crashes, 1);
      assert.ok(run.lat * sign < 0);
    }
});

test("Full slalom, score cap, finish and reset", () => {
  let finishes = 0;
  const run = new Run([], gates, (k) => {
    if (k === "finish") finishes++;
  });
  let steer = 0;
  for (let i = 0; i < 120 * 180 && !run.done; i++) {
    if (i % 24 === 0) {
      const error = (gates[run.index]?.offset ?? 0) - run.o - run.lat * 0.17;
      steer = Math.abs(error) < 0.55 ? 0 : Math.sign(error);
    }
    run.step(dt, steer, true, false);
  }
  run.step(dt, 0, false, false);
  assert.equal(finishes, 1);
  assert.equal(run.s, LENGTH);
  assert.equal(run.passes, 41);
  assert.equal(run.score, 9725);
  run.reset();
  assert.equal(run.score, 0);
  assert.equal(run.time, 0);
  assert.equal(run.done, false);
});
