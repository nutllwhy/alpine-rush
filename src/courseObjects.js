import * as T from "three";
import { LENGTH, ground, width, center, smooth } from "./course.js";
const red = "#fa321d",
  blue = "#065de8";
export function graphic(w, h, paint) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"), w, h);
  let t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function logo(c, x, y, sz, col = "#fff") {
  c.save();
  c.translate(x, y);
  c.scale(sz / 100, sz / 100);
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(-50, 27);
  c.lineTo(-12, -31);
  c.lineTo(5, -6);
  c.lineTo(17, -23);
  c.lineTo(50, 27);
  c.lineTo(30, 27);
  c.lineTo(17, 7);
  c.lineTo(5, 24);
  c.lineTo(-12, -1);
  c.lineTo(-30, 27);
  c.fill();
  c.restore();
}
function panelTexture(color, finish) {
  return graphic(finish ? 1024 : 384, 256, (c, w, h) => {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    let g = c.createLinearGradient(0, 0, w, 0);
    for (let i = 0; i < 15; i++) {
      g.addColorStop(i / 14, "rgba(20,0,40," + (Math.sin(1.2 * i - 0.6) * 0.08 + 0.092) + ")");
    }
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    if (finish) {
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 8; j++)
          if ((i + j) % 2 == 0) {
            c.fillStyle = "white";
            c.fillRect(i * 32, j * 32, 32, 32);
            c.fillRect(w - 160 + i * 32, j * 32, 32, 32);
          }
      c.fillStyle = "#fff";
      c.textAlign = "center";
      c.font = "italic 900 168px Arial";
      c.fillText("FINISH", 512, 190);
    } else {
      logo(c, w * 0.5, h * 0.46, 203);
      c.fillStyle = "#fff";
      c.fillRect(0, h - 31, w, 7);
      c.fillRect(0, h - 16, w, 3);
      for (let i = 0; i < 300; i++) {
        c.fillStyle = "rgba(255,255,255,.15)";
        c.fillRect(i * 1.3, 0, 0.8, h);
      }
    }
  });
}
function geometry(pos, uv, idx) {
  let g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
export function makeCourse(scene, shade, gates) {
  const chunks = [];
  const redflag = panelTexture(red),
    blueflag = panelTexture(blue);
  const net = graphic(512, 256, (c, w, h) => {
    c.fillStyle = "#ff4517";
    c.fillRect(0, 0, w, 10);
    c.fillRect(0, 246, w, 10);
    c.fillStyle = "#ff310c";
    for (let i = 0; i < 20; i++) c.fillRect((i * w) / 20, 0, 4.5, h);
    for (let j = 1; j < 10; j++) c.fillRect(0, (j * h) / 10, w, 4.5);
    c.fillStyle = "#ff7234";
    c.fillRect(0, 1, w, 3);
  });
  net.wrapS = T.RepeatWrapping;
  const matNet = new T.MeshBasicMaterial({
    map: net,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
  });
  const cloth = [redflag, blueflag, panelTexture("#ed3419", true)].map(
    (t) => new T.MeshBasicMaterial({ map: t, side: T.DoubleSide }),
  );
  const poles = new T.CylinderGeometry(1, 1, 1, 7),
    matPole = new T.MeshLambertMaterial({ color: 0xffffff });
  const o = new T.Object3D(),
    color = new T.Color();
  for (let start = 0; start <= LENGTH; start += 120) {
    let group = new T.Group();
    scene.add(group);
    chunks.push({ start, group });
    let rods = [];
    function pole(x, s, base, h, r, col) {
      o.position.set(x, base + h * 0.5, -s);
      o.scale.set(r, h, r);
      o.updateMatrix();
      rods.push([o.matrix.clone(), color.set(col).clone()]);
    }
    for (let sign of [-1, 1]) {
      let pos = [],
        uv = [],
        idx = [],
        px,
        ps;
      for (let n = 0; n <= 120; n++) {
        let s = start + n,
          x = center(s) + width(s) * sign,
          y = ground(x, s);
        let h = 1.48 - 0.165 * Math.sin((Math.PI * (s % 4)) / 4);
        let i = pos.length / 3;
        pos.push(x, y + 0.082, -s, x, y + h, -s);
        uv.push(s * 0.36, 0, s * 0.36, 1);
        if (n > 0) {
          idx.push(i - 2, i - 1, i, i, i - 1, i + 1);
          shade.line(px + 0.68, ps - 0.73, x + 0.68, s - 0.73, 0.88, 0.19);
          shade.line(px + 1.18, ps - 1.31, x + 1.18, s - 1.31, 0.1, 0.49);
        }
        if (s % 4 === 0 && n !== 120) {
          pole(x, s, y - 0.17, 1.87, 0.049, "#ff4410");
          pole(x, s, y + 1.58, 0.138, 0.054, "#282e37");
          shade.line(x, s, x + 1.38, s - 1.5, 0.1, 0.56);
        }
        px = x;
        ps = s;
      }
      const netMesh = new T.Mesh(geometry(pos, uv, idx), matNet);
      group.add(netMesh);
    }
    function panel(x, X, s, h, H, kind) {
      const base = ground((x + X) * 0.5, s),
        pos = [],
        uv = [],
        idx = [];
      for (let a = 0; a <= 16; a++) {
        const t = a / 16,
          u = x + (X - x) * t,
          b = base + h - 0.047 * Math.sin(t * 3.14),
          i = a * 2;
        let z = -s + 0.057 * Math.sin(12.566 * t) * Math.sin(3.142 * t);
        pos.push(u, b, z, u, b + H, z * 0.999999 - 0.015);
        uv.push(t, 0, t, 1);
        if (a) idx.push(i - 2, i - 1, i, i, i - 1, i + 1);
      }
      for (let p of [x, X]) {
        let y = ground(p, s);
        pole(
          p,
          s,
          y - 0.18,
          base - y + h + H + 0.4,
          kind === 2 ? 0.132 : 0.045,
          kind === 1 ? "#1666f5" : "#ff3114",
        );
        pole(p, s, y - 0.14, 0.52, kind === 2 ? 0.197 : 0.068, "#182337");
        pole(p, s, base + h + H + 0.15, 0.09, kind === 2 ? 0.139 : 0.05, "#152333");
        shade.line(p, s, p + 2.35, s - 2.53, 0.116, 0.77);
      }
      for (let k = 0; k < 9; k++) {
        let a = 0.77 * (h + (H * k) / 9);
        shade.line(x + a, s - a * 1.14, X + a, s - a * 1.14, 0.195, 0.55);
      }
      group.add(new T.Mesh(geometry(pos, uv, idx), cloth[kind]));
    }
    for (let g of gates) {
      if (g.s < start || g.s >= start + 120) continue;
      for (let sign of [-1, 1]) {
        const x = g.x + sign * g.half,
          ww = 1.68;
        panel(x, x + ww * sign, g.s, 1.42, 1.17, g.i % 2);
      }
    }
    if (start === LENGTH) {
      let x = center(LENGTH);
      panel(x - width(LENGTH) + 0.2, x + width(LENGTH) - 0.2, LENGTH, 3.65, 3.07, 2);
    }
    let inst = new T.InstancedMesh(poles, matPole, rods.length);
    rods.forEach(([mat, col], i) => {
      inst.setMatrixAt(i, mat);
      inst.setColorAt(i, col);
    });
    group.add(inst);
  }
  shade.texture.needsUpdate = true;
  return (s, back) => {
    for (let c of chunks)
      c.group.visible = c.start < s + (back ? 75 : 365) && c.start > s - (back ? 475 : 145);
  };
}
