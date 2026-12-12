import * as T from "three";
import { clamp, ground, center, rng, LENGTH, smooth } from "./course.js";
import { graphic, logo } from "./courseObjects.js";
const { sin, cos, abs, max, min } = Math;
const attr = (a, n) => new T.BufferAttribute(a, n).setUsage(T.DynamicDrawUsage);
function makeTrail(scene) {
  const N = 768,
    verts = new Float32Array(N * 12),
    uv = new Float32Array(N * 8),
    idx = [];
  for (let i = 0; i < N; i++) {
    let k = i * 4;
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    uv.set([0, 0, 1, 0, 0, 1, 1, 1], i * 8);
  }
  let geom = new T.BufferGeometry();
  const pos = attr(verts, 3);
  geom.setIndex(idx);
  geom.setAttribute("position", pos);
  geom.setAttribute("uv", attr(uv, 2));
  geom.setDrawRange(0, 0);
  let mesh = new T.Mesh(
    geom,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
      vertexShader: `varying vec2 coord;varying float d;void main(){coord=uv;d=distance(position,cameraPosition);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 coord;varying float d;
  void main(){float u=coord.x;
   float line=min(abs(u-.21),abs(u-.79));
   float r=smoothstep(.032,.075,line);
   vec3 col=mix(vec3(.396,.541,.726),vec3(1.),smoothstep(.04,.051,line));
   float a=(1.-smoothstep(.064,.116,line))*(.44+.26*r)*(1.-smoothstep(50.,135.,d));
   gl_FragColor=vec4(col,a);}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);
  let last = null,
    cursor = 0;
  function update(run) {
    if (last && run.s - last.s < 0.275) return;
    const reach = 0.41,
      dx = 0.41 * sin(run.yaw),
      dz = 0.41 * cos(run.yaw);
    const x = run.x,
      s = run.s;
    const edge = [
      x - dz,
      ground(x - dz, s + dx) + 0.037,
      -s - dx,
      x + dz,
      ground(x + dz, s - dx) + 0.037,
      -s + dx,
    ];
    if (last) {
      verts.set(last.edge, (cursor % N) * 12);
      verts.set(edge, (cursor % N) * 12 + 6);
      cursor++;
      geom.setDrawRange(0, min(N, cursor) * 6);
      pos.needsUpdate = true;
    }
    last = { edge, s };
  }
  function clear() {
    cursor = 0;
    last = null;
    geom.setDrawRange(0, 0);
  }
  return { update, clear };
}
function makePlume(scene, near) {
  let r = rng(near ? 74882 : 19177),
    N = near ? 720 : 1080,
    verts = new Float32Array(N * 3),
    props = new Float32Array(N * 2),
    list = [];
  let geo = new T.BufferGeometry(),
    p = attr(verts, 3),
    sc = attr(props, 2);
  geo.setAttribute("position", p);
  geo.setAttribute("sizeAlpha", sc);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { height: { value: 900 } },
    vertexShader: `attribute vec2 sizeAlpha;uniform float height; varying float a;
 void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
 gl_PointSize=clamp(height*sizeAlpha.x/max(.25,-mv.z),.1,78.);a=sizeAlpha.y;}`,
    fragmentShader: `varying float a;void main(){vec2 q=gl_PointCoord-.5;float f=dot(q,q);if(f>.25)discard;
 gl_FragColor=vec4(mix(vec3(1.),vec3(.433,.595,.768),smoothstep(-.05,.39,q.y+.55*q.x)*.89),a*(1.-smoothstep(.03,.25,f)));}`,
  });
  const cloud = new T.Points(geo, mat);
  cloud.frustumCulled = false;
  cloud.renderOrder = 7;
  scene.add(cloud);
  let rem = 0;
  function update(run, dt, height, show) {
    mat.uniforms.height.value = height;
    const turn = run.turn,
      mag = abs(turn),
      blast = run.impact;
    let energy = clamp(run.v / 24) * (0.052 + mag) + blast * 1.2;
    rem += (near ? 1400 : 800) * energy * dt;
    while (rem >= 1 && list.length < N) {
      let side = r() < mag * 0.44 + 0.5 ? -Math.sign(turn) || 1 : Math.sign(turn) || -1;
      let mist = r() < 0.27,
        sz = mist ? 0.053 + 0.155 * r() : 0.0025 + 0.017 * r() ** 2,
        power = (0.69 + min(1, energy) * 0.55) * (0.62 + r() * 0.5);
      if (near) {
        list.push({
          x: side * (0.24 + r() * 0.15),
          y: -0.763 - 0.057 * r(),
          z: -1.213 + 0.155 * r(),
          vx: side * (0.6 + 2.29 * r()) * power,
          vy: (0.937 + 2.71 * r()) * power,
          vz: 0.82 + r(),
          sz,
          opacity: mist ? 0.185 : 1,
          life: 0.12 + r() * 0.3,
          age: 0,
        });
      } else {
        list.push({
          x: run.x + side * 0.32,
          y: ground(run.x, run.s) + 0.09,
          z: -run.s,
          vx: side * (1.1 + r() * 3.8) * power,
          vy: (1 + r() * 3.9) * power,
          vz: 1 + r() * 2,
          sz: sz * 2.7,
          opacity: mist ? 0.23 : 0.87,
          life: 0.34 + r() * 0.62,
          age: 0,
        });
      }
      rem--;
    }
    rem = min(1, rem);
    for (let i = list.length - 1; i >= 0; i--) {
      let b = list[i];
      b.age += dt;
      if (b.age > b.life) {
        list[i] = list[list.length - 1];
        list.pop();
        continue;
      }
      b.vy -= (near ? 13.8 : 9.81) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
    }
    cloud.visible = !!list.length && show;
    if (!cloud.visible) return;
    for (let i = 0; i < list.length; i++) {
      let b = list[i];
      verts[3 * i] = b.x;
      verts[3 * i + 1] = b.y;
      verts[3 * i + 2] = b.z;
      props[2 * i] = b.sz * (1 + b.age * 2);
      props[2 * i + 1] = b.opacity * (1 - smooth(0.14, 1, b.age / b.life));
    }
    geo.setDrawRange(0, list.length);
    p.needsUpdate = sc.needsUpdate = true;
  }
  return {
    update,
    clear() {
      list.length = 0;
      rem = 0;
      cloud.visible = false;
    },
  };
}
function buildSki(side) {
  const tex = graphic(256, 1536, (c, w, h) => {
    c.fillStyle = "#121e2c";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#ff4615";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(w, 0);
    c.lineTo(w, 520);
    c.lineTo(0, 760);
    c.fill();
    c.fillStyle = "#ee251a";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(142, 0);
    c.lineTo(55, 735);
    c.lineTo(0, 770);
    c.fill();
    c.fillStyle = "#111e2a";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(w, 0);
    c.lineTo(w, 70);
    c.lineTo(0, 76);
    c.fill();
    logo(c, 128, 196, 156);
    c.fillStyle = "white";
    c.textAlign = "center";
    c.font = "italic bold 30px Arial";
    c.fillText("ALPINE", 128, 278);
    c.fillStyle = "#ff5621";
    c.beginPath();
    c.moveTo(w, 573);
    c.lineTo(w, 607);
    c.lineTo(0, 846);
    c.lineTo(0, 810);
    c.fill();
    c.fillStyle = "#e8edf3";
    c.fillRect(3, 0, 6, h);
    c.fillRect(w - 9, 0, 6, h);
    let grad = c.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, "#ffffff88");
    grad.addColorStop(0.16, "#ffffff11");
    grad.addColorStop(0.67, "#00000000");
    grad.addColorStop(1, "#00081f77");
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    let r = rng(72874 + side);
    for (let i = 0; i < 1300; i++) {
      c.fillStyle = "rgba(255,255,255," + r() * 0.62 + ")";
      c.fillRect((r() > 0.5 ? w : 0) + (r() - 0.5) * 60, r() * h, 6 * r(), 11 * r());
    }
  });
  let xyz = [],
    uv = [],
    idx = [];
  for (let j = 0; j <= 126; j++) {
    let v = j / 126,
      l = 1.29 * v,
      w = (0.058 + 0.013 * v) * Math.sqrt(1 - clamp((v - 0.947) / 0.053) ** 2);
    let tip = 0.148 * smooth(0.735, 1.12, v) ** 1.82;
    for (let k = 0; k <= 6; k++) {
      let t = k / 6;
      xyz.push((t * 2 - 1) * w, tip - 0.012 * Math.pow(t * 2 - 1, 6), -l);
      uv.push(t, v);
      if (j && k) {
        let a = j * 7 + k;
        idx.push(a - 8, a - 7, a, a - 8, a, a - 1);
      }
    }
  }
  let g = new T.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  let ski = new T.Mesh(g, new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }));
  return ski;
}
export function makePowder(scene) {
  const view = new T.Scene(),
    cam = new T.PerspectiveCamera(69, 1, 0.03, 6);
  const skis = [-1, 1].map((side) => {
    let ski = buildSki(side);
    view.add(ski);
    return ski;
  });
  const trail = makeTrail(scene),
    near = makePlume(view, true),
    far = makePlume(scene, false);
  function step(run) {
    trail.update(run);
  }
  function clear() {
    near.clear();
    far.clear();
    trail.clear();
  }
  function update(run, dt, camera, renderer, back) {
    near.update(run, dt, renderer.domElement.height, !back);
    far.update(run, dt, renderer.domElement.height, back);
    cam.aspect = camera.aspect;
    cam.updateProjectionMatrix();
    const mag = clamp(run.v / 24);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1,
        ski = skis[i],
        narrow = clamp(cam.aspect / 0.81, 0.39, 1);
      ski.scale.x = narrow;
      ski.position.set(
        side *
          (0.31 + 0.023 * abs(run.turn) + 0.138 * (1 - smooth(0, 5.9, run.v))) *
          clamp(cam.aspect / 1.12, 0.3, 1) *
          (0.72 + 0.28 * narrow) -
          0.055 * run.turn * narrow,
        -0.692 +
          0.018 * run.tuck +
          0.013 * mag * sin(run.s * 2.4 + i) +
          0.064 * run.impact * sin(run.time * 40),
        0.015 + side * 0.06 * run.turn,
      );
      ski.rotation.set(
        0.005 * mag * cos(run.s * 5 + i),
        side * 0.029 * narrow - 0.126 * run.turn * narrow + 0.004 * mag * sin(run.s * 2 + i),
        run.turn * 0.42,
        "YXZ",
      );
    }
  }
  function draw(renderer) {
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(view, cam);
    renderer.autoClear = true;
  }
  return { step, update, draw, clear, ...(DEBUG ? { view, cam } : {}) };
}
