// Profiles are swept in local cable space (+X travels along the cable).
export function makeLift(T, scene, center, ground, LENGTH) {
  const V = T.Vector3,
    { sin, cos, atan, abs, PI } = Math,
    grey = 0x536274,
    black = 0x152231,
    light = 0xbac7cf,
    red = 0xff3019;
  const surface = new T.MeshPhongMaterial({ vertexColors: true, shininess: 34, specular: 0x545b67 });
  surface.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      if (vColor.b > 1.5) {
        vec3 R=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float x=atan(R.z,R.x);
        float ridge=.03+.095*sin(9.*x)+.038*sin(22.*x)+.026*sin(56.*x)+.018*sin(130.*x);
        vec3 sky=mix(vec3(.103,.20,.32),vec3(.007,.018,.041),smoothstep(.05,.39,R.y));
        vec3 peak=mix(vec3(.002,.009,.024),vec3(.14,.245,.35),smoothstep(-.1,.0,R.y-ridge));
        outgoingLight = mix(peak,sky,smoothstep(ridge-.006,ridge+.006,R.y));
        outgoingLight += vec3(.1,.125,.16)*pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
        outgoingLight += .08*pow(.5+.5*cos(4.*x+5.*R.y),18.);
      } else outgoingLight += vColor * (vColor.r>.96 && vColor.g<.10 ? .445 : .19);
      #include <opaque_fragment>
    `,
    );
  };
  // Fuse the differently colored parts of each assembly into one draw.
  let vertices = [],
    normals = [],
    colors = [];
  function part(g, color, x = 0, y = 0, z = 0, rz = 0, rx = 0) {
    g.rotateX(rx).rotateZ(rz).translate(x, y, z);
    const a = g.attributes,
      i = g.index,
      c = color === -1 ? new T.Color(0, 0, 2) : new T.Color(color);
    for (let k = 0; k < (i ? i.count : a.position.count); k++) {
      const j = i ? i.array[k] : k,
        p = a.position,
        n = a.normal;
      vertices.push(p.getX(j), p.getY(j), p.getZ(j));
      normals.push(n.getX(j), n.getY(j), n.getZ(j));
      colors.push(c.r, c.g, c.b);
    }
    g.dispose();
  }
  const box = (c, w, h, d, ...p) => part(new T.BoxGeometry(w, h, d), c, ...p);
  const tube = (c, r, h, ...p) => part(new T.CylinderGeometry(r, r, h, 10), c, ...p);
  function mesh() {
    const g = new T.BufferGeometry();
    for (let [k, v] of [
      ["position", vertices],
      ["normal", normals],
      ["color", colors],
    ])
      g.setAttribute(k, new T.Float32BufferAttribute(v, 3));
    vertices = [];
    normals = [];
    colors = [];
    return new T.Mesh(g, surface);
  }
  function panels(color, ...layers) {
    const p = [],
      idx = [],
      N = 24;
    for (const [y, w, d, r] of layers) {
      const n = p.length / 3;
      for (let i = 0; i < N; i++) {
        let a = (((i / 6) | 0) * PI) / 2 + ((i % 6) * PI) / 10;
        p.push((i < 6 || i >= 18 ? w - r : r - w) + r * cos(a), y, (i < 12 ? d - r : r - d) + r * sin(a));
        if (n) {
          let j = i + n,
            k = n + ((i + 1) % N);
          idx.push(j - N, j, k - N, k - N, j, k);
        }
      }
    }
    for (let i = 2; i < N; i++) {
      const t = p.length / 3 - N;
      idx.push(0, i - 1, i, t, t + i, t + i - 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    part(g, color);
  }
  // Rounded observation cabin, cladding, rubber seals, glazing and safety rails.
  panels(black, [-3.62, 1.14, 0.84, 0.27], [-3.51, 1.24, 0.96, 0.29], [-3.44, 1.24, 0.98, 0.29]);
  panels(
    red,
    [-3.53, 1.21, 0.94, 0.27],
    [-3.45, 1.32, 1.02, 0.31],
    [-3.32, 1.38, 1.06, 0.35],
    [-2.82, 1.41, 1.08, 0.36],
  );
  panels(black, [-2.83, 1.415, 1.085, 0.36], [-2.755, 1.415, 1.085, 0.36]);
  panels(-1, [-2.76, 1.405, 1.08, 0.36], [-2.1, 1.415, 1.085, 0.36], [-1.48, 1.345, 1.025, 0.32]);
  panels(black, [-1.5, 1.365, 1.045, 0.33], [-1.425, 1.365, 1.045, 0.33]);
  panels(red, [-1.43, 1.395, 1.07, 0.33], [-1.33, 1.395, 1.07, 0.33], [-1.21, 1.29, 1.0, 0.3]);
  panels(light, [-1.21, 1.3, 1.0, 0.29], [-1.16, 1.26, 0.94, 0.28]);
  box(light, 2.4, 0.12, 1.8, 0, -1.22);
  box(black, 2.19, 0.14, 1.76, 0, -3.56);
  for (let i = -3; i <= 3; i++) box(grey, 0.055, 0.04, 1.6, i * 0.28, -3.64);
  for (const s of [-1, 1]) {
    box(black, 0.08, 1.42, 0.05, 0, -2.115, s * 1.073);
    box(light, 0.018, 1.24, 0.052, 0, -2.126, s * 1.074);
    for (const q of [-1, 1]) {
      box(black, 0.07, 1.33, 0.08, q * 0.91, -2.1, s * 1.067, 0, -s * 0.046);
      box(black, 0.06, 1.34, 0.08, q * 1.388, -2.08, s * 0.53, q * 0.05);
      box(grey, 0.048, 0.048, 1.53, q * 1.35, -2.67, 0);
    }
    // White alpine mark in the paint.
    for (const [x, y, h, a] of [
      [-0.164, -3.119, 0.377, -0.59],
      [0.045, -3.119, 0.377, 0.59],
      [0.172, -3.165, 0.253, -0.56],
      [0.304, -3.165, 0.253, 0.56],
    ])
      box(0xffffff, 0.078, h, 0.035, x - 0.059, y, s * 1.073, a);
    box(black, 2.28, 0.08, 0.052, 0, -3.455, s * 1.003);
    for (const x of [-0.57, 0.57]) box(grey, 0.17, 0.21, 0.4, x, -1.093, 0);
    box(grey, 0.14, 0.19, 1.5, s * 1.03, -3.66, 0);
    tube(black, 0.1, 0.38, s * 0.23, -0.99, 0, 0, PI / 2);
  }
  // Articulated hanger and detachable grip.
  box(black, 1.45, 0.135, 0.48, 0, -0.98);
  box(grey, 0.18, 0.93, 0.17, 0, -0.56, 0.22, 0, -0.41);
  box(light, 0.12, 0.48, 0.13, 0, -0.11, 0.2, 0, 0.83);
  box(black, 1.14, 0.12, 0.18, 0, 0.048, 0);
  for (const x of [-0.44, 0.44]) {
    tube(grey, 0.105, 0.33, x, 0, 0, 0, PI / 2);
    tube(black, 0.06, 0.35, x, 0, 0, 0, PI / 2);
  }
  const proto = mesh();
  function tower(u, h, y) {
    const tall = y - h;
    part(new T.CylinderGeometry(0.295, 0.61, tall + 1.1, 12), grey, u, (h + y) / 2 - 1);
    tube(0x889299, 0.77, 2.7, u, h - 0.25);
    tube(0xeb5926, 0.8, 1.35, u, h + 0.43);
    for (let l = h + 4; l < y - 1; l += 4) tube(light, 0.67 - (0.3 * (l - h)) / tall, 0.105, u, l);
    box(grey, 0.62, 0.36, 6.5, u, y - 0.56, 0);
    for (const r of [-1, 1]) {
      box(grey, 0.22, 4, 0.2, u, y - 1.95, r * 1.24, 0, r * 0.695);
      box(light, 2.9, 0.14, 0.7, u, y - 0.42, r * 2.6);
      box(grey, 2.65, 0.2, 0.18, u, y - 0.23, r * 2.6);
      for (let j = -1; j <= 1; j++) tube(black, 0.185, 0.23, u + j * 0.835, y - 0.18, r * 2.6, 0, PI / 2);
      box(black, 2.9, 0.04, 0.04, u, y + 0.37, r * 1.81);
      for (const j of [-1, 1]) box(black, 0.04, 0.92, 0.04, u + j * 1.425, y - 0.06, r * 1.81);
    }
  }
  const lifts = [],
    cabins = [];
  for (const [index, s] of [25.5, 480, 930, 1390, 1850, 2300].entries()) {
    if (s > LENGTH) break;
    const a = index % 2 ? -0.74 : 0.74,
      rot = atan(a),
      cx = center(s),
      span = index ? 27 : 24;
    const group = new T.Group();
    group.position.set(cx, 0, -s);
    group.rotation.y = -rot;
    scene.add(group);
    const anchors = [-143, -119, -79, -span, span, 79, 119, 143].map((dx) => {
      const u = dx / cos(rot),
        h = ground(cx + dx, s - a * dx),
        y = h + (abs(dx) > 90 ? 22 : index ? 17.5 : 14.5);
      tower(u, h, y);
      return { u, y };
    });
    function cableY(u) {
      let i = 1;
      while (i < anchors.length - 1 && u > anchors[i].u) i++;
      const l = anchors[i - 1],
        r = anchors[i],
        t = (u - l.u) / (r.u - l.u);
      return l.y + (r.y - l.y) * t - 0.063 * (r.u - l.u) * t * (1 - t);
    }
    for (let i = 1; i < anchors.length; i++)
      for (let j = 0; j < 10; j++) {
        const p = anchors[i - 1].u,
          du = (anchors[i].u - p) / 10,
          u = p + j * du,
          y = cableY(u),
          dy = cableY(u + du) - y;
        for (const r of [-1, 1])
          box(
            0x172537,
            Math.hypot(du, dy) + 0.02,
            0.061,
            0.061,
            u + du / 2,
            y + dy / 2,
            r * 2.6,
            Math.atan2(dy, du),
          );
      }
    group.add(mesh());
    group.updateMatrix();
    group.matrixAutoUpdate = false;
    const extent = anchors[anchors.length - 1].u,
      gap = extent / 3,
      list = [];
    for (let i = -3; i < 3; i++)
      for (const side of [-1, 1]) {
        const b = proto.clone(),
          pos = new V();
        group.add(b);
        list.push({ b, pos, side, offset: i * gap + (side === 1 ? 9.4 : -21) + index * 7 });
      }
    lifts.push({ group, s, extent, list, cableY });
  }
  function update(t, playerS, back = false) {
    cabins.length = 0;
    for (const l of lifts) {
      const dist = l.s - playerS;
      l.group.visible = dist > (back ? -455 : -155) && dist < (back ? 155 : 455);
      if (!l.group.visible) continue;
      l.group.updateWorldMatrix(true, false);
      for (const { b, pos, side, offset } of l.list) {
        const n = l.extent,
          u = ((((offset - side * t * 3.6 + n) % (2 * n)) + 2 * n) % (2 * n)) - n;
        b.position.set(u, l.cableY(u), side * 2.6);
        b.rotation.z = 0.012 * sin(u * 0.6 + t * 1.3);
        pos.set(u, l.cableY(u) - 2.4, side * 2.6).applyMatrix4(l.group.matrixWorld);
        b.visible =
          abs(u) < 124 && -pos.z - playerS > (back ? -285 : -48) && -pos.z - playerS < (back ? 48 : 285);
        if (b.visible) cabins.push(pos);
      }
    }
  }
  update.cabins = cabins;
  update(0, 0);
  return update;
}
