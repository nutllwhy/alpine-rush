import * as T from "three";
import { LENGTH, center, ground, width, rng, smooth } from "./course.js";
import { createForestKit } from "./forest.js";
const START = -64,
  END = LENGTH + 448,
  STEP = 64;
function clearLift(x, s) {
  return [25.5, 480, 930, 1390, 1850, 2300].some(
    (v, i) => Math.abs(s - v + (i % 2 ? -0.74 : 0.74) * (x - center(v))) < 6,
  );
}
function plant(scene, shade, gates) {
  const kit = createForestKit(T, scene),
    r = rng(83455),
    trees = [];
  function grow(x, s, h, solid = false) {
    if (clearLift(x, s)) return;
    const y = ground(x, s);
    kit.add(x, y - 0.035, -s, h, r() * 6.283, Math.floor(r() * 92342));
    if (solid || Math.abs(x - center(s)) < width(s) + 0.35) trees.push({ x, s, h, r: 0.59 + h * 0.019 });
    shade.tree(x, s, h);
  }
  for (let s = -5; s < END; s += 2.15) {
    for (let side of [-1, 1]) {
      let t = s + r() * 2;
      let density = Math.sin(t / 40 + side * 2.7) + 0.52 * Math.cos(t / 23);
      let strip = side === 1 && t < 97;
      if ((r() < 0.76 && density > -0.8 && !strip) || t < 13) {
        grow(center(t) + side * (width(t) + 1.4 + r() * 5.5), t, 5 + r() * 9);
      }
      for (let k = 0; k < 3; k++) {
        if (r() < 0.33 || (strip && t > 26)) continue;
        let d = width(t) + 7 + r() * (17 * (k + 1));
        let u = t + r() * 3;
        grow(center(u) + d * side, u, 4.5 + r() * 11.5);
      }
    }
  }
  for (let [x, s, h] of [
    [-12.6, 14.8, 13.2],
    [-13.8, 24, 11.6],
    [-15.5, 19, 16.2],
    [-16, 35, 14],
    [-14, 41, 9.6],
    [-18, 47, 15],
    [16, 24, 10],
    [18, 28, 11.2],
    [14.9, 37, 8.1],
    [15, 50, 9.2],
  ])
    grow(x, s, h, Math.abs(x) < 14);
  for (let s = 84; s < LENGTH - 22; s += 30 + r() * 39) {
    let dir = r() > 0.5 ? 1 : -1;
    if (s < 114) dir = 1;
    let u = width(s) - (2.3 + r() * 2.2);
    for (let g of gates)
      if (Math.abs(g.s - s) < 10 && g.offset * dir > 0) u = Math.max(u, Math.abs(g.offset) + g.half + 1.9);
    if (u > width(s) - 0.55) dir *= -1;
    grow(center(s) + dir * u, s, 6.8 + r() * 5.7, true);
  }
  kit.build();
  return { trees, update: kit.update };
}
function stamp(glMaxRenderSize) {
  // A single map stores ambient occlusion and sun shadows, in x/s slope coordinates.
  const W = 1408,
    H = Math.min(8192, glMaxRenderSize),
    c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  let ctx = c.getContext("2d", { alpha: false });
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, W, H);
  ctx.scale(W / 176, H / (END - START));
  ctx.translate(88, -START);
  let r = rng(3923);
  function tree(x, s, h) {
    if (x < -90 || x > 88) return;
    ctx.save();
    ctx.translate(x, s);
    ctx.rotate(-0.84);
    let w = h * 0.18,
      L = h * (1.06 + r() * 0.45);
    ctx.fillStyle = "#dc0000";
    ctx.fillRect(0, -0.16, L * 0.8, 0.32);
    for (let i = 0; i < 23; i++) {
      let f = i / 23,
        a = L * (0.11 + 0.89 * f),
        b = w * (1 - f * 0.82);
      for (let k of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(a, 0);
        ctx.lineTo(a - L * 0.048, k * b * (0.7 + r() * 0.67));
        ctx.lineTo(a + 0.5, k * b * 0.53);
        ctx.lineTo(a + 0.11 * L, 0);
        ctx.fill();
      }
    }
    let g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 1.65);
    g.addColorStop(0, "#ffff00");
    g.addColorStop(0.12, "#fac900");
    g.addColorStop(0.26, "#b83f00");
    g.addColorStop(0.51, "#920200");
    g.addColorStop(1, "rgba(90,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-2 * w, -2 * w, 4 * w, 4 * w);
    ctx.restore();
  }
  function line(x, s, X, S, w, int) {
    ctx.strokeStyle = "rgba(240,0,0," + int + ")";
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, s);
    ctx.lineTo(X, S);
    ctx.stroke();
  }
  let texture = new T.CanvasTexture(c);
  texture.flipY = false;
  texture.anisotropy = 2;
  return { tree, line, texture };
}
export function makeSnow(scene, noise, gates, glMaxRenderSize = 8192) {
  const shade = stamp(glMaxRenderSize);
  const forest = plant(scene, shade, gates);
  const movingShadows = Array.from({ length: 3 }, () => new T.Vector2(0, -400));
  const snow = new T.ShaderMaterial({
    uniforms: {
      gondola: { value: movingShadows },
      shadow: { value: shade.texture },
      randomMap: { value: noise },
      cloud: { value: new T.Color().setRGB(0.827, 0.895, 0.951) },
      clock: { value: 0 },
    },
    vertexShader: `
 varying vec3 world; varying vec3 norm;varying vec2 piste;
 void main(){world=position;norm=normal;piste=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader: `
 uniform vec2 gondola[3];
 uniform sampler2D shadow;
 uniform sampler2D randomMap;
 uniform vec3 cloud;
 uniform float clock;
 varying vec3 world;varying vec3 norm; varying vec2 piste;
 void main(){
   vec2 v=vec2(world.x,-world.z);
   vec3 eye=cameraPosition-world;
   float d=length(eye);
   vec2 sh=(v+vec2(88.,64.))/vec2(176.,2912.);
   vec4 ice=texture2D(randomMap,mat2(.088,.041,-.041,.088)*v);
   vec4 grit=texture2D(randomMap,mat2(.37,-.21,.21,.37)*v);
   vec4 wind=texture2D(randomMap,v*vec2(.027,.009));
   vec4 clump=texture2D(randomMap,v*.0043);
   vec4 bank=texture2D(randomMap,v*.00072);
   float var=(ice.r-.5)*.094+(grit.g-.5)*.135+(wind.r-.5)*.060+(clump.b-.5)*.058+(bank.g-.5)*.072;
   float distEdge=piste.y-abs(piste.x);
   float cord=sin((piste.x+.04*bank.r)*146.);
   float grooved=1.-smoothstep(.65,2.5,fwidth(piste.x)*100.);
   var+=(cord*grooved*.013+(.5-wind.a)*.035)*smoothstep(0.,2.,distEdge);
   vec2 castMask=texture2D(shadow,sh).rg;
   float shade=castMask.r;
   shade=clamp(shade*.66+.17*texture2D(shadow,sh+vec2(.0013,-.00006)).r+.17*texture2D(shadow,sh-vec2(.0012,-.00007)).r,0.,1.);
   shade*=1.-smoothstep(77.,88.,abs(v.x));
   float occlusion=castMask.g*(1.-smoothstep(64.,85.,abs(v.x)));
   for(int i=0;i<3;i++){
     vec2 q=mat2(.83,-.56,.56,.83)*(v-gondola[i]);
     shade=max(shade,.72*(1.-smoothstep(.02,.58,length(max(abs(q)-vec2(1.79,.94),0.)))));
   }
   vec3 n=normalize(norm);
   float sunlight=dot(n,normalize(vec3(-.54,.59,-.60)));
   float diffuse=clamp(.777+.86*(sunlight-.74),.06,.924);
   float crystal=smoothstep(.76,.99,ice.r)*smoothstep(.70,.99,ice.a+.15*sin(clock*3.+world.x*5.+world.z*4.+d*3.));
   vec3 cold=vec3(.496,.637,.810)+.17*(diffuse-.78);
   vec3 c=mix(cold,vec3(1.003,1.024,1.045),diffuse*(1.-.89*shade));
   c+=var+crystal*(1.-shade*.66)*1.2-occlusion*.28;
   c-=(1.-smoothstep(-1.,2.,distEdge))*.056;
   c+=vec3(-.023,-.010,.008)*smoothstep(14.,90.,d);
   float fog=1.-exp(-.000022*d*d);
   gl_FragColor=vec4(mix(c,cloud,fog),1.);
 }`,
  });
  const chunks = [];
  let cols = [-195, -145, -104, -79, -61, -48, -38, -30, -25, -22];
  cols = [
    ...cols,
    ...Array.from({ length: 53 }, (_, i) => (i - 26) * 0.78),
    ...cols.map((v) => -v).reverse(),
  ];
  for (let start = START; start < END; start += STEP) {
    let pts = [],
      st = [],
      index = [],
      N = cols.length;
    for (let j = 0; j <= STEP; j++) {
      let s = start + j;
      for (let i = 0; i < N; i++) {
        const d = cols[i],
          x = center(s) + d;
        pts.push(x, ground(x, s), -s);
        st.push(d, width(s));
        if (i && j) {
          let a = j * N + i;
          index.push(a - N - 1, a - N, a, a - N - 1, a, a - 1);
        }
      }
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    geom.setAttribute("uv", new T.Float32BufferAttribute(st, 2));
    geom.setIndex(index);
    geom.computeVertexNormals();
    const mesh = new T.Mesh(geom, snow);
    mesh.frustumCulled = false;
    scene.add(mesh);
    chunks.push({ start, mesh });
  }
  return {
    shade,
    trees: forest.trees,
    update(camera, s, t, back, cabins) {
      let idx = 0;
      for (const pos of cabins) {
        let x = pos.x,
          u = -pos.z;
        if (Math.abs(u - s) > 79 || Math.abs(x - center(u)) > 72) continue;
        let h = pos.y - ground(x, u);
        if (h < 0.5) continue;
        let d = h * 0.75;
        for (let k = 0; k < 4; k++) d = Math.max(0.2, pos.y - ground(x + d * 0.915, u - d * 1.017));
        movingShadows[idx++].set(x + 0.915 * d, u - 1.017 * d);
        if (idx === 3) break;
      }
      while (idx < 3) movingShadows[idx++].set(0, -460);
      snow.uniforms.clock.value = t;
      forest.update(camera);
      for (let c of chunks)
        c.mesh.visible = c.start < s + (back ? 95 : 460) && c.start > s - (back ? 460 : 95);
    },
  };
}
