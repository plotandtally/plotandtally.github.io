// Halftone engine: pixels in, vector path data out. Shared by the plugin window, the tests and the demo videos.
const Halftone = (() => {
  const MAX = 40000
  const f = n => { const s = n.toFixed(2); return s.indexOf('.') < 0 ? s : s.replace(/\.?0+$/, '') }
  const hex = c => '#' + c.map(v => ('0' + Math.round(Math.max(0, Math.min(255, v))).toString(16)).slice(-2)).join('')
  const parse = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
  // Summed-area table, so the average of any square costs four lookups.
  function table(values, w, h) {
    const t = new Float64Array((w + 1) * (h + 1))
    for (let y = 0; y < h; y++) {
      let row = 0
      for (let x = 0; x < w; x++) { row += values[y * w + x]; t[(y + 1) * (w + 1) + x + 1] = t[y * (w + 1) + x + 1] + row }
    }
    return (cx, cy, r) => {
      const x0 = Math.max(0, Math.min(w - 1, Math.floor(cx - r))), y0 = Math.max(0, Math.min(h - 1, Math.floor(cy - r)))
      const x1 = Math.max(x0 + 1, Math.min(w, Math.ceil(cx + r))), y1 = Math.max(y0 + 1, Math.min(h, Math.ceil(cy + r))), W = w + 1
      return (t[y1 * W + x1] - t[y0 * W + x1] - t[y1 * W + x0] + t[y0 * W + x0]) / ((x1 - x0) * (y1 - y0))
    }
  }
  function channels(px, w, h, o) {
    const n = w * h, k = Math.pow(4, (o.contrast || 0) / 100), lift = (o.brightness || 0) / 200, c = o.mode === 'cmyk'
    const out = c ? [0, 1, 2, 3].map(() => new Float32Array(n)) : [new Float32Array(n)]
    const tone = v => { v = (v - 0.5) * k + 0.5 - lift; v = v < 0 ? 0 : v > 1 ? 1 : v; return o.invert ? 1 - v : v }
    for (let i = 0; i < n; i++) {
      const a = px[i * 4 + 3] / 255, r = px[i * 4] / 255, g = px[i * 4 + 1] / 255, b = px[i * 4 + 2] / 255
      if (!c) { out[0][i] = tone(1 - (0.2126 * r + 0.7152 * g + 0.0722 * b)) * a; continue }
      const C = tone(1 - r), M = tone(1 - g), Y = tone(1 - b), K = Math.min(C, M, Y), black = Math.pow(K, 1.5), d = 1 - black || 1
      out[0][i] = a * (C - black) / d; out[1][i] = a * (M - black) / d; out[2][i] = a * (Y - black) / d; out[3][i] = a * black
    }
    return out
  }
  const KAPPA = 0.5522847498
  function mark(shape, x, y, area, p, cos, sin) {
    if (shape === 'dot') {
      const r = Math.min(p * Math.sqrt(area / Math.PI) * (1 + 0.26 * Math.pow(area, 4)), p * 0.712), k = r * KAPPA
      return { r, d: `M${f(x + r)} ${f(y)}C${f(x + r)} ${f(y + k)} ${f(x + k)} ${f(y + r)} ${f(x)} ${f(y + r)}C${f(x - k)} ${f(y + r)} ${f(x - r)} ${f(y + k)} ${f(x - r)} ${f(y)}C${f(x - r)} ${f(y - k)} ${f(x - k)} ${f(y - r)} ${f(x)} ${f(y - r)}C${f(x + k)} ${f(y - r)} ${f(x + r)} ${f(y - k)} ${f(x + r)} ${f(y)}Z`, ex: r, ey: r }
    }
    let q
    if (shape === 'square') { const s = p * Math.sqrt(area) / 2; q = [[-s, -s], [s, -s], [s, s], [-s, s]] }
    else { const s = p * Math.sqrt(area) * (0.7072 + 0.2929 * Math.pow(area, 4)); q = [[0, -s], [s, 0], [0, s], [-s, 0]] }
    let ex = 0, ey = 0
    const pts = q.map(([u, v]) => { const a = u * cos - v * sin, b = u * sin + v * cos; ex = Math.max(ex, Math.abs(a)); ey = Math.max(ey, Math.abs(b)); return f(x + a) + ' ' + f(y + b) })
    return { r: Math.max(ex, ey), d: 'M' + pts.join('L') + 'Z', ex, ey }
  }
  function layer(name, color, blend) { return { name, color, blend: !!blend, parts: [], count: 0, x0: 1e9, y0: 1e9 } }
  function put(l, d, x0, y0) { l.parts.push(d); l.count++; if (x0 < l.x0) l.x0 = x0; if (y0 < l.y0) l.y0 = y0 }
  // Visit the centres of a rotated grid that covers w x h.
  function grid(w, h, p, deg, visit) {
    const a = deg * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), n = Math.ceil(Math.hypot(w, h) / 2 / p) + 1
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const x = w / 2 + (i * cos - j * sin) * p, y = h / 2 + (i * sin + j * cos) * p
      if (x > -p / 2 && y > -p / 2 && x < w + p / 2 && y < h + p / 2) visit(x, y, cos, sin)
    }
  }
  function lines(l, w, h, p, deg, at) {
    const a = deg * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), n = Math.ceil(Math.hypot(w, h) / 2 / p) + 1, step = p / 2
    const m = Math.ceil(Math.hypot(w, h) / 2 / step) + 1
    for (let j = -n; j <= n; j++) {
      let run = []
      const close = () => {
        if (run.length > 1) {
          const top = [], bottom = []; let x0 = 1e9, y0 = 1e9
          for (const [x, y, s] of run) {
            const ax = x + sin * s, ay = y - cos * s, bx = x - sin * s, by = y + cos * s
            top.push(f(ax) + ' ' + f(ay)); bottom.unshift(f(bx) + ' ' + f(by)); x0 = Math.min(x0, ax, bx); y0 = Math.min(y0, ay, by)
          }
          put(l, 'M' + top.concat(bottom).join('L') + 'Z', x0, y0)
        }
        run = []
      }
      for (let i = -m; i <= m; i++) {
        const x = w / 2 + i * step * cos - j * p * sin, y = h / 2 + i * step * sin + j * p * cos
        const inside = x > -p && y > -p && x < w + p && y < h + p, v = inside ? at(x, y) : 0
        if (v > 0.03) run.push([x, y, p * v * 0.51]); else close()
      }
      close()
    }
  }
  function nearest(pal, r, g, b) { let k = 0, best = 1e9; for (let i = 0; i < pal.length; i++) { const d = (pal[i][0] - r) ** 2 + (pal[i][1] - g) ** 2 + (pal[i][2] - b) ** 2; if (d < best) { best = d; k = i } } return k }
  function palette(cols, n) {
    // Start from spread-out picks, then a few rounds of k-means. No randomness, so a run repeats exactly.
    const pal = [cols[0].slice()]
    while (pal.length < n) {
      let far = null, best = 60
      for (const c of cols) { let d = 1e9; for (const p of pal) d = Math.min(d, (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2); if (d > best) { best = d; far = c } }
      if (!far) break
      pal.push(far.slice())
    }
    for (let t = 0; t < 6; t++) {
      const sum = pal.map(() => [0, 0, 0, 0])
      for (const c of cols) { const s = sum[nearest(pal, c[0], c[1], c[2])]; s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; s[3]++ }
      sum.forEach((s, i) => { if (s[3]) pal[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]] })
    }
    return pal
  }
  // px: RGBA pixels of size w x h. The result is in units of W x H (the size of the source layer).
  function make(px, w, h, W, H, o) {
    const p = Math.max(Math.max(w, h) / o.detail, Math.sqrt(w * h / MAX)), z = W / w, ch = channels(px, w, h, o).map(c => table(c, w, h)), out = []
    const P = p * z, r = p / 2, scr = (l, at, deg) => {
      if (o.shape === 'line') lines(l, W, H, P, deg, (x, y) => at(x / z, y / z))
      else grid(W, H, P, deg, (x, y, cos, sin) => { const v = at(x / z, y / z); if (v < 0.012) return; const m = mark(o.shape, x, y, v, P, cos, sin); put(l, m.d, x - m.ex, y - m.ey) })
      if (l.count) out.push(l)
    }
    if (o.mode === 'cmyk') {
      const set = [['Yellow', '#FFE600', 2, 0], ['Cyan', '#00A8E8', 0, 15], ['Magenta', '#EC008C', 1, 75], ['Black', '#1A1A1A', 3, 45]]
      for (const [name, color, i, deg] of set) scr(layer(name, color, true), (x, y) => ch[i](x, y, r), deg + o.angle - 45)
    } else if (o.mode === 'duo') {
      scr(layer('Light ink', o.ink2, true), (x, y) => Math.min(1, ch[0](x, y, r) * 1.35), o.angle + 30)
      scr(layer('Dark ink', o.ink, true), (x, y) => Math.max(0, ch[0](x, y, r) * 1.7 - 0.7), o.angle)
    } else if (o.mode === 'color') {
      const cs = [0, 1, 2].map(k => { const v = new Float32Array(w * h); for (let i = 0; i < v.length; i++) v[i] = px[i * 4 + k] * px[i * 4 + 3] / 255; return table(v, w, h) })
      const av = new Float32Array(w * h); for (let i = 0; i < av.length; i++) av[i] = px[i * 4 + 3] / 255
      const al = table(av, w, h), marks = []
      grid(W, H, P, o.angle, (x, y, cos, sin) => {
        const a = al(x / z, y / z, r); if (a < 0.05) return
        const v = Math.max(ch[0](x / z, y / z, r) * 0.75 + 0.2 * a, 0.06), m = mark(o.shape === 'line' ? 'dot' : o.shape, x, y, Math.min(v, 1), P, cos, sin)
        marks.push([m, x, y, cs.map(c => c(x / z, y / z, r) / a)])
      })
      if (marks.length) {
        const pal = palette(marks.map(m => m[3]), 14), ls = pal.map(c => layer('Color ' + hex(c), hex(c)))
        for (const [m, x, y, c] of marks) put(ls[nearest(pal, c[0], c[1], c[2])], m.d, x - m.ex, y - m.ey)
        for (const l of ls) if (l.count) out.push(l)
      }
    } else scr(layer('Ink', o.ink), (x, y) => ch[0](x, y, r), o.angle)
    return out.map(l => ({ name: l.name, color: l.color, blend: l.blend, count: l.count, x: l.x0, y: l.y0, data: l.parts.join(' ') }))
  }
  return { make, MAX, parse }
})()
