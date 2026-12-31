/* The caster: say it, it travels down the nerve, it forms in light above the opening. */
(function () {
  const canvas = document.getElementById('mind');
  const buttons = [...document.querySelectorAll('#thoughts button')];
  const label = document.querySelector('.label'), name = document.querySelector('.name');
  const stillLife = () => canvas.parentNode.classList.add('still');
  let mind = null;
  try { mind = Mind.create(canvas); } catch (_) {}
  if (!mind) return stillLife();
  const { gl, cam } = mind;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = Math.min(innerWidth, innerHeight) < 600;
  const PITCH = 0.27, N = small ? 9000 : 14000;

  // ---- the opening ----
  // The device's final shape isn't known, so it isn't drawn. What is certain: light comes out of something.
  // Only the opening is defined; around it a shoulder of dark material catches the light and is lost again.
  const RIM = 0.42, EDGE = 0.446, LOST = 1.1;
  const surface = (() => {
    const v = [], n = 160, radii = [0, RIM];
    for (let i = 0; i <= 5; i++) radii.push(RIM + ((EDGE - RIM) * (i + 1)) / 6);
    for (let i = 1; i <= 16; i++) radii.push(EDGE + ((LOST - EDGE) * i) / 16);
    const y = (q) => (q <= EDGE ? 0 : -0.26 * Math.pow((q - EDGE) / (LOST - EDGE), 1.7));
    for (let i = 1; i < radii.length; i++) for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.283185, b = ((k + 1) / n) * 6.283185, r0 = radii[i - 1], r1 = radii[i];
      const at = (r, t) => [r * Math.cos(t), y(r), r * Math.sin(t)];
      v.push(...at(r0, a), ...at(r1, a), ...at(r1, b), ...at(r0, a), ...at(r1, b), ...at(r0, b));
    }
    return { n: v.length / 3, b: mind.buffer(new Float32Array(v)) };
  })();
  const opening = mind.program(`attribute vec3 aP; ${mind.PROJECT} varying vec3 vP;
    void main(){ vP = aP; gl_Position = clip(px(view(aP))); }`,
  `#extension GL_OES_standard_derivatives : enable
    precision highp float; varying vec3 vP; uniform mat3 uR; uniform float uD, uGlow, uFlash, uIn, uRun; ${mind.DITHER}
    const float RIM = ${RIM}, EDGE = ${EDGE}, LOST = ${LOST.toFixed(1)}, DEEP = .21;
    // hairlines that stay hairlines at any size, and melt to their average when too fine to draw
    float lines(float x, float w){ float f = fwidth(x), d = abs(fract(x - .5) - .5); return mix(1. - smoothstep(w, w + f * 1.2, d), w * 2., clamp(f * 1.6 - .35, 0., 1.)); }
    void main(){
      vec3 eye = vec3(uR[0][2], uR[1][2], uR[2][2]) * uD, e = normalize(eye - vP);
      float r = length(vP.xz), th = atan(vP.z, vP.x);
      vec3 warm = vec3(1., .87, .74), white = vec3(1., .96, .90), c = vec3(0.); float a = 1.;
      float fine = max(.0035, fwidth(r) * .85), hair = exp(-pow((r - RIM - .005) / fine, 2.)) * pow(.0035 / fine, .35);
      float power = .10 + .62 * uGlow + .85 * uFlash;
      // the thought arrives: light runs both ways round the rim from where the nerve touches it
      float gap = abs(mod(th - uIn + 9.42478, 6.283185) - 3.14159);
      float front = uRun * 3.6, run = smoothstep(front, front - .5, gap) * exp(-max(0., uRun - .55) * 2.6) * step(.001, uRun);
      if (r < RIM) {
        // look down through the glass into the well
        vec3 d = refract(-e, vec3(0., 1., 0.), .70);
        float tf = DEEP / -d.y; vec2 f = vP.xz + d.xz * tf; float fr = length(f) / RIM;
        if (fr < 1.) {
          float core = exp(-fr * fr * 7.), halo = exp(-fr * fr * 1.5);
          float ring = lines(fr * 9., .05) * (.30 + .7 * halo);
          float fan = lines(atan(f.y, f.x) * 72. / 6.283185, .07) * smoothstep(.22, .5, fr) * smoothstep(1., .8, fr), shut = smoothstep(1., .90, fr);
          c = white * core * power * 1.25 + warm * power * (halo * .20 + ring * .20 + fan * .085); c *= .25 + .75 * shut;
        } else {
          float A = dot(d.xz, d.xz), B = dot(vP.xz, d.xz), C = r * r - RIM * RIM;
          float t = (-B + sqrt(max(0., B * B - A * C))) / A, h = clamp(-d.y * t / DEEP, 0., 1.); // 0 at the lip, 1 at the floor
          float step_ = lines(h * 8., .07);
          c = warm * power * (.022 + .30 * pow(h, 2.2) + step_ * (.05 + .34 * h * h)) * (.25 + .75 * smoothstep(1., .86, h));
        }
        float fres = pow(1. - max(e.y, 0.), 5.);
        c += warm * uGlow * fres * .10 * smoothstep(RIM, 0., r);          // the cast, faint in the glass
        c *= smoothstep(RIM, RIM - .012, r) * .65 + .35;                    // the lip shades its own edge
      } else if (r < EDGE) {
        float u = (r - RIM) / (EDGE - RIM), nl = u * 2. - 1.;               // a rounded lip, -1 inside, 1 outside
        vec2 o = vP.xz / r; vec3 n = normalize(vec3(o.x * nl, 1. - .55 * nl * nl, o.y * nl)), q = reflect(-e, n);
        float inner = smoothstep(.62, 0., u);
        float room = pow(max(dot(q, normalize(vec3(-.72, .55, .42))), 0.), 14.) + .5 * pow(max(dot(q, normalize(vec3(.8, .4, -.3))), 0.), 20.);
        c = warm * (inner * power * .34 + room * .26 + .012) + white * run * .3;
      } else {
        float u = (r - EDGE) / (LOST - EDGE), slope = 1.7 * .26 * pow(u, .7) / (LOST - EDGE);
        vec2 o = vP.xz / r; vec3 n = normalize(vec3(o.x * slope, 1., o.y * slope));
        vec3 L = vec3(0., .85, 0.) - vP; float d2 = dot(L, L); L /= sqrt(d2);
        float lost = pow(1. - smoothstep(0., .72, u), 1.6);
        float sheen = pow(max(dot(n, normalize(L + e)), 0.), 22.);
        float key = pow(max(dot(reflect(-e, n), normalize(vec3(-.72, .55, .42))), 0.), 7.);
        c = warm * ((.030 * max(dot(n, L), 0.) + .10 * sheen) * (uGlow + uFlash) / (.5 + d2) + .030 * key + .003);
        c += warm * exp(-u * 26.) * (.10 * power + .25 * run);              // spill from the lip
        float facing = smoothstep(.02, .30, dot(n, e));                     // no silhouette: it turns away into the dark
        c *= lost * facing;
        a = (1. - smoothstep(.25, .9, u)) * facing;
      }
      float uneven = .62 + .38 * cos(th * 2. + .9) * cos(th - .6);
      c += white * hair * (power * .60 * uneven + .05 + run * 1.1);
      gl_FragColor = vec4(c + dither() * a, a);
    }`);

  // ---- soft light: the pool on the table, and the column rising from the glass ----
  const quad = mind.buffer(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]));
  const pool = mind.program(`attribute vec2 aQ; ${mind.PROJECT} varying vec2 vQ;
    void main(){ vQ = aQ * 3.4; gl_Position = clip(px(view(vec3(vQ.x, -.27, vQ.y)))); }`,
  `precision highp float; varying vec2 vQ; uniform float uGlow, uFlash; ${mind.DITHER}
    void main(){ float r = length(vQ);
      float a = exp(-r * 1.75) * (.045 + .20 * uGlow + .16 * uFlash) * smoothstep(.45, 1.7, r) * smoothstep(3.4, 2., r);
      gl_FragColor = vec4(vec3(1., .82, .68) * a + dither() * smoothstep(3.4, 2.5, r), 1.); }`);
  const column = mind.program(`attribute vec2 aQ; ${mind.PROJECT} varying vec2 vQ;
    void main(){ vQ = vec2(aQ.x, aQ.y * .5 + .5); vec3 v = view(vec3(0., vQ.y * 1.9, 0.)); v.x += aQ.x * mix(.44, .98, vQ.y); gl_Position = clip(px(v)); }`,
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

  // ---- fit: the opening sits just above its label, the cast fills the space above ----
  let quality = Math.min(small ? 2 : 1.75, devicePixelRatio || 1);
  const stacked = matchMedia('(max-width:820px) and (orientation:portrait)');
  function fit() {
    const box = canvas.getBoundingClientRect(), W = box.width, H = box.height;
    const top = stacked.matches ? buttons[4].getBoundingClientRect().bottom - box.top - 6 : name.offsetHeight - 6;
    const floor = label.getBoundingClientRect().top - box.top - 20;
    const S = Math.max(60, Math.min((floor - top) / 2.45, W * 0.43));
    const oy = floor - 0.26 * S - Math.max(0, (floor - top - 2.45 * S) * 0.35);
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
    const ts = still ? 6 : t;
    mind.light(); mind.drawSynapses(ts, false); soft(pool);
    mind.matter(); mind.use(opening);
    mind.attribs(opening, surface.b, [['aP', 3, 0]], 3);
    gl.uniform1f(opening.u.uGlow, glow); gl.uniform1f(opening.u.uFlash, flash);
    gl.uniform1f(opening.u.uIn, mind.entry[Math.max(0, current)]); gl.uniform1f(opening.u.uRun, Math.max(0, t - castAt - TRAVEL * 0.92));
    gl.drawArrays(gl.TRIANGLES, 0, surface.n); mind.clearAttribs();
    mind.light(); mind.drawSynapses(ts, true); soft(column);
    mind.use(grain);
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
    mind.attribs(grain, posBuf, [['aP', 3, 0]], 3); mind.attribs(grain, kindBuf, [['aK', 2, 0]], 2);
    gl.uniform1f(grain.u.uT, still ? 0 : t); gl.uniform1f(grain.u.uGlow, glow); gl.uniform1f(grain.u.uRot, auto + turned);
    gl.uniform1f(grain.u.uSize, (2.3 + cam.S * 0.0085) * cam.dpr);
    gl.uniform3f(grain.u.uHand, hx, hy, hand);
    gl.drawArrays(gl.POINTS, 0, N); mind.clearAttribs();
  }

  let last = 0, slow = 0, dead = false;
  canvas.addEventListener('webglcontextlost', () => { dead = true; stillLife(); });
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
