/* The caster: say it, it travels down the nerve, it forms in light above the device. */
(function () {
  const canvas = document.getElementById('mind');
  const buttons = [...document.querySelectorAll('#thoughts button')];
  const label = document.querySelector('.label'), name = document.querySelector('.name');
  const mind = Mind.create(canvas);
  if (!mind) return;
  const { gl, cam } = mind;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = Math.min(innerWidth, innerHeight) < 600;
  const PITCH = 0.2, N = small ? 9000 : 14000;

  // ---- the device: a turned profile, lit by what it casts ----
  const lathe = (() => {
    // radius, height, material (0 stone, 1 brass, 2 glass)
    const P = [[0, -0.012, 2], [0.35, -0.012, 2], [0.352, -0.012, 1], [0.362, 0, 1], [0.374, 0, 1], [0.38, -0.006, 0], [0.545, -0.006, 0],
      [0.55, -0.002, 1], [0.566, -0.003, 1], [0.58, -0.013, 1], [0.584, -0.03, 1], [0.58, -0.036, 0], [0.58, -0.2, 0], [0.57, -0.226, 0], [0.545, -0.24, 0]];
    const v = [], n = 128;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nr = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      for (let k = 0; k < n; k++) {
        const q = [k, k + 1].map((j) => { const t = (j / n) * Math.PI * 2; return [Math.cos(t), Math.sin(t)]; });
        const pt = (p, c) => v.push(p[0] * c[0], p[1], p[0] * c[1], nr * c[0], ny, nr * c[1], b[2]);
        pt(a, q[0]); pt(b, q[0]); pt(b, q[1]); pt(a, q[0]); pt(b, q[1]); pt(a, q[1]);
      }
    }
    return { n: v.length / 7, b: mind.buffer(new Float32Array(v)) };
  })();
  const device = mind.program(`attribute vec3 aP, aN; attribute float aM; ${mind.PROJECT}
    varying vec3 vP, vN; varying float vM;
    void main(){ vP = aP; vN = aN; vM = aM; gl_Position = clip(px(view(aP))); }`,
  `precision highp float; varying vec3 vP, vN; varying float vM; uniform mat3 uR; uniform float uGlow, uFlash; ${mind.DITHER}
    float room(vec3 r){ // what the metal sees: two dim presences in the dark
      return pow(max(dot(r, normalize(vec3(-.75, .5, .35))), 0.), 9.) + .55 * pow(max(dot(r, normalize(vec3(.8, .35, -.2))), 0.), 14.) + .25 * pow(max(dot(r, normalize(vec3(.35, .3, 1.))), 0.), 24.);
    }
    void main(){
      vec3 n = normalize(vN), e = normalize(vec3(uR[0][2], uR[1][2], uR[2][2]) * 7. - vP), r = reflect(-e, n);
      vec3 L = vec3(0., .75, 0.) - vP; float d2 = dot(L, L); L = normalize(L);
      float glare = max(dot(n, L), 0.) / (.4 + d2) * (uGlow * .55 + uFlash * .5);
      float key = max(dot(n, normalize(vec3(-.6, .55, .5))), 0.);
      vec3 warm = vec3(1., .86, .72), c;
      if (vM < .5) c = vec3(.105, .092, .086) * (key * .34 + .05) + vec3(.20, .17, .15) * warm * glare + vec3(.05, .045, .043) * room(r);
      else if (vM < 1.5) c = vec3(.80, .62, .42) * (room(r) * .85 + .035 + glare * .55);
      else {
        float q = length(vP.xz) / .35;
        c = vec3(.012, .011, .014) + warm * (exp(-q * q * 3.2) * (.10 + .34 * uGlow) + uFlash * .5 * exp(-q * q * 2.)) + vec3(.10) * room(r);
      }
      gl_FragColor = vec4(c + dither(), 1.);
    }`);

  // ---- soft light: the pool on the table, and the column rising from the glass ----
  const quad = mind.buffer(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]));
  const pool = mind.program(`attribute vec2 aQ; ${mind.PROJECT} varying vec2 vQ;
    void main(){ vQ = aQ * 3.4; gl_Position = clip(px(view(vec3(vQ.x, -.241, vQ.y)))); }`,
  `precision highp float; varying vec2 vQ; uniform float uGlow, uFlash; ${mind.DITHER}
    void main(){ float r = length(vQ);
      float a = exp(-r * 1.75) * (.045 + .20 * uGlow + .16 * uFlash) * smoothstep(.5, .95, r) * smoothstep(3.4, 2., r);
      gl_FragColor = vec4(vec3(1., .82, .68) * a + dither() * smoothstep(3.4, 2.5, r), 1.); }`);
  const column = mind.program(`attribute vec2 aQ; ${mind.PROJECT} varying vec2 vQ;
    void main(){ vQ = vec2(aQ.x, aQ.y * .5 + .5); vec3 v = view(vec3(0., vQ.y * 1.9, 0.)); v.x += aQ.x * mix(.40, .95, vQ.y); gl_Position = clip(px(v)); }`,
  `precision highp float; varying vec2 vQ; uniform float uGlow, uFlash; ${mind.DITHER}
    void main(){ float x = vQ.x; float a = (exp(-x * x * 3.5) - .03) * pow(1. - vQ.y, 1.7) * smoothstep(0., .04, vQ.y) * (.050 * uGlow + .10 * uFlash);
      gl_FragColor = vec4(vec3(1., .88, .76) * max(a, 0.) + dither() * step(.004, a), 1.); }`);

  // ---- what is cast ----
  const grain = mind.program(`attribute vec3 aP; attribute vec2 aK; ${mind.PROJECT}
    uniform float uT, uGlow, uRot, uSize; uniform vec3 uHand; varying vec3 vC;
    void main(){
      float c = cos(uRot), s = sin(uRot);
      vec3 p = vec3(aP.x * c + aP.z * s, aP.y, aP.z * c - aP.x * s), a = px(view(p));
      vec2 d = a.xy - uHand.xy; float l = length(d), reach = uF / uD * .34; // light gives way around a hand
      a.xy += d / max(l, 1.) * uHand.z * reach * .55 * exp(-l * l / (reach * reach));
      gl_Position = clip(a);
      gl_PointSize = max(1.5, uSize * aK.y * uD / a.z);
      float near = clamp((uD + 1.1 - a.z) / 2.2, 0., 1.);
      float e = smoothstep(0., .16, aP.y) * (.16 + .50 * near * near) * (.82 + .18 * sin(uT * 2.1 + aK.y * 91.)) * (.4 + .6 * uGlow);
      vC = mix(vec3(1., .87, .74), vec3(.604, .816, 1.), aK.x) * e;
    }`,
  `precision mediump float; varying vec3 vC;
    void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; gl_FragColor = vec4(vC * (exp(-r * 5.) - .0067), 1.); }`);

  const forms = new Forms(N), R = mind.rng(7);
  const pos = new Float32Array(N * 3), rest = new Float32Array(N * 3), gate = new Float32Array(N), kind = new Float32Array(N * 2);
  for (let k = 0; k < N; k++) {
    const a = R() * 6.2832, r = Math.sqrt(R()) * 0.3, i = k * 3;
    rest[i] = pos[i] = Math.cos(a) * r; rest[i + 1] = pos[i + 1] = -0.03; rest[i + 2] = pos[i + 2] = Math.sin(a) * r;
    kind[k * 2] = R() < 0.16 ? 1 : 0; kind[k * 2 + 1] = 0.55 + R() * R() * 1.5;
  }
  const posBuf = mind.buffer(pos, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW), kindBuf = mind.buffer(kind);

  // ---- saying it ----
  const TRAVEL = 0.95;
  let t = 0, form = null, current = -1, castAt = -99, lit = true, glow = 0, flash = 0, touched = -99;
  function cast(i, byHand) {
    current = mind.act = i; castAt = t; lit = false; form = forms.all[i];
    if (byHand) touched = t;
    for (let k = 0; k < N; k++) gate[k] = t + TRAVEL + Math.random() * 0.85;
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
  }
  buttons.forEach((b, i) => {
    b.addEventListener('click', () => cast(i, true));
    b.addEventListener('pointerenter', () => { mind.hover = i; });
    b.addEventListener('pointerleave', () => { mind.hover = -1; });
  });

  // ---- hands ----
  let drag = null, spin = 0, turned = 0, auto = 0.5, hx = 0, hy = 0, hand = 0, handOn = false, lookX = 0, lookY = 0, wantX = 0, wantY = 0;
  canvas.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX }; spin = 0; touched = t; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} });
  addEventListener('pointermove', (e) => {
    const b = canvas.getBoundingClientRect();
    hx = (e.clientX - b.left - cam.W / 2) * cam.dpr; hy = (cam.oy - (e.clientY - b.top)) * cam.dpr;
    handOn = e.pointerType === 'mouse' || !!drag;
    wantX = (e.clientX - b.left) / cam.W - 0.5; wantY = (e.clientY - b.top) / cam.H - 0.5;
    if (drag && e.pointerId === drag.id) { const dx = e.clientX - drag.x; drag.x = e.clientX; turned += dx * 0.008; spin = dx * 0.4; touched = t; }
  });
  const release = (e) => { drag = null; if (e.pointerType !== 'mouse') handOn = false; };
  addEventListener('pointerup', release); addEventListener('pointercancel', release);
  document.documentElement.addEventListener('pointerleave', () => { handOn = false; });

  // ---- fit: the device stands on its label, the cast fills the space above ----
  let quality = Math.min(small ? 2 : 1.75, devicePixelRatio || 1);
  const stacked = matchMedia('(max-width:820px) and (orientation:portrait)');
  function fit() {
    const box = canvas.getBoundingClientRect(), W = box.width, H = box.height;
    const top = stacked.matches ? buttons[4].getBoundingClientRect().bottom - box.top - 6 : name.offsetHeight - 6;
    const floor = label.getBoundingClientRect().top - box.top - 20;
    const S = Math.max(60, Math.min((floor - top) / 2.55, W * 0.43));
    const oy = floor - 0.38 * S - Math.max(0, (floor - top - 2.55 * S) * 0.35);
    mind.size(W, H, quality, S, oy);
    mind.grow(buttons.map((b) => {
      const r = b.getBoundingClientRect();
      const x = r.left - box.left + r.width / 2;
      return [x, r.top - box.top + r.height / 2 + 15];
    }), PITCH);
  }
  new ResizeObserver(fit).observe(canvas);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  fit();

  const out = [0, 0, 0];
  function step(dt) {
    t += dt;
    if (current < 0) { if (t > 0.35) cast(0, false); }
    else if (!still && t - castAt > 9.5 && t - touched > 14) cast((current + 1) % 5, false);
    mind.head = (t - castAt) / TRAVEL;
    if (!lit && t - castAt > TRAVEL) { lit = true; flash = 1; mind.ring = 0; }
    mind.ring += dt * 3.2;
    flash *= Math.exp(-2.3 * dt);
    glow += ((lit && form ? 1 : 0.22) - glow) * (1 - Math.exp(-(lit ? 1.7 : 4) * dt));
    mind.glow = glow + flash * 0.5;
    if (!still) auto += 0.15 * dt;
    if (!drag) { turned += spin * dt; spin *= Math.exp(-3 * dt); }
    forms.autoRot = auto;
    hand += ((handOn ? 1 : 0) - hand) * (1 - Math.exp(-5 * dt));
    const e = 1 - Math.exp(-1.6 * dt);
    lookX += (wantX - lookX) * e; lookY += (wantY - lookY) * e;
    if (!form) return;
    const B = form.base, mod = form.mod, sink = 1 - Math.exp(-6.5 * dt), rise = 1 - Math.exp(-2.9 * dt), mt = still ? 0 : t;
    for (let k = 0, i = 0; k < N; k++, i += 3) {
      let x, y, z, q;
      if (t < gate[k]) { x = rest[i]; y = rest[i + 1]; z = rest[i + 2]; q = sink; }
      else {
        if (mod) { mod(k, mt, out); x = out[0]; y = out[1]; z = out[2]; } else { x = B[i]; y = B[i + 1]; z = B[i + 2]; }
        q = rise;
      }
      pos[i] += (x - pos[i]) * q; pos[i + 1] += (y - pos[i + 1]) * q; pos[i + 2] += (z - pos[i + 2]) * q;
    }
  }
  function soft(prog) {
    mind.use(prog); mind.attribs(prog, quad, [['aQ', 2, 0]], 2);
    gl.uniform1f(prog.u.uGlow, glow); gl.uniform1f(prog.u.uFlash, flash);
    gl.drawArrays(gl.TRIANGLES, 0, 6); mind.clearAttribs();
  }
  function draw() {
    const m = still ? 0 : 1;
    mind.look(m * (0.035 * Math.sin(t * 0.11) + lookX * 0.07), PITCH + m * (0.012 * Math.sin(t * 0.17) + lookY * 0.03));
    mind.begin();
    gl.disable(gl.BLEND);
    mind.use(device);
    mind.attribs(device, lathe.b, [['aP', 3, 0], ['aN', 3, 3], ['aM', 1, 6]], 7);
    gl.uniform1f(device.u.uGlow, glow); gl.uniform1f(device.u.uFlash, flash);
    gl.drawArrays(gl.TRIANGLES, 0, lathe.n); mind.clearAttribs();
    mind.light();
    mind.drawField(still ? 6 : t);
    soft(pool); soft(column);
    mind.use(grain);
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
    mind.attribs(grain, posBuf, [['aP', 3, 0]], 3); mind.attribs(grain, kindBuf, [['aK', 2, 0]], 2);
    gl.uniform1f(grain.u.uT, still ? 0 : t); gl.uniform1f(grain.u.uGlow, glow); gl.uniform1f(grain.u.uRot, auto + turned);
    gl.uniform1f(grain.u.uSize, (2.3 + cam.S * 0.0085) * cam.dpr);
    gl.uniform3f(grain.u.uHand, hx, hy, hand);
    gl.drawArrays(gl.POINTS, 0, N); mind.clearAttribs();
  }

  let last = 0, slow = 0, dead = false;
  canvas.addEventListener('webglcontextlost', () => { dead = true; });
  function frame(ms) {
    if (dead) return;
    requestAnimationFrame(frame);
    const gap = last ? ms - last : 16; last = ms;
    step(Math.min(0.05, gap / 1000)); draw();
    // ease the resolution down on a device that can't keep up
    if (gap > 26 && gap < 200) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 50 && quality > 1) { quality = Math.max(1, quality * 0.75); slow = 0; fit(); }
  }
  requestAnimationFrame(frame);
})();
