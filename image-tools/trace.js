// Picture to flat vector shapes: masks, clean-up, stencil bridges and smooth outlines. No dependencies, no upload.
const Trace = (() => {
  const fmt = n => { const s = n.toFixed(1); return s.endsWith('.0') ? s.slice(0, -2) : s }
  const hex = c => '#' + c.map(v => ('0' + Math.round(Math.max(0, Math.min(255, v))).toString(16)).slice(-2)).join('')
  const lumOf = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b

  // Three box blurs are close to a Gaussian. Edges repeat.
  function blur(src, w, h, r) {
    if (r < 1) return src
    let a = Float32Array.from(src), b = new Float32Array(a.length)
    const pass = (s, d, n, m, step, line) => {
      const k = 1 / (2 * r + 1)
      for (let j = 0; j < m; j++) {
        const o = j * line, at = i => s[o + Math.max(0, Math.min(n - 1, i)) * step]
        let sum = 0
        for (let i = -r; i <= r; i++) sum += at(i)
        for (let i = 0; i < n; i++) { d[o + i * step] = sum * k; sum += at(i + r + 1) - at(i - r) }
      }
    }
    for (let t = 0; t < 3; t++) { pass(a, b, w, h, 1, w); pass(b, a, h, w, w, 1) }
    return a
  }

  // Transparent parts count as white paper. Contrast and brightness act before the smoothing.
  function prepare(px, w, h, o) {
    const n = w * h, k = Math.pow(4, (o.contrast || 0) / 100), lift = (o.brightness || 0) * 1.275
    const ch = [0, 1, 2].map(() => new Float32Array(n))
    for (let i = 0; i < n; i++) {
      const a = px[i * 4 + 3] / 255
      for (let c = 0; c < 3; c++) {
        let v = px[i * 4 + c] * a + 255 * (1 - a)
        v = (v - 127.5) * k + 127.5 + lift
        v = v < 0 ? 0 : v > 255 ? 255 : v
        ch[c][i] = o.invert ? 255 - v : v
      }
    }
    return ch.map(c => blur(c, w, h, Math.round(o.smooth || 0)))
  }
  const gray = ch => ch[0].map((v, i) => lumOf(v, ch[1][i], ch[2][i]))

  // K-means on a sample. Fixed starting points, so the same picture always gives the same colors.
  function palette(ch, n, k) {
    const step = Math.max(1, Math.floor(n / 9000)), pts = []
    for (let i = 0; i < n; i += step) pts.push([ch[0][i], ch[1][i], ch[2][i]])
    const dist = (p, c) => { const m = (p[0] + c[0]) / 2, r = p[0] - c[0], g = p[1] - c[1], b = p[2] - c[2]; return (2 + m / 256) * r * r + 4 * g * g + (2 + (255 - m) / 256) * b * b }
    const mean = pts.reduce((s, p) => s.map((v, i) => v + p[i] / pts.length), [0, 0, 0])
    let first = pts[0], far = -1
    for (const p of pts) { const d = dist(p, mean); if (d > far) { far = d; first = p } }
    const cs = [first.slice()], best = pts.map(p => dist(p, first))
    while (cs.length < k) {
      // Weighted by the square root so that a few stray pixels do not claim a color.
      let total = 0; for (const d of best) total += Math.sqrt(d)
      let at = total * ((cs.length * 0.618034 + 0.37) % 1), j = 0
      while (j < best.length - 1 && (at -= Math.sqrt(best[j])) > 0) j++
      let pick = j, top = best[j]
      for (let q = 1; q < 40; q++) { const z = (j + q * 7919) % pts.length; if (best[z] > top) { top = best[z]; pick = z } }
      if (top < 1) break
      cs.push(pts[pick].slice())
      for (let i = 0; i < pts.length; i++) best[i] = Math.min(best[i], dist(pts[i], cs[cs.length - 1]))
    }
    for (let t = 0; t < 14; t++) {
      const sum = cs.map(() => [0, 0, 0, 0])
      for (const p of pts) { let b = 0, bd = 1e12; cs.forEach((c, i) => { const d = dist(p, c); if (d < bd) { bd = d; b = i } }); const s = sum[b]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++ }
      sum.forEach((s, i) => { if (s[3]) cs[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]] })
    }
    cs.sort((a, b) => lumOf(...b) - lumOf(...a))
    const index = new Uint8Array(n)
    for (let i = 0; i < n; i++) { const p = [ch[0][i], ch[1][i], ch[2][i]]; let b = 0, bd = 1e12; for (let c = 0; c < cs.length; c++) { const d = dist(p, cs[c]); if (d < bd) { bd = d; b = c } } index[i] = b }
    return { colors: cs.map(hex), index }
  }

  // Label 4-connected areas where test(mask value) is true.
  function areas(mask, w, h, value) {
    const id = new Int32Array(w * h).fill(-1), list = [], stack = new Int32Array(w * h)
    for (let s = 0; s < id.length; s++) {
      if (id[s] >= 0 || mask[s] !== value) continue
      const me = list.length; let top = 0, size = 0, edge = false; stack[top++] = s; id[s] = me
      while (top) {
        const p = stack[--top], x = p % w, y = (p - x) / w; size++
        if (!x || !y || x === w - 1 || y === h - 1) edge = true
        if (x && id[p - 1] < 0 && mask[p - 1] === value) { id[p - 1] = me; stack[top++] = p - 1 }
        if (x < w - 1 && id[p + 1] < 0 && mask[p + 1] === value) { id[p + 1] = me; stack[top++] = p + 1 }
        if (y && id[p - w] < 0 && mask[p - w] === value) { id[p - w] = me; stack[top++] = p - w }
        if (y < h - 1 && id[p + w] < 0 && mask[p + w] === value) { id[p + w] = me; stack[top++] = p + w }
      }
      list.push({ size, edge })
    }
    return { id, list }
  }
  // Fill holes and remove specks smaller than min pixels.
  function clean(mask, w, h, min) {
    if (min < 2) return mask
    for (const v of [1, 0]) { const a = areas(mask, w, h, v); for (let i = 0; i < mask.length; i++) if (a.id[i] >= 0 && a.list[a.id[i]].size < min) mask[i] = 1 - v }
    return mask
  }
  // A stencil sheet must stay in one piece: join every island of material to the sheet by its shortest gap.
  function bridge(mask, w, h, width) {
    for (let y = 0; y < h; y++) mask[y * w] = mask[y * w + w - 1] = 0
    for (let x = 0; x < w; x++) mask[x] = mask[(h - 1) * w + x] = 0
    const a = areas(mask, w, h, 0), home = a.id[0], n = w * h, from = new Int32Array(n).fill(-2)
    const joined = new Uint8Array(a.list.length); joined[home] = 1
    const cells = a.list.map(() => []); for (let i = 0; i < n; i++) if (a.id[i] >= 0) cells[a.id[i]].push(i)
    let count = 0, now = 0; const paths = [], line = [[]], cost = new Int32Array(n).fill(1 << 30)
    const push = (p, c) => { cost[p] = c; (line[c] = line[c] || []).push(p) }
    const add = i => { for (const p of cells[i]) { from[p] = -1; push(p, now) } }
    add(home)
    // Shortest paths in order of length: a straight step costs 5, a diagonal step 7.
    for (; now < line.length; now++) for (let z = 0; line[now] && z < line[now].length; z++) {
      const p = line[now][z], x = p % w, y = (p - x) / w
      if (cost[p] !== now) continue
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const X = x + i, Y = y + j; if ((!i && !j) || X < 0 || Y < 0 || X >= w || Y >= h) continue
        const t = Y * w + X, island = a.id[t], c = now + (i && j ? 7 : 5)
        if (island >= 0) {
          if (joined[island]) continue
          let e = p; while (from[e] >= 0) e = from[e]
          paths.push([X, Y, e % w, Math.floor(e / w)]); joined[island] = 1; count++; add(island)
        } else if (c < cost[t]) { from[t] = p; push(t, c) }
      }
    }
    const r = Math.max(1, width / 2)
    for (const [x0, y0, x1, y1] of paths) {
      const len = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / len, uy = (y1 - y0) / len, ext = 1.5
      for (let y = Math.floor(Math.min(y0, y1) - r - 2); y <= Math.max(y0, y1) + r + 2; y++) for (let x = Math.floor(Math.min(x0, x1) - r - 2); x <= Math.max(x0, x1) + r + 2; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue
        const u = (x - x0) * ux + (y - y0) * uy, v = Math.abs((x - x0) * uy - (y - y0) * ux)
        if (u >= -ext && u <= len + ext && v <= r) mask[y * w + x] = 0
      }
    }
    return count
  }

  function simplify(p, tol) {
    if (p.length < 8) return p
    const keep = new Uint8Array(p.length), st = []; let far = 0, fd = -1
    for (let i = 1; i < p.length; i++) { const d = (p[i][0] - p[0][0]) ** 2 + (p[i][1] - p[0][1]) ** 2; if (d > fd) { fd = d; far = i } }
    keep[0] = keep[far] = 1; st.push([0, far], [far, p.length])
    while (st.length) {
      const [a, b] = st.pop(), A = p[a], B = p[b % p.length], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1; let m = 0, at = -1
      for (let i = a + 1; i < b; i++) { const d = Math.abs((p[i][0] - A[0]) * dy - (p[i][1] - A[1]) * dx) / L; if (d > m) { m = d; at = i } }
      if (m > tol) { keep[at] = 1; st.push([a, at], [at, b]) }
    }
    return p.filter((_, i) => keep[i])
  }
  // Marching squares at 0.5 on a softened mask, one unit outside the picture is empty, so every outline closes.
  function outline(mask, w, h, soft, scale, tol) {
    const f = blur(mask, w, h, soft), W = w + 2, at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : f[y * w + x]
    const next = new Map(), key = (x, y, side) => ((y + 1) * W + x + 1) * 2 + side
    const link = (a, b) => next.set(a, b)
    for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
      const a = at(x, y) >= 0.5, b = at(x + 1, y) >= 0.5, c = at(x + 1, y + 1) >= 0.5, d = at(x, y + 1) >= 0.5, code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0)
      if (!code || code === 15) continue
      const T = key(x, y, 0), R = key(x + 1, y, 1), B = key(x, y + 1, 0), L = key(x, y, 1)
      if (code === 5) { link(L, T); link(R, B); continue } // two corners touching: keep them apart
      if (code === 10) { link(T, R); link(B, L); continue }
      const e = { 1: [L, T], 2: [T, R], 3: [L, R], 4: [R, B], 6: [T, B], 7: [L, B], 8: [B, L], 9: [B, T], 11: [B, R], 12: [R, L], 13: [R, T], 14: [T, L] }[code]
      link(e[0], e[1])
    }
    const point = k => {
      const side = k & 1, c = k >> 1, x = c % W - 1, y = Math.floor(c / W) - 1, a = at(x, y), b = side ? at(x, y + 1) : at(x + 1, y), t = (0.5 - a) / (b - a)
      const X = side ? x : x + t, Y = side ? y + t : y
      return [Math.max(0, Math.min(w, X + 0.5)), Math.max(0, Math.min(h, Y + 0.5))]
    }
    let d = '', shapes = 0
    for (const start of [...next.keys()]) {
      if (!next.has(start)) continue
      let k = start; const p = []
      while (next.has(k)) { p.push(point(k)); const t = next.get(k); next.delete(k); k = t }
      if (p.length < 4) continue
      const q = simplify(p, tol), n = q.length; if (n < 3) continue
      shapes++
      const onEdge = v => v[0] <= 0.01 || v[1] <= 0.01 || v[0] >= w - 0.01 || v[1] >= h - 0.01
      // Curves through the middle of each side; long straight sides and picture edges stay straight.
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = v => fmt(v[0] * scale) + ' ' + fmt(v[1] * scale)
      const cut = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.min(0.5, 2.2 / (L || 1)); return [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r] }
      for (let i = 0; i < n; i++) {
        const a = q[(i + n - 1) % n], b = q[i], c = q[(i + 1) % n]
        if (onEdge(b)) { d += (i ? 'L' : 'M') + s(b); continue }
        const u = cut(b, a), v = cut(b, c)
        d += (i ? 'L' : 'M') + s(u) + 'Q' + s(b) + ' ' + s(v)
      }
      d += 'Z'
    }
    return { d, shapes }
  }

  function posterize(px, w, h, W, o) {
    const n = w * h, ch = prepare(px, w, h, o), scale = W / w; let colors, index
    if (o.palette) {
      const g = gray(ch), k = o.colors, hist = new Uint32Array(256); for (const v of g) hist[Math.round(v)]++
      // Cut points halfway between even steps and equal areas, so dark and light pictures both use every tone.
      const cut = []; let sum = 0, j = 1
      for (let v = 0; v < 256 && j < k; v++) { sum += hist[v]; while (j < k && sum >= n * j / k) { cut.push((v + 256 * j / k) / 2); j++ } }
      while (cut.length < k - 1) cut.push(256 * (cut.length + 1) / k)
      index = Uint8Array.from(g, v => { let i = 0; while (i < k - 1 && v >= cut[i]) i++; return k - 1 - i })
      const a = [1, 3, 5].map(i => parseInt(o.palette[0].slice(i, i + 2), 16)), b = [1, 3, 5].map(i => parseInt(o.palette[1].slice(i, i + 2), 16))
      colors = Array.from({ length: k }, (_, i) => hex(a.map((v, c) => v + (b[c] - v) * i / (k - 1))))
    } else ({ colors, index } = palette(ch, n, o.colors))
    const layers = [{ name: 'Color 1', color: colors[0], d: `M0 0H${fmt(W)}V${fmt(h * scale)}H0Z`, shapes: 1 }]
    for (let c = 1; c < colors.length; c++) {
      const m = Uint8Array.from(index, v => v >= c ? 1 : 0); clean(m, w, h, o.speck)
      const t = outline(m, w, h, 1, scale, 0.3); layers.push({ name: 'Color ' + (c + 1), color: colors[c], d: t.d, shapes: t.shapes })
    }
    return layers
  }

  function stencil(px, w, h, W, o) {
    const g = gray(prepare(px, w, h, o)), scale = W / w, layers = []
    for (let i = 0; i < o.layers; i++) {
      // Layer 1 holds the largest, lightest area. The last layer is the darkest detail.
      const cut = 255 * (o.threshold / 100) * (o.layers === 1 ? 1 : 1.35 - 0.85 * i / (o.layers - 1))
      const m = Uint8Array.from(g, v => v < cut ? 1 : 0); clean(m, w, h, o.speck)
      const bridges = o.bridge > 0 ? bridge(m, w, h, Math.max(3, o.bridge / scale)) : 0
      let islands = 0; if (!o.bridge) islands = areas(m, w, h, 0).list.filter(a => !a.edge).length
      const t = outline(m, w, h, 1, scale, 0.3)
      layers.push({ name: 'Layer ' + (i + 1), d: t.d, shapes: t.shapes, bridges, islands })
    }
    return layers
  }

  // Ben-Day printing: every dot in a tint is the same size. Shadows are solid ink.
  function benday(px, w, h, W, o) {
    const g = gray(prepare(px, w, h, o)), H = h * W / w, scale = W / w, out = []
    const p = W / o.detail, a = o.angle * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), n = Math.ceil(Math.hypot(W, H) / 2 / p) + 1, r = p * o.dot / 200, k = r * 0.5523
    const lo = 255 * o.shadow / 100, hi = 255 * o.light / 100, mid = (lo + hi) / 2
    const flat = Uint8Array.from(g, v => v < (o.two ? mid : 0) ? 1 : 0)
    if (o.two) { clean(flat, w, h, o.speck); const t = outline(flat, w, h, 1, scale, 0.3); out.push({ name: 'Second color', color: o.color2, d: t.d, shapes: t.shapes }) }
    let d = '', dots = 0
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const x = W / 2 + (i * cos - j * sin) * p, y = H / 2 + (i * sin + j * cos) * p
      if (x < r || y < r || x > W - r || y > H - r) continue
      const v = g[Math.min(h - 1, Math.floor(y / scale)) * w + Math.min(w - 1, Math.floor(x / scale))]
      if (v >= hi || v < lo * 0.8) continue
      dots++
      const X0 = fmt(x - r), X1 = fmt(x + r), Y = fmt(y), q = v => fmt(v)
      d += `M${X1} ${Y}C${X1} ${q(y + k)} ${q(x + k)} ${q(y + r)} ${q(x)} ${q(y + r)}C${q(x - k)} ${q(y + r)} ${X0} ${q(y + k)} ${X0} ${Y}C${X0} ${q(y - k)} ${q(x - k)} ${q(y - r)} ${q(x)} ${q(y - r)}C${q(x + k)} ${q(y - r)} ${X1} ${q(y - k)} ${X1} ${Y}Z`
    }
    out.push({ name: 'Dots', color: o.color, d, shapes: dots, dots: true })
    const m = Uint8Array.from(g, v => v < lo ? 1 : 0); clean(m, w, h, o.speck)
    const t = outline(m, w, h, 1, scale, 0.3); out.push({ name: 'Ink', color: o.ink, d: t.d, shapes: t.shapes })
    return out
  }
  return { posterize, stencil, benday, bridge, areas, outline, clean }
})()
if (typeof module !== 'undefined') module.exports = Trace
