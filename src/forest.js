// Mountain spruce. Each whorl is made of drooping, forked sprays. Needle and
// snow-pillow detail is grown once, at startup, in an in-memory cutout atlas.
export function createForestKit(THREE, scene) {
  const tau = Math.PI * 2;
  function stream(n) {
    let s = n >>> 0;
    return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function makeAtlas() {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 1024;
    const c = canvas.getContext("2d"),
      r = stream(81551);
    const line = (x, y, X, Y, w, color) => {
      c.beginPath();
      c.strokeStyle = color;
      c.lineWidth = w;
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.stroke();
    };
    const spot = (x, y, a, b, color, rot = 0) => {
      c.beginPath();
      c.ellipse(x, y, a, b, rot, 0, tau);
      c.fillStyle = color;
      c.fill();
    };
    c.lineCap = "round";
    for (let id = 0; id < 15; id++) {
      c.save();
      c.translate((id % 4) * 512, (id >> 2) * 256);
      c.beginPath();
      c.rect(26, 20, 460, 216);
      c.clip();
      c.translate(28, 22);
      c.scale(0.89, 0.84);
      const load = (id % 5) * 0.25;
      const slope = 36 + 35 * r(),
        arch = 16 + 35 * r();
      const Y = (t) => 99 + slope * t - arch * Math.sin(Math.PI * t) + 3 * Math.sin(12 * t + id);
      const leaves = ["#122520", "#18322d", "#1d3932", "#274939", "#284633", "#40604a"];
      const pillows = [];
      // Side shoots are elliptical sprays of several years' growth. Work
      // back-to-front, leaving the silhouette broken by individual needles.
      for (let i = 0; i < 32; i++) {
        let t = i / 32;
        line(18 + t * 450, Y(t), 18 + (t + 1 / 32) * 450, Y(t + 1 / 32), 9 - t * 8, "#3c322d");
      }
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 20; i++) {
          const t = (i + r()) / 21,
            x = 19 + t * 450,
            y = Y(t) + r() * 15;
          const dx = (36 + r() * 70) * (1 - t * 0.65),
            dy = (20 + r() * 52) * (1 - t * 0.47) - (row === 1 ? 48 : 0);
          let px = x,
            py = y;
          for (let n = 1; n <= 7; n++) {
            const u = n / 7,
              X = x + dx * u,
              Y2 = y + dy * u * u - 6 * Math.sin(u * Math.PI);
            line(px, py, X, Y2, 5 - u * 3.2, leaves[row]);
            px = X;
            py = Y2;
            const len = (22 + r() * 18) * (1 - 0.33 * t);
            const a = (r() - 0.31) * 2.0 + dy * 0.009;
            const tx = Math.cos(a) * len,
              ty = Math.sin(a) * len;
            const base = leaves[1 + Math.floor(r() * 3)];
            line(X, Y2, X + tx, Y2 + ty, 4.7, base);
            for (let k = 0; k < 11; k++) {
              const q = r(),
                b = a + (r() - 0.5) * 2.8,
                ln = 4 + r() * 13;
              const xx = X + tx * q,
                yy = Y2 + ty * q;
              const col = leaves[Math.floor(r() * 4) + (row === 0 ? 0 : 2)];
              line(xx, yy, xx + Math.cos(b) * ln, yy + Math.sin(b) * ln, 1 + r() * 1.7, col);
            }
          }
          if (row !== 0 && r() < load * 0.65)
            pillows.push([
              x + dx * 0.86,
              y + dy * 0.87 - 5,
              12 + 16 * r() + load * 6,
              9 + r() * 13,
              Math.atan2(dy, dx) * 0.8,
            ]);
        }
      }
      function pillow(x, y, w, h, a) {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        const g = c.createLinearGradient(0, -h, 0, h * 1.08);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.18, "#f6fbff");
        g.addColorStop(0.45, "#dcebf7");
        g.addColorStop(0.78, "#acc6e3");
        g.addColorStop(1, "#7999bd");
        c.fillStyle = g;
        c.beginPath();
        const k = 0.4 + r() * 0.36;
        c.moveTo(-w, 0);
        c.bezierCurveTo(-w, -h * 0.8, -w * k, -h * 0.52, -w * 0.32, -h * 0.84);
        c.bezierCurveTo(w * 0.32, -h * 1.45, w * 0.98, -h * 0.42, w, 0);
        c.bezierCurveTo(w * 1.05, h * 0.68, w * 0.7, h * 0.95, w * 0.38, h * 0.88);
        c.bezierCurveTo(w * 0.12, h * 0.82, -w * 0.58, h * 1.23, -w * 0.86, h * 0.51);
        c.closePath();
        c.fill();
        c.restore();
      }
      pillows.sort((a, b) => a[1] - b[1]);
      for (const p of pillows) pillow(...p);
      if (load > 0) {
        for (let i = 0; i < 22; i++) {
          let t = (i + 0.5) / 23,
            x = 20 + t * 450,
            y = Y(t) - 22;
          if (r() > load + 0.2) continue;
          let w = 17 + r() * 22 + load * 8,
            h = 8 + r() * 13 + load * 8;
          pillow(Math.max(x, w + 15), y - r() * 8, w, h, Math.atan2(Y(t + 0.01) - Y(t), 4.5) * 0.68);
          for (let k = 0; k < 6; k++)
            spot(
              x - 9 + r() * 19,
              y + r() * 55,
              1 + r() * 4,
              1 + r() * 3,
              r() > 0.5 ? "#adc7de" : "#d7e6f6",
            );
        }
      }
      c.restore();
    }
    c.save();
    c.translate(1536, 768);
    c.fillStyle = "#594839";
    c.fillRect(0, 0, 512, 256);
    const bark = ["#352f2a", "#71604d", "#524239", "#473a2f", "#887059", "#9a8873"];
    for (let i = 0; i < 3800; i++) {
      let x = r() * 512,
        y = r() * 256;
      const l = r() * 18;
      line(x, y, x + r() * 14 - 7, y + l, 1 + r() * 8, bark[Math.floor(r() * bark.length)]);
      line(x, y, x + r() * 9 - 4, y + l, 1, bark[Math.floor(r() * bark.length)]);
    }
    c.restore();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const atlas = makeAtlas();
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), atlas: { value: atlas } },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 light;
      varying vec2 st;
      attribute float exposure;
      attribute vec4 transition;
      void main(){
        float dist=distance(instanceMatrix[3].xz,cameraPosition.xz)/length(instanceMatrix[1].xyz);
        float f=smoothstep(transition.w*.72,transition.w,dist);
        vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(position+f*transition.xyz,1.);
        gl_Position=projectionMatrix*mvPosition;
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        float sun=max(0.,dot(n,vec3(-.54,.59,-.60)));
        light=(vec3(.40,.54,.72)+vec3(.74,.64,.44)*sun)*exposure;
        st=uv;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform sampler2D atlas;
      varying vec3 light;
      varying vec2 st;
      void main(){
        vec4 sampleColor=texture2D(atlas,st);
        if(sampleColor.a<.30) discard;
        gl_FragColor=vec4(sampleColor.rgb*light/max(.45,sampleColor.a),1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
  function tree(shape, lod) {
    let verts = [],
      normals = [],
      uv = [],
      weights = [],
      indices = [],
      transition = [];
    const rnd = stream(5871012 + shape * 40714);
    const wides = [0.174, 0.148, 0.216][shape],
      base = [0.215, 0.163, 0.206][shape];
    const point = (x, y, z, nx, ny, nz, tex, u, v, g, tx = 0, ty = 0, tz = 0) => {
      verts.push(x, y, z);
      normals.push(nx, ny, nz);
      weights.push(g);
      uv.push(((tex % 4) + 0.046 + 0.908 * u) / 4, 1 - ((tex >> 2) + 0.072 + 0.856 * v) / 4);
      transition.push(tx, ty, tz, lod === 0 ? 5 : 12.48);
    };
    function face() {
      let i = verts.length / 3;
      indices.push(i, i + 1, i + 2, i + 2, i + 3, i);
    }
    let N = lod === 0 ? 10 : 4;
    const rings = lod === 0 ? [-0.088, 0.008, 0.065, 0.135, 0.21, 0.41, 0.976] : [-0.088, 0.976];
    for (let segment = 1; segment < rings.length; segment++)
      for (let j = 0; j < N; j++) {
        face();
        for (const k of [0, 1, 2, 3]) {
          const a = ((j + (k === 1 || k === 2 ? 1 : 0)) * tau) / N,
            x = Math.cos(a),
            z = Math.sin(a);
          const idx = k > 1 ? segment : segment - 1,
            y = rings[idx];
          const root = lod === 0 ? Math.max(0, 1 - Math.max(0, y) / 0.1) : 0;
          const rad = 0.018 - (0.016 * (y + 0.088)) / 1.064 + root * (0.003 + 0.002 * Math.sin(3 * a));
          point(
            rad * x,
            y,
            rad * z,
            x,
            0,
            z,
            15,
            a / tau,
            idx % 2 ? 0.02 : 0.98,
            1.1 - 0.58 * (y + 0.088) - root * 0.49,
          );
        }
      }
    // The same skeleton at each resolution keeps the silhouette stable.
    for (let j = 0; j < 17; j++) {
      const t = j / 17,
        y = base + t * (1 - base),
        count = 7 - (t > 0.68 ? 1 : 0) - (t > 0.87 ? 1 : 0);
      const len = wides * (1 - 0.83 * Math.pow(t, 1.54)) * (0.83 + 0.28 * rnd()) * (j === 0 ? 0.81 : 1);
      const a0 = tau * rnd();
      for (let i = 0; i < count; i++) {
        const h = y + (rnd() - 0.5) * 0.036 * (1 - 0.36 * t);
        const a = a0 + ((i + rnd() * 0.54) * tau) / count;
        const l = len * (0.78 + rnd() * 0.36);
        const rise = l * (0.29 * t * t - 0.28 + 0.33 * rnd() + 0.65 * Math.pow(t, 8));
        const tex =
          Math.floor(rnd() * 3) * 5 + Math.min(4, Math.floor(rnd() * 3.31 + shape * 0.38 + t * 0.97));
        const e = (0.69 + 0.42 * rnd()) * (0.75 + t * 0.37);
        const scale = 0.78 + rnd() * 0.42;
        const dx = Math.cos(a),
          dz = Math.sin(a);
        const keep = j < 13 ? (i + j) % 3 === 0 : i % 2 === 0;
        function bough(start, clip, offset, extent, angle, tex, tilt, sag, thick) {
          const X = dx * l * start,
            Z = dz * l * start,
            H = h + rise * start;
          const u = Math.cos(angle),
            v = Math.sin(angle);
          const U = dx * l * extent - dz * l * offset,
            V = dz * l * extent + dx * l * offset;
          face();
          for (const k of [0, 1, 2, 3]) {
            let f = k === 1 || k === 2 ? 1 : 0,
              b = k < 2 ? 1 : 0;
            let q = (0.395 - b) * l * 0.52 * scale * thick * (1 + 0.72 * t * t);
            const x = X + (U - X) * f - v * tilt * q,
              z = Z + (V - Z) * f + u * tilt * q;
            const yy = H + (rise * (extent - start) + sag * l) * f + q;
            const bright = e * (f ? 1 : clip) * (0.84 + 0.16 * (1 - b));
            // Grow peripheral sprays and vary the core thickness gradually.
            let shrink = start > 0 || (lod === 1 && !keep);
            let delta = q * (lod === 0 ? 0.28 : lod === 1 ? 1.77 / 1.28 - 1 : 0);
            point(
              x,
              yy,
              z,
              u,
              0.36 + t * 0.37,
              v,
              tex,
              f,
              b,
              bright,
              shrink ? X - x : -v * tilt * delta,
              shrink ? H - yy : delta,
              shrink ? Z - z : u * tilt * delta,
            );
          }
        }
        if (lod !== 2 || keep) {
          bough(0, 0.42, 0, 1, a, tex, Math.sin(a * 6) * 0.4, 0, lod === 2 ? 1.77 : lod === 1 ? 1.28 : 1);
          if (lod === 0) {
            for (let side of [-1, 1]) {
              const inner = side === 1;
              bough(
                inner ? 0.18 : 0.42,
                0.69,
                side * (inner ? 0.31 : 0.32),
                inner ? 0.35 : 0.82,
                a + side * 0.78,
                (tex + 5 * (1 + (side > 0))) % 15,
                side * 0.5,
                inner ? 0.0 : -0.12,
                inner ? 0.82 : 0.69,
              );
            }
          }
        }
      }
    }
    // Upright new growth at the leader.
    for (let j = 0; j < 3; j++) {
      const a = (j * tau) / 3,
        x = Math.cos(a),
        z = Math.sin(a);
      face();
      for (const k of [0, 1, 2, 3]) {
        const u = k === 1 || k === 2 ? 1 : 0,
          v = k < 2 ? 1 : 0;
        let w = (0.5 - v) * 0.045;
        point(x * w, 0.925 + 0.077 * u, z * w, z, 0.96, -x, 4 + j * 5, u, v, 1);
      }
    }
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    mesh.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    mesh.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    mesh.setAttribute("exposure", new THREE.Float32BufferAttribute(weights, 1));
    mesh.setAttribute("transition", new THREE.Float32BufferAttribute(transition, 4));
    mesh.setIndex(indices);
    return mesh;
  }
  const items = [],
    pools = [];
  const model = new THREE.Object3D();
  function add(x, y, z, h, rotation, seed) {
    const rnd = stream((seed || 0) + items.length * 757);
    model.position.set(x, y, z);
    model.rotation.set((rnd() - 0.5) * 0.068, rotation, (rnd() - 0.5) * 0.065);
    let w = h * (0.85 + rnd() * 0.33);
    model.scale.set(w, h, w);
    model.updateMatrix();
    const shape = Math.floor(rnd() * 3);
    items.push({ x, y: y + h * 0.5, z, h, shape, m: model.matrix.clone() });
  }
  function build() {
    for (let shape = 0; shape < 3; shape++) {
      const n = items.reduce((n, d) => n + (d.shape === shape), 0);
      for (let lod = 0; lod < 3; lod++) {
        const batch = new THREE.InstancedMesh(tree(shape, lod), mat, Math.max(n, 1));
        batch.count = 0;
        batch.frustumCulled = false;
        batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        batch.name = "Spruce " + shape + "." + lod;
        scene.add(batch);
        pools.push(batch);
      }
    }
  }
  const clip = new THREE.Matrix4(),
    frustum = new THREE.Frustum(),
    sphere = new THREE.Sphere();
  function update(camera) {
    camera.updateMatrixWorld();
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(clip);
    for (const b of pools) b.count = 0;
    const p = camera.position;
    for (const d of items) {
      let x = d.x - p.x,
        z = d.z - p.z;
      let r = x * x + z * z;
      if (r > 430 * 430) continue;
      sphere.center.set(d.x, d.y, d.z);
      sphere.radius = d.h * 0.56;
      if (!frustum.intersectsSphere(sphere)) continue;
      let lod = r < d.h * d.h * 25 ? 0 : r < d.h * d.h * 156 ? 1 : 2;
      let b = pools[d.shape * 3 + lod];
      b.setMatrixAt(b.count++, d.m);
    }
    for (const b of pools) {
      b.visible = b.count > 0;
      if (!b.visible) continue;
      b.instanceMatrix.clearUpdateRanges();
      b.instanceMatrix.addUpdateRange(0, b.count * 16);
      b.instanceMatrix.needsUpdate = true;
    }
  }
  return { add, build, update };
}
