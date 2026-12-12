import * as T from "three";
import { SkiAudio } from "./sound.js";
import { makeCourse } from "./courseObjects.js";
import { makeSky, noiseMap } from "./alpine.js";
import { makeSnow } from "./terrain.js";
import { makePowder } from "./powder.js";
import { makeLift } from "./lift.js";
import { LENGTH, center, ground, width, clamp, generateGates } from "./course.js";
import { Run } from "./physics.js";
const $ = (id) => document.getElementById(id),
  text = (id, n) => {
    let s = String(n);
    if ($(id).textContent !== s) $(id).textContent = s;
  };
const { sin, cos, abs, max, min, round } = Math;
const key = new Set(),
  audio = new SkiAudio();
let mode = "ready",
  back = false,
  ptr = null,
  muted = false,
  steer = 0,
  notice = 0,
  hold = 0,
  previous = 0,
  acc = 0;
const surface = document.createElement("canvas");
const context = surface.getContext("webgl2", {
  antialias: true,
  powerPreference: "high-performance",
  alpha: false,
});
if (!context) {
  text("boot", "无法开启 WebGL 2，请使用支持硬件加速的浏览器。");
  throw Error("WebGL 2 unavailable");
}
const renderer = new T.WebGLRenderer({
  canvas: surface,
  context,
  antialias: true,
  powerPreference: "high-performance",
  alpha: false,
});
const canvas = renderer.domElement;
document.body.appendChild(canvas);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(69, 1, 0.061, 690);
scene.fog = new T.FogExp2(0xd3e5f2, 0.0049);
const sun = new T.DirectionalLight(0xfff3df, 2.1);
sun.position.set(-0.54, 0.59, -0.6);
scene.add(new T.HemisphereLight(0xc9e1ff, 0xb1c6e7, 1.5), sun);
const noise = noiseMap(),
  gates = generateGates();
makeSky(renderer, scene, noise);
const snow = makeSnow(scene, noise, gates, renderer.capabilities.maxTextureSize),
  lift = makeLift(T, scene, center, ground, LENGTH);
const course = makeCourse(scene, snow.shade, gates),
  powder = makePowder(scene),
  run = new Run(snow.trees, gates, event);
const hud = $("hud");
function dial() {
  let svg = "";
  function pt(i, r) {
    let a = ((136 + (i * 268) / 60) * Math.PI) / 180;
    return (100 + r * cos(a)).toFixed(2) + " " + (100 + r * sin(a)).toFixed(2);
  }
  function arc(id, start, end, color, width, r = 92) {
    svg +=
      '<path id="' +
      id +
      '" fill="none" d="M' +
      pt(start, r) +
      " A" +
      r +
      " " +
      r +
      " 0 " +
      (end - start > 40 ? 1 : 0) +
      " 1 " +
      pt(end, r) +
      '" stroke="' +
      color +
      '" stroke-width="' +
      width +
      '"/>';
  }
  arc("dim", 0, 60, "#ffffff61", 5);
  arc("danger", 49, 60, "#ff5929", 5);
  arc("needle", 0, 60, "#ff4d18", 6.5);
  for (let i = 0; i <= 60; i++) {
    let big = i % 5 === 0;
    svg +=
      '<path d="M' +
      pt(i, 84) +
      " L" +
      pt(i, big ? 71 : 78) +
      '" stroke="' +
      (i > 49 ? "#ff5929" : big ? "white" : "#ffffffaf") +
      '" stroke-width="' +
      (big ? 2.4 : 1.2) +
      '"/>';
  }
  $("dial").innerHTML = svg;
  let len = $("needle").getTotalLength();
  $("needle").style.strokeDasharray = len;
  return (v) => {
    $("needle").style.strokeDashoffset = (1 - clamp(v / 125)) * len;
  };
}
let setDial = dial();
text("total", gates.length);
let pad = (x) => String(x).padStart(2, "0");
function timeStr(t) {
  let c = Math.floor(t * 100 + 0.0001);
  return pad(Math.floor(c / 6000)) + ":" + pad(Math.floor(c / 100) % 60) + "." + pad(c % 100);
}
function change(state) {
  mode = state;
  document.body.dataset.state = mode;
  let paused = mode === "paused",
    over = mode === "finished";
  $("pause").disabled = mode === "ready" || over;
  $("pauseIco").setAttribute("d", paused ? "M7 5l11 7-11 7z" : "M8 6v12M16 6v12");
  $("pause").title = paused ? "继续滑行 (P)" : "暂停 (P)";
  $("pause").setAttribute("aria-label", $("pause").title);
  if (mode !== "running") {
    ptr = null;
    steer = 0;
    back = false;
    audio.update(run.v, 0, 0, false, 0);
  }
  if (paused || over) {
    text("overline", paused ? "ALPINE RUSH   /   PAUSED" : "ALPINE RUSH   /   FINISH");
    text("headline", paused ? "已暂停" : "冲线成功");
    $("details").innerHTML = paused
      ? "方向键左右转向，↑ 加速，↓ 减速<br>按住鼠标左右拖动，同时加速<br>穿过两面同色旗得分，连续过门有加分<br>按住 V 回望 · M 开关声音 · R 重新开始"
      : "<b>" +
        run.score +
        " 分</b>　用时 " +
        timeStr(run.time) +
        "<br>通过 " +
        run.passes +
        " / " +
        gates.length +
        " 道旗门　碰撞 " +
        run.crashes +
        " 次<br>最高时速 " +
        round(run.peak * 3.6) +
        " km/h";
    text("continue", paused ? "继续滑行" : "再滑一次");
  }
}
function go(restart = false) {
  audio.unlock();
  if (restart || mode === "finished" || mode === "ready") {
    run.reset();
    powder.clear();
    ptr = null;
    steer = 0;
    notice = 0;
    hold = 0;
    back = false;
    $("popup").hidden = true;
  }
  previous = performance.now();
  acc = 0;
  change("running");
}
function toggle() {
  if (mode === "running") change("paused");
  else if (mode === "paused") go();
}
function sound() {
  muted = !muted;
  audio.unlock();
  audio.setMuted(muted);
  $("waves").setAttribute("d", muted ? "M16 9l6 6m-6 0 6-6" : "M16 9q3 3 0 6M19 6q6 6 0 12");
  $("sound").title = muted ? "开启声音 (M)" : "关闭声音 (M)";
  $("sound").setAttribute("aria-label", $("sound").title);
}
function event(kind, n) {
  if (kind === "finish") {
    audio.finish();
    change("finished");
    $("popup").hidden = true;
    return;
  }
  let desc = "";
  if (kind === "gate") {
    audio.gate(run.streak);
    desc = "+" + n + "<small>" + (run.streak > 1 ? run.streak + " 连过" : "成功过门") + "</small>";
  } else if (kind === "miss") desc = "漏门";
  else {
    audio.hit(kind);
    desc = kind === "tree" ? "撞树减速" : "撞网减速";
  }
  let p = $("popup");
  p.innerHTML = desc;
  p.style.opacity = 1;
  p.hidden = false;
  notice = 1.18;
  hold = 0.63;
}
function ui(dt) {
  let speed = round(run.v * 3.6);
  text("velocity", speed);
  setDial(speed);
  text("timer", timeStr(run.time));
  text("score", run.score);
  text("count", run.passes);
  let pct = (run.s / LENGTH) * 100 + "%";
  $("fill").style.width = pct;
  $("dot").style.left = pct;
  text(
    "meters",
    run.s < LENGTH - 100 ? ((LENGTH - run.s) / 1000).toFixed(2) + " km" : Math.ceil(LENGTH - run.s) + " m",
  );
  $("flash").style.opacity = run.impact * 0.72;
  $("slow").style.opacity = run.tuck;
  if (notice > 0) {
    notice -= dt;
    hold -= dt;
    if (hold <= 0) $("popup").style.opacity = 0;
    if (notice <= 0) $("popup").hidden = true;
  }
  if (mode === "running") {
    let g = gates[run.index],
      delta = g ? g.offset - run.o : 0,
      dist = round((g ? g.s : LENGTH) - run.s);
    let sig = delta < 0 ? "←  " : "  →";
    let label = (g ? "旗门  " : "终点  ") + dist + " m";
    text(
      "hint",
      back
        ? "回望中 · 松开 V 返回"
        : abs(delta) > (g?.half || 10) - 0.45
          ? delta < 0
            ? sig + label
            : label + sig
          : label,
    );
  }
}
for (let [id, fn] of Object.entries({
  start: () => go(),
  restart: () => go(true),
  continue: () => go(),
  pause: toggle,
  sound,
})) {
  $(id).onclick = () => {
    fn();
    $(id).blur();
  };
}
const controls = ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "KeyA", "KeyD", "KeyS", "KeyW"];
window.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  let c = e.code;
  if (controls.includes(c) || ["Enter", "Space", "Escape", "KeyP", "KeyV", "KeyM", "KeyR"].includes(c)) {
    if ((c === "Space" || c === "Enter") && e.target.tagName === "BUTTON") return;
    e.preventDefault();
    if (e.repeat) return;
    if (controls.includes(c)) {
      if (mode === "ready") go();
      if (mode === "running") key.add(c);
    } else if (c === "KeyR") go(true);
    else if (c === "KeyM") sound();
    else if (c === "KeyV" && mode === "running") back = true;
    else if (c === "KeyP" || c === "Escape") toggle();
    else if (c === "Space" || c === "Enter") {
      if (mode === "running") toggle();
      else go();
    }
  }
});
window.addEventListener("keyup", (e) => {
  key.delete(e.code);
  if (e.code === "KeyV") back = false;
});
canvas.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || ptr || mode === "paused" || mode === "finished") return;
  e.preventDefault();
  if (mode === "ready") go();
  if (mode === "running") {
    ptr = { id: e.pointerId, x: e.clientX };
    canvas.setPointerCapture(e.pointerId);
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (!ptr || ptr.id !== e.pointerId) return;
  let dx = e.clientX - ptr.x,
    reach = clamp(innerWidth * 0.125, 58, 155);
  steer = Math.sign(dx) * clamp((abs(dx) - 5) / reach);
});
function release(e) {
  if (ptr && e.pointerId === ptr.id) {
    ptr = null;
    steer = 0;
  }
}
for (let e of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(e, release);
function lose() {
  key.clear();
  if (mode === "running") change("paused");
}
window.addEventListener("blur", lose);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) lose();
});
let quality = 1,
  avg = 16.7,
  frames = 0;
function resize() {
  const w = innerWidth,
    h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  let ratio = min(devicePixelRatio, 1.75, Math.sqrt(3000000 / (w * h))) * quality;
  renderer.setSize(round(w * ratio), round(h * ratio), false);
}
window.addEventListener("resize", resize);
resize();
function render(dt) {
  const r = run,
    jolt = r.impact ** 2,
    tempo = r.time;
  camera.fov = r.fov;
  camera.updateProjectionMatrix();
  let x = r.x + 0.044 * sin(53 * tempo) * jolt;
  camera.position.set(
    x,
    r.eye + 0.075 * sin(38 * tempo) * jolt + 0.016 * sin(r.s * 1.64) * min(1, r.v / 22),
    -r.s,
  );
  camera.rotation.set(
    (back ? -r.pitch : r.pitch) + 0.039 * jolt * sin(40 * tempo),
    back ? Math.PI - r.yaw : -r.yaw,
    r.roll + 0.046 * jolt * sin(33 * tempo),
    "YXZ",
  );
  lift(r.time, r.s, back);
  snow.update(camera, r.s, r.time, back, lift.cabins);
  course(r.s, back);
  powder.update(r, dt, camera, renderer, back);
  renderer.render(scene, camera);
  if (!back) powder.draw(renderer);
  ui(dt);
}
function step(dt) {
  const L = key.has("ArrowLeft") || key.has("KeyA"),
    R = key.has("ArrowRight") || key.has("KeyD");
  const thrust = ptr !== null || key.has("ArrowUp") || key.has("KeyW"),
    brake = key.has("ArrowDown") || key.has("KeyS");
  run.step(dt, L || R ? Number(R) - Number(L) : steer, thrust, brake);
  powder.step(run);
}
function loop(now) {
  requestAnimationFrame(loop);
  let real = max(0, (now - previous) / 1000);
  previous = now;
  let dt = mode === "running" ? min(0.1, real) : 0;
  if (dt > 0) {
    acc += dt;
    while (acc >= 1 / 120 && mode === "running") {
      step(1 / 120);
      acc -= 1 / 120;
    }
    audio.update(run.v, run.turn, clamp((abs(run.o) - width(run.s) + 3) * 0.4), mode === "running", dt);
    frames++;
    avg = avg * 0.96 + min(50, real * 1000) * 0.04;
    if (frames > 115 && quality > 0.65 && avg > 19.95) {
      quality *= 0.84;
      resize();
      frames = 0;
      avg = 16.7;
    }
  }
  if (mode === "running" || dt || repaint) {
    render(dt);
    repaint = false;
  }
}
let repaint = true;
window.addEventListener("resize", () => {
  repaint = true;
});
if (DEBUG) {
  window.ski = {
    run,
    gates,
    snow,
    go,
    render,
    step,
    camera,
    scene,
    renderer,
    powder,
    change,
    get state() {
      return { mode, steer, avg, quality, back, muted };
    },
  };
}
change("ready");
render(0);
audio.prepare();
$("boot").hidden = true;
requestAnimationFrame(loop);
