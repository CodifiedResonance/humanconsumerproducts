/* The five casts, as point clouds: house, tree, whale, city, galaxy. */
class Forms {
  constructor(N) { this.autoRot = 0; this.all = [this.makeHouse(N), this.makeTree(N), this.makeWhale(N), this.makeCity(N), this.makeGalaxy(N)]; }

  rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let q = s;
      q = Math.imul(q ^ (q >>> 15), q | 1);
      q ^= q + Math.imul(q ^ (q >>> 7), q | 61);
      return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
    };
  }

  len3(a, b) {
    return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }

  seg(L, a, b, n, jit, R, aux) {
    for (let i = 0; i < n; i++) {
      const u = (i + R()) / Math.max(1, n);
      L.push([
        a[0] + (b[0] - a[0]) * u + (R() - 0.5) * jit,
        a[1] + (b[1] - a[1]) * u + (R() - 0.5) * jit,
        a[2] + (b[2] - a[2]) * u + (R() - 0.5) * jit,
        aux || 0
      ]);
    }
  }

  face(L, a, b, c, n, R, tri) {
    for (let i = 0; i < n; i++) {
      let u = R();
      let v = R();
      if (tri && u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      L.push([
        a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v,
        a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v,
        a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v,
        0
      ]);
    }
  }

  fit(L, half, y0, y1) {
    let x0 = 1e9, x1 = -1e9, ya = 1e9, yb = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of L) {
      if (p[0] < x0) x0 = p[0];
      if (p[0] > x1) x1 = p[0];
      if (p[1] < ya) ya = p[1];
      if (p[1] > yb) yb = p[1];
      if (p[2] < z0) z0 = p[2];
      if (p[2] > z1) z1 = p[2];
    }
    const s = Math.min((2 * half) / Math.max(1e-6, x1 - x0), (2 * half) / Math.max(1e-6, z1 - z0), (y1 - y0) / Math.max(1e-6, yb - ya));
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;
    for (const p of L) {
      p[0] = (p[0] - mx) * s;
      p[2] = (p[2] - mz) * s;
      p[1] = y0 + (p[1] - ya) * s;
    }
    return L;
  }

  pack(L, N, R, modFactory) {
    const base = new Float32Array(N * 3);
    const aux = new Float32Array(N);
    const n = L.length;
    const idx = new Array(N);
    for (let k = 0; k < N; k++) idx[k] = n >= N ? Math.floor((k * n) / N) : k < n ? k : Math.floor(R() * n);
    for (let k = N - 1; k > 0; k--) {
      const m = Math.floor(R() * (k + 1));
      const tmp = idx[k];
      idx[k] = idx[m];
      idx[m] = tmp;
    }
    for (let k = 0; k < N; k++) {
      const p = L[idx[k]];
      base[k * 3] = p[0];
      base[k * 3 + 1] = p[1];
      base[k * 3 + 2] = p[2];
      aux[k] = p[3] || 0;
    }
    return { base: base, aux: aux, mod: modFactory ? modFactory(base, aux) : null };
  }

  makeHouse(N) {
    const R = this.rng(11);
    const L = [];
    const W = 0.8, D = 0.62, H = 0.84, RH = 1.42;
    const a = [-W, 0, -D], b = [W, 0, -D], c = [W, 0, D], d = [-W, 0, D];
    const e = [-W, H, -D], f = [W, H, -D], g = [W, H, D], h = [-W, H, D];
    const r1 = [-W, RH, 0], r2 = [W, RH, 0];
    const edges = [[a, b], [b, c], [c, d], [d, a], [e, f], [f, g], [g, h], [h, e], [a, e], [b, f], [c, g], [d, h], [r1, r2], [e, r1], [h, r1], [f, r2], [g, r2]];
    const rect = (x0, x1, y0, y1, zf) => [
      [[x0, y0, zf], [x1, y0, zf]], [[x1, y0, zf], [x1, y1, zf]], [[x1, y1, zf], [x0, y1, zf]], [[x0, y1, zf], [x0, y0, zf]]
    ];
    const opens = [
      [[-0.15, 0, D], [-0.15, 0.5, D]], [[-0.15, 0.5, D], [0.15, 0.5, D]], [[0.15, 0.5, D], [0.15, 0, D]]
    ].concat(rect(0.32, 0.6, 0.34, 0.62, D), rect(-0.6, -0.32, 0.34, 0.62, D));
    opens.push([[W, 0.34, -0.2], [W, 0.34, 0.2]], [[W, 0.34, 0.2], [W, 0.62, 0.2]], [[W, 0.62, 0.2], [W, 0.62, -0.2]], [[W, 0.62, -0.2], [W, 0.34, -0.2]]);
    let el = 0;
    for (const s of edges) el += this.len3(s[0], s[1]);
    let ol = 0;
    for (const s of opens) ol += this.len3(s[0], s[1]);
    const M = Math.round(N * 1.25);
    const nE = M * 0.56, nO = M * 0.14, nF = M * 0.3;
    for (const s of edges) this.seg(L, s[0], s[1], Math.round((nE * this.len3(s[0], s[1])) / el), 0.012, R);
    for (const s of opens) this.seg(L, s[0], s[1], Math.round((nO * this.len3(s[0], s[1])) / ol), 0.008, R);
    const faces = [
      [a, b, e, 1.6 * H, false], [d, c, h, 1.6 * H, false], [a, d, e, 1.24 * H, false], [b, c, f, 1.24 * H, false],
      [e, f, r1, 1.36, false], [h, g, r1, 1.36, false], [e, h, r1, 0.36, true], [f, g, r2, 0.36, true]
    ];
    let fa = 0;
    for (const q of faces) fa += q[3];
    for (const q of faces) this.face(L, q[0], q[1], q[2], Math.round((nF * q[3]) / fa), R, q[4]);
    this.fit(L, 0.84, 0.18, 1.78);
    return this.pack(L, N, R, null);
  }

  makeTree(N) {
    const R = this.rng(23);
    const segs = [];
    const grow = (p, d, len, depth) => {
      const q = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len];
      segs.push([p, q, depth]);
      if (depth >= 6) return;
      const kids = depth === 0 ? 3 : R() < 0.3 ? 3 : 2;
      let u = Math.abs(d[1]) < 0.9 ? [-d[2], 0, d[0]] : [0, d[2], -d[1]];
      const ul = Math.hypot(u[0], u[1], u[2]) || 1;
      u = [u[0] / ul, u[1] / ul, u[2] / ul];
      const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      const az0 = R() * Math.PI * 2;
      for (let i = 0; i < kids; i++) {
        const tilt = 0.4 + R() * 0.4;
        const az = az0 + (i * Math.PI * 2) / kids + (R() - 0.5) * 0.7;
        const ca = Math.cos(az), sa = Math.sin(az), ct = Math.cos(tilt), st = Math.sin(tilt);
        let nd = [
          d[0] * ct + (u[0] * ca + v[0] * sa) * st,
          d[1] * ct + (u[1] * ca + v[1] * sa) * st + 0.16,
          d[2] * ct + (u[2] * ca + v[2] * sa) * st
        ];
        const nl = Math.hypot(nd[0], nd[1], nd[2]) || 1;
        nd = [nd[0] / nl, nd[1] / nl, nd[2] / nl];
        grow(q, nd, len * (0.68 + R() * 0.1), depth + 1);
      }
    };
    grow([0, 0, 0], [0, 1, 0], 0.66, 0);
    const L = [];
    const M = Math.round(N * 1.3);
    const wt = (depth) => 2.8 * Math.pow(0.7, depth);
    let tw = 0;
    for (const s of segs) tw += this.len3(s[0], s[1]) * wt(s[2]);
    for (const s of segs) {
      const n = Math.max(1, Math.round((M * 0.9 * this.len3(s[0], s[1]) * wt(s[2])) / tw));
      const jit = 0.088 * Math.pow(0.6, s[2]) + 0.006;
      this.seg(L, s[0], s[1], n, jit, R);
      if (s[2] === 6) {
        for (let j = 0; j < 2; j++) L.push([s[1][0] + (R() - 0.5) * 0.04, s[1][1] + (R() - 0.5) * 0.04, s[1][2] + (R() - 0.5) * 0.04, 0]);
      }
    }
    this.fit(L, 0.98, 0.14, 2.05);
    return this.pack(L, N, R, (B) => (k, t, out) => {
      const y = B[k * 3 + 1];
      const sway = 0.035 * y * y * Math.sin(t * 0.8 + y * 0.6);
      out[0] = B[k * 3] + sway;
      out[1] = y;
      out[2] = B[k * 3 + 2] + sway * 0.4;
    });
  }

  makeWhale(N) {
    const R = this.rng(37);
    const L = [];
    const M = Math.round(N * 1.3);
    const yc = (u) => 1.0 - 0.1 * u * u;
    const rad = (u) => 0.27 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, u / 0.93))), 0.55) * (1 - 0.6 * u) + 0.012;
    const bx = (u) => -1 + 1.72 * u;
    for (let i = 0; i < M * 0.6; i++) {
      const u = R(), th = R() * Math.PI * 2, r = rad(u);
      L.push([bx(u), yc(u) + r * 0.8 * Math.cos(th), r * Math.sin(th), 0]);
    }
    for (let p = -2; p <= 2; p++) {
      const th = Math.PI + p * 0.16;
      for (let i = 0; i < M * 0.016; i++) {
        const u = 0.04 + R() * 0.42, r = rad(u) * 1.01;
        L.push([bx(u), yc(u) + r * 0.8 * Math.cos(th), r * Math.sin(th), 0]);
      }
    }
    for (let i = 0; i < M * 0.14; i++) {
      const s = Math.sqrt(R());
      const side = R() < 0.5 ? -1 : 1;
      const chord = 0.17 * Math.pow(1 - s, 0.6) + 0.015;
      const xle = 0.7 + 0.12 * s;
      const pick = R();
      const fr = pick < 0.35 ? 0 : pick < 0.6 ? 1 : R();
      L.push([xle + chord * fr, yc(1) + (xle + chord * fr - 0.7) * 1.1 + (R() - 0.5) * 0.015, side * (0.03 + s * 0.52), 0]);
    }
    for (let side = -1; side <= 1; side += 2) {
      const root = [-0.5, yc(0.29) - 0.12, side * 0.2];
      const tip = [-0.16, yc(0.29) - 0.4, side * 0.64];
      for (let i = 0; i < M * 0.07; i++) {
        const v = R();
        const w = (R() - 0.5) * 0.17 * (1 - 0.6 * v);
        L.push([root[0] + (tip[0] - root[0]) * v + w, root[1] + (tip[1] - root[1]) * v + (R() - 0.5) * 0.01, root[2] + (tip[2] - root[2]) * v, 0]);
      }
    }
    for (let i = 0; i < M * 0.02; i++) {
      const v = R();
      const u = 0.64 + v * 0.08;
      const r = rad(u);
      L.push([bx(u), yc(u) + r * 0.8 + 0.06 * (1 - Math.abs(v - 0.4) * 2) * R(), (R() - 0.5) * 0.02, 0]);
    }
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 8; i++) {
        const r = rad(0.1);
        L.push([bx(0.1) + (R() - 0.5) * 0.02, yc(0.1) - 0.02 + (R() - 0.5) * 0.02, side * r * 0.98, 0]);
      }
    }
    this.fit(L, 1.0, 0.62, 1.9);
    const self = this;
    return this.pack(L, N, R, (B) => (k, t, out) => {
      const x = B[k * 3];
      const z = B[k * 3 + 2];
      const u = Math.max(0, (x + 0.15) / 1.15);
      // keep the whale near profile while the Drive turns, with a slow three-quarter sway
      const yaw = -(self.autoRot || 0) + 0.35 * Math.sin(t * 0.3) - 0.3;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      out[0] = x * c + z * s;
      out[1] = B[k * 3 + 1] + 0.085 * u * u * Math.sin(t * 1.6 - x * 2.4) + 0.03 * Math.sin(t * 0.7);
      out[2] = z * c - x * s;
    });
  }

  makeCity(N) {
    const R = this.rng(41);
    const L = [];
    const M = Math.round(N * 1.3);
    const cs = 0.27;
    const towers = [];
    for (let i = -3; i <= 3; i++) {
      for (let j = -3; j <= 3; j++) {
        const x = i * cs + (R() - 0.5) * 0.03;
        const z = j * cs + (R() - 0.5) * 0.03;
        const dd = Math.hypot(x, z);
        if (dd > 0.95 || R() < 0.1) continue;
        const b = 0.065 + R() * 0.04;
        const h = Math.max(0.1, (0.12 + 1.3 * Math.pow(R(), 1.8)) * (1.25 - 0.8 * dd));
        towers.push([x, z, b, h, R() * Math.PI * 2]);
      }
    }
    let tw = 0;
    for (const T of towers) tw += T[3] + 0.25;
    for (const T of towers) {
      const x = T[0], z = T[1], b = T[2], h = T[3], ph = T[4];
      const n = Math.round((M * 0.82 * (h + 0.25)) / tw);
      const c4 = [[x - b, z - b], [x + b, z - b], [x + b, z + b], [x - b, z + b]];
      const nv = Math.round(n * 0.55), nr = Math.round(n * 0.25), nw = n - nv - nr;
      for (let q = 0; q < 4; q++) this.seg(L, [c4[q][0], 0, c4[q][1]], [c4[q][0], h, c4[q][1]], Math.round(nv / 4), 0.006, R, ph);
      for (let q = 0; q < 4; q++) {
        const A = c4[q], Bq = c4[(q + 1) % 4];
        this.seg(L, [A[0], h, A[1]], [Bq[0], h, Bq[1]], Math.round(nr / 4), 0.006, R, ph);
      }
      for (let w = 0; w < nw; w++) {
        const q = Math.floor(R() * 4), A = c4[q], Bq = c4[(q + 1) % 4];
        const u = 0.2 + Math.floor(R() * 3) * 0.3;
        const yy = Math.min(h - 0.03, 0.05 + Math.floor(R() * Math.max(1, h / 0.07)) * 0.07);
        L.push([A[0] + (Bq[0] - A[0]) * u, Math.max(0.02, yy), A[1] + (Bq[1] - A[1]) * u, ph]);
      }
    }
    const ng = M * 0.18;
    for (let i = 0; i < ng * 0.35; i++) {
      const a = R() * Math.PI * 2;
      L.push([Math.cos(a) * 1.02, 0, Math.sin(a) * 1.02, -1]);
    }
    for (let i = 0; i < ng * 0.65; i++) {
      const lane = (Math.floor(R() * 8) - 3.5) * cs;
      const lim = Math.sqrt(Math.max(0, 1.02 * 1.02 - lane * lane));
      const o = (R() * 2 - 1) * lim;
      if (R() < 0.5) L.push([lane, 0, o, -1]);
      else L.push([o, 0, lane, -1]);
    }
    this.fit(L, 0.98, 0.14, 1.95);
    return this.pack(L, N, R, (B, A) => (k, t, out) => {
      const y = B[k * 3 + 1];
      const ph = A[k];
      out[0] = B[k * 3];
      out[2] = B[k * 3 + 2];
      out[1] = ph < 0 ? y : 0.14 + (y - 0.14) * (1 + 0.1 * Math.sin(t * 0.9 + ph));
    });
  }

  makeGalaxy(N) {
    const R = this.rng(53);
    const L = [];
    const M = Math.round(N * 1.2);
    const gs = () => (R() + R() + R() + R() - 2) / 0.577;
    for (let i = 0; i < M * 0.16; i++) L.push([gs() * 0.08, gs() * 0.045, gs() * 0.08, 0]);
    for (let i = 0; i < M * 0.78; i++) {
      const arm = i % 2;
      const r = 0.1 + 0.9 * Math.pow(R(), 0.85);
      const th = arm * Math.PI + r * 4.6 + gs() * 0.14 * (1.15 - 0.5 * r);
      const rr = r + gs() * 0.03;
      L.push([Math.cos(th) * rr, gs() * 0.022 * (1.2 - r), Math.sin(th) * rr, 0]);
    }
    for (let i = 0; i < M * 0.06; i++) {
      const a = R() * Math.PI * 2, r = 0.2 + R() * 0.85, hh = (R() - 0.5) * 0.5;
      L.push([Math.cos(a) * r, hh * (1 - r * 0.5), Math.sin(a) * r, 0]);
    }
    const self = this;
    return this.pack(L, N, R, (B) => (k, t, out) => {
      const x = B[k * 3], yl = B[k * 3 + 1], z = B[k * 3 + 2];
      const a = t * 0.22, ca = Math.cos(a), sa = Math.sin(a);
      const xr = x * ca - z * sa, zr = x * sa + z * ca;
      const cl = Math.cos(0.62), sl = Math.sin(0.62);
      const y2 = yl * cl - zr * sl, z2 = yl * sl + zr * cl;
      const ar = self.autoRot || 0, cr = Math.cos(ar), sr = Math.sin(ar);
      out[0] = xr * cr - z2 * sr;
      out[1] = 1.08 + y2 * 0.92;
      out[2] = xr * sr + z2 * cr;
    });
  }

}
