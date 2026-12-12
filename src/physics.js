import { LENGTH, center, tangent, ground, width, altitude, mix, clamp, smooth } from "./course.js";
const { sin, cos, abs, atan, hypot, sign, min, max, exp } = Math;
export const ease = (v, target, hz, dt) => v + (target - v) * (1 - exp(-hz * dt));
export class Run {
  constructor(trees, gates, event) {
    this.trees = trees;
    this.gates = gates;
    this.event = event;
    this.reset();
  }
  reset() {
    Object.assign(this, {
      s: 0,
      o: 0,
      x: 0,
      v: 0,
      vs: 0,
      lat: 0,
      turn: 0,
      time: 0,
      streak: 0,
      score: 0,
      passes: 0,
      index: 0,
      peak: 0,
      crashes: 0,
      impact: 0,
      lock: 0,
      hitDir: 0,
      last: null,
      pitch: -0.245,
      yaw: 0,
      roll: 0,
      eye: ground(0, 0) + 1.57,
      fov: 69,
      tuck: 0,
      done: false,
    });
  }
  collide(side, kind) {
    this.v = Math.max(3.2, this.v * (kind === "tree" ? 0.36 : 0.48));
    this.turn = 0;
    this.lat = -side * max(4.35, this.v * 0.46);
    this.lock = 0.48;
    this.hitDir = side;
    this.streak = 0;
    this.crashes++;
    this.impact = 1;
    this.event(kind, this.crashes);
  }
  step(dt, steer, boost, brake) {
    if (this.done) return;
    let s0 = this.s,
      x0 = this.x;
    this.impact = max(0, this.impact - dt * 1.64);
    this.lock = max(0, this.lock - dt);
    const m = tangent(this.s),
      k = (tangent(this.s + 2) - tangent(this.s - 2)) * 0.25;
    let slope = (altitude(this.s - 1.5) - altitude(this.s + 1.5)) / 3;
    this.tuck = ease(this.tuck, brake ? 0 : boost ? 1 : 0, 4, dt);
    if (this.lock > 0) steer = -this.hitDir * 0.49;
    this.turn = ease(this.turn, steer, steer === 0 ? 15 : 9.8, dt);
    const target = brake
      ? 3.8
      : (16.2 + this.tuck * 15.2) *
        (1 + clamp(slope - 0.315, -0.17, 0.18) * 0.49) *
        (1 - 0.138 * abs(this.turn));
    let a = (target - this.v) * (brake ? 1.52 : this.v > target ? 0.62 : 0.426);
    this.v = clamp(this.v + clamp(a, -17, 10.8) * dt, 0, 34.5);
    this.peak = max(this.peak, this.v);
    const drift = clamp(-m * 0.166 - k * this.v * 0.232, -0.161, 0.161);
    let lateralTarget = this.v * (this.turn * (0.665 - 0.104 * smooth(12, 26, this.v)) + drift);
    if (this.lock < 0.36) this.lat = ease(this.lat, lateralTarget, steer === 0 ? 18 : 12.6, dt);
    this.o += this.lat * dt;
    // Solve for forward motion along the downhill centreline, accounting for sideslip and pitch.
    const vhat = clamp(this.lat / max(this.v, 0.1), -0.78, 0.78);
    const a2 = 1 + m * m + slope * slope;
    this.vs = this.v * max(0.23, (Math.sqrt(a2 - (1 + slope * slope) * vhat * vhat) - m * vhat) / a2);
    this.s = min(LENGTH, this.s + this.vs * dt);
    let w = width(this.s) - 0.47;
    if (abs(this.o) > w) {
      let side = sign(this.o);
      this.o = side * (w - 0.065);
      if (this.lock <= 0) this.collide(side, "net");
      else this.lat = -side * 3;
    }
    this.x = center(this.s) + this.o;
    for (let t of this.trees) {
      if (this.s < t.s - 1.2 || this.s > t.s + 1.2 || this.last === t) continue;
      let dx = t.x - this.x,
        dz = t.s - this.s;
      if (dx * dx + dz * dz < t.r * t.r) {
        let side = abs(dx) > 0.08 ? sign(dx) : sign(this.o) || 1;
        if (abs(t.x - side * (t.r + 0.09) - center(this.s)) > w - 0.05) side = sign(this.o) || 1;
        this.last = t;
        this.collide(side, "tree");
        this.x = t.x - side * (t.r + 0.09);
        this.o = this.x - center(this.s);
      }
    }
    let g = this.gates[this.index];
    if (g && this.s >= g.s) {
      this.index++;
      const at = mix(x0, this.x, clamp((g.s - s0) / max(this.s - s0, 0.0001)));
      if (abs(g.x - at) <= g.half) {
        this.streak++;
        this.passes++;
        let points = 100 + min(this.streak - 1, 6) * 25;
        this.score += points;
        this.event("gate", points);
      } else {
        this.streak = 0;
        this.event("miss", 0);
      }
    }
    this.time += dt;
    let ahead = clamp(9 + 0.4 * this.v, 10, 22);
    const dir = (center(this.s + ahead) - center(this.s - 1.7)) / (ahead + 1.7);
    const down = (altitude(this.s - 1) - altitude(this.s + ahead)) / (ahead + 1) / hypot(1, dir);
    let init = smooth(0, 14, this.s);
    const slopeTilt = atan(down);
    this.yaw = ease(this.yaw, atan(dir) + 0.28 * this.turn, 6.8, dt);
    this.pitch = ease(this.pitch, mix(-0.245, -0.062 - 0.805 * slopeTilt, init), 5.45, dt);
    this.roll = ease(this.roll, -this.turn * 0.102 + clamp(-k * this.v * 0.061, -0.045, 0.045), 5.4, dt);
    this.eye = ease(
      this.eye,
      ground(this.x, this.s) + 1.52 - 0.34 * this.tuck - 0.12 * abs(this.turn),
      22,
      dt,
    );
    this.fov = ease(this.fov, 69 + this.v * 0.412, 3, dt);
    if (this.s >= LENGTH) {
      this.done = true;
      this.event("finish", this.score);
    }
  }
}
