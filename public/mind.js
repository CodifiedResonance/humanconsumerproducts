/* The mind: a dark volume of neurons that any concept can sit inside.
   Mind.create(canvas) gives a scene with a camera, the synapse field, and nerves grown to order. */
(function () {
  const PROJECT = `
  uniform mat3 uR; uniform vec2 uRes; uniform float uF, uD, uOy;
  vec3 view(vec3 p){ return uR * p; }
  // screen position in px from the device's centre; z = distance from the eye
  vec3 px(vec3 v){ float d = uD - v.z; return vec3(v.xy * uF / d, d); }
  vec4 clip(vec3 s){
    float n = .25, f = 40.;
    float z = (f + n) / (f - n) - 2. * f * n / ((f - n) * s.z);
    return vec4(vec2(s.x, s.y + uOy) / (uRes * .5), z, 1.) * s.z;
  }`;
  const DITHER = `float dither(){ return (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; }`;

  const RIBBON_V = `
  attribute vec3 aP, aT; attribute vec4 aA; // side, width, distance from soma, phase or nerve index
  ${PROJECT}
  uniform float uT, uGlow, uRing, uNerve, uAct, uHead, uHov, uPx;
  varying float vS, vL; varying vec3 vC;
  void main(){
    vec3 v = view(aP), a = px(v), b = px(view(aP + aT * .01));
    vec2 dir = b.xy - a.xy; float l = length(dir);
    dir = l > 1e-5 ? dir / l : vec2(1., 0.);
    float w = aA.y * uF / a.z;
    float blur = uF * .0034 * abs(a.z - uD) / a.z;
    float hw = max(w, 1.3 * uPx) + blur;
    float thin = clamp(w / hw, .0, 1.);
    vS = aA.x;
    vec3 rest = vec3(.62, .50, .47), fire = vec3(1., .88, .76);
    if (uNerve > .5) {
      float me = 1. - step(.5, abs(aA.w - uAct)), hov = 1. - step(.5, abs(aA.w - uHov));
      float tail = uHead - aA.z;
      float p = tail > 0. ? exp(-tail * 5.) : exp(tail * 40.);
      float ends = smoothstep(0., .05, aA.z);
      float e = (.12 + .16 * me + .16 * hov) * ends + me * p * 1.25 * ends;
      vC = mix(rest, fire, clamp(e * 1.4, 0., 1.)) * e * thin;
    } else {
      float P = 15., turn = uT * 1.15 / P + aA.w, head = fract(turn) * P, tail = head - aA.z;
      // now and again a thought runs Vault blue: bright at the head, deeper behind
      float blue = step(.84, fract(sin(floor(turn) * 12.9898 + aA.w * 78.233) * 43758.5453));
      vec3 vault = mix(vec3(.23, .61, .85), vec3(.604, .816, 1.), exp(-max(tail, 0.) * 3.));
      float p = tail > 0. ? exp(-tail * 2.6) : exp(tail * 16.);
      p *= 1. - smoothstep(3.5, 6., head);
      float r = length(aP - vec3(0., 1., 0.));
      float lit = uGlow * 1.1 / (1. + r * r * .55);
      float q = (r - uRing) / .55, ring = exp(-q * q) * exp(-uRing * .32) * .5;
      float fog = exp(-max(0., a.z - uD) * .13) * smoothstep(.5, 2.4, a.z);
      float e = .20 + p * .50 + lit * .24 + ring;
      vec3 c = mix(rest, fire, clamp(p * .8 + ring, 0., 1.));
      vC = mix(c, vault, blue * clamp(p * 2.2, 0., 1.)) * (e + blue * p * .25) * fog * thin;
    }
    a.xy += vec2(-dir.y, dir.x) * aA.x * hw;
    gl_Position = clip(a);
  }`;
  const RIBBON_F = `precision mediump float; varying float vS; varying vec3 vC;
  void main(){ float e = exp(-vS * vS * 4.) - .018; gl_FragColor = vec4(vC * e, 1.); }`;

  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let q = s;
      q = Math.imul(q ^ (q >>> 15), q | 1);
      q ^= q + Math.imul(q ^ (q >>> 7), q | 61);
      return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
    };
  }
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

  // paths: arrays of [x, y, z, width, distance, phase]
  function ribbons(paths) {
    const v = [], ix = [];
    let n = 0;
    for (const P of paths) {
      for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], p = P[i];
        const t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
        for (const s of [-1, 1]) v.push(p[0], p[1], p[2], t[0], t[1], t[2], s, p[3], p[4], p[5]);
        if (i) ix.push(n - 2, n - 1, n, n - 1, n + 1, n);
        n += 2;
      }
    }
    return { v: new Float32Array(v), ix: new Uint32Array(ix) };
  }

  function growField() {
    const R = rng(90210), paths = [];
    const g = () => (R() + R() + R() - 1.5) * 1.15;
    const branch = (p, dir, w, d, phase, depth) => {
      const steps = Math.round(16 + R() * 14), step = 0.075 + R() * 0.02, path = [];
      let q = p.slice(), t = dir, curl = [g(), g(), g()];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        // a soma's branches start thick and thin out; small swellings along the way
        const ww = w * (1 - 0.55 * u) * (1 + 0.5 * Math.pow(Math.max(0, Math.sin(u * 19 + phase * 40)), 12)) + (depth === 0 ? 0.05 * Math.exp(-u * 9) : 0);
        path.push([q[0], q[1], q[2], ww, d + i * step, phase]);
        if (i % 6 === 5) curl = [g(), g(), g()];
        t = norm([t[0] + curl[0] * 0.13, t[1] + curl[1] * 0.13, t[2] + curl[2] * 0.13]);
        q = [q[0] + t[0] * step, q[1] + t[1] * step, q[2] + t[2] * step];
      }
      paths.push(path);
      if (depth < 3) {
        const kids = R() < 0.35 ? 3 : 2;
        for (let k = 0; k < kids; k++) branch(q, norm([t[0] + g() * 0.95, t[1] + g() * 0.95, t[2] + g() * 0.95]), w * 0.5, d + steps * step, phase, depth + 1);
      }
    };
    let made = 0, guard = 0;
    while (made < 38 && guard++ < 4000) {
      const x = (R() - 0.5) * 17, y = -3.4 + R() * 9, z = -10 + R() * 13.6;
      if (Math.abs(x) < 2.3 + Math.max(0, z) * 0.35 && z > -3.2) continue; // keep the middle of the mind clear
      made++;
      const phase = R(), arms = 4 + Math.floor(R() * 3);
      for (let i = 0; i < arms; i++) branch([x, y, z], norm([g(), g(), g()]), 0.026, 0, phase, 0);
    }
    return paths;
  }

  function create(canvas) {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('OES_element_index_uint') || !gl.getExtension('OES_standard_derivatives')) return null;

    function program(vs, fs) {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, 'precision highp float;' + vs], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, a = {};
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); }
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i < n; i++) { const k = gl.getActiveAttrib(p, i).name; a[k] = gl.getAttribLocation(p, k); }
      return { p, u, a };
    }
    function buffer(data, target, usage) {
      const b = gl.createBuffer(); target = target || gl.ARRAY_BUFFER;
      gl.bindBuffer(target, b); gl.bufferData(target, data, usage || gl.STATIC_DRAW);
      return b;
    }
    const on = new Set();
    // layout: [[name, size, offset in floats], ...] over one interleaved buffer
    function attribs(prog, buf, layout, stride) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      for (const [k, size, off] of layout) {
        const loc = prog.a[k];
        if (loc === undefined) continue;
        gl.enableVertexAttribArray(loc); on.add(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4);
      }
    }
    function clearAttribs() { on.forEach((l) => gl.disableVertexAttribArray(l)); on.clear(); }

    const ribbon = program(RIBBON_V, RIBBON_F);
    const LAY = [['aP', 3, 0], ['aT', 3, 3], ['aA', 4, 6]];
    const load = (paths) => { const m = ribbons(paths); return { v: buffer(m.v), i: buffer(m.ix, gl.ELEMENT_ARRAY_BUFFER), n: m.ix.length }; };
    const field = load(growField());
    let nerves = null;

    const cam = { R: new Float32Array(9), W: 1, H: 1, dpr: 1, F: 1, D: 7, S: 100, oy: 0 };
    const mind = {
      gl, cam, program, buffer, attribs, clearAttribs, rng, PROJECT, DITHER,
      entry: [], glow: 0, ring: 30, act: -1, head: 9, hover: -1,
      look(yaw, pitch) {
        const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), r = cam.R;
        // column-major: pitch * yaw
        r[0] = cy; r[1] = sp * sy; r[2] = -cp * sy;
        r[3] = 0; r[4] = cp; r[5] = sp;
        r[6] = sy; r[7] = -sp * cy; r[8] = cp * cy;
      },
      // S: css px per world unit at the device; oy: css px from the canvas top to the device
      size(W, H, dpr, S, oy) {
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        Object.assign(cam, { W, H, dpr, S, oy, F: S * cam.D * dpr });
      },
      use(prog) {
        gl.useProgram(prog.p);
        const u = prog.u;
        gl.uniformMatrix3fv(u.uR, false, cam.R);
        gl.uniform2f(u.uRes, canvas.width, canvas.height);
        gl.uniform1f(u.uF, cam.F); gl.uniform1f(u.uD, cam.D);
        gl.uniform1f(u.uOy, canvas.height / 2 - cam.oy * cam.dpr);
      },
      // grow a nerve from each screen point (css px) to the device
      grow(points, pitch) {
        const R = rng(77), paths = [], cp = Math.cos(pitch), sp = Math.sin(pitch);
        points.forEach((pt, i) => {
          const x = (pt[0] - cam.W / 2) / cam.S, y0 = (cam.oy - pt[1]) / cam.S;
          const a = [x, y0 * cp, -y0 * sp], side = Math.sign(x) || 1;
          // each nerve climbs in from the dark and meets the opening at its own point on the rim
          const phi = [0.05, -0.1, 0.5, 0.2, 0.55][i % 5], b = [side * 0.434 * Math.cos(phi), 0, 0.434 * Math.sin(phi)];
          mind.entry[i] = Math.atan2(b[2], b[0]);
          const h = Math.hypot(a[0] - b[0], a[1] - b[1]);
          const c1 = [a[0] - side * h * 0.10, a[1] - h * 0.42, a[2] + 0.25], c2 = [b[0] + side * h * 0.5, b[1] - 0.34, b[2] + 0.22];
          const f1 = R() * 6, f2 = R() * 6, n = 90, main = [];
          for (let k = 0; k <= n; k++) {
            const u = k / n, v = 1 - u, w = 0.035 * h * Math.sin(Math.PI * u);
            const q = [0, 1, 2].map((m) => v * v * v * a[m] + 3 * v * v * u * c1[m] + 3 * v * u * u * c2[m] + u * u * u * b[m]);
            q[0] += w * Math.sin(u * 13 + f1); q[1] += w * Math.sin(u * 17 + f2);
            main.push([q[0], q[1], q[2], 0.011 + 0.006 * Math.pow(Math.max(0, Math.sin(u * 40 + f1)), 10), u, i]);
          }
          paths.push(main);
          // a few fine side branches so it reads as living tissue, not a wire
          for (let s = 0; s < 6; s++) {
            const k0 = 14 + Math.floor(R() * 62), o = main[k0], twig = [];
            let q = o.slice(0, 3), t = norm([R() - 0.5, R() - 0.5, R() - 0.5]);
            const len = 12 + Math.floor(R() * 14);
            for (let k = 0; k <= len; k++) {
              twig.push([q[0], q[1], q[2], 0.007 * (1 - k / len) + 0.002, o[4] + k * 0.006, i]);
              t = norm([t[0] + (R() - 0.5) * 0.5, t[1] + (R() - 0.5) * 0.5, t[2] + (R() - 0.5) * 0.5]);
              q = [q[0] + t[0] * 0.03, q[1] + t[1] * 0.03, q[2] + t[2] * 0.03];
            }
            paths.push(twig);
          }
        });
        if (nerves) { gl.deleteBuffer(nerves.v); gl.deleteBuffer(nerves.i); }
        nerves = load(paths);
      },
      begin() {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0.0155, 0.0115, 0.012, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
      },
      light() { gl.blendFunc(gl.ONE, gl.ONE); },
      matter() { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); },
      drawSynapses(t, nerve) {
        mind.use(ribbon);
        const u = ribbon.u;
        gl.uniform1f(u.uT, t); gl.uniform1f(u.uGlow, mind.glow); gl.uniform1f(u.uRing, mind.ring);
        gl.uniform1f(u.uAct, mind.act); gl.uniform1f(u.uHead, mind.head); gl.uniform1f(u.uHov, mind.hover);
        gl.uniform1f(u.uPx, cam.dpr * 0.5);
        const m = nerve ? nerves : field;
        gl.uniform1f(u.uNerve, nerve ? 1 : 0);
        attribs(ribbon, m.v, LAY, 10);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
        gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
        clearAttribs();
      }
    };
    return mind;
  }
  window.Mind = { create };
})();
