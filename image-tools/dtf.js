// Print-size halftone for shirt transfers: real colors, shirt color removed, every pixel fully on or fully off.
const Dtf = (() => {
  // Share of a dot cell that is darker than each value of the spot function, so 30% opacity covers 30% of the film.
  const CDF = (() => { const N = 256, a = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) a.push((Math.cos(2 * Math.PI * x / N) + Math.cos(2 * Math.PI * y / N)) / 4 + 0.5); a.sort((p, q) => p - q); const t = new Float32Array(1025); let j = 0; for (let i = 0; i <= 1024; i++) { while (j < a.length && a[j] <= i / 1024) j++; t[i] = j / a.length } return t })()
  const COS = Float32Array.from({ length: 4097 }, (_, i) => Math.cos(2 * Math.PI * i / 4096))
  // Order in which screen cells get a dot when a tone is too light for one in every cell: even spacing, no visible pattern.
  const M = 64, RANK = (() => { const e = new Float32Array(M * M), r = new Float32Array(M * M).fill(-1), R = 6, g = []; let s = 7; for (let i = 0; i < e.length; i++) { s = s * 16807 % 2147483647; e[i] = s / 2147483647 * 0.2 }
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) g.push([x, y, Math.exp(-(x * x + y * y) / 4.5)])
    for (let n = 0; n < e.length; n++) { let b = -1; for (let i = 0; i < e.length; i++) if (r[i] < 0 && (b < 0 || e[i] < e[b])) b = i; r[b] = (n + 0.5) / e.length; for (const [x, y, v] of g) e[((b / M | 0) + y + M) % M * M + (b + x % M + M) % M % M] += v }
    return r })()
  const rank = (u, v) => RANK[((v % M) + M) % M * M + ((u % M) + M) % M]
  const setup = o => ({ S: [1, 3, 5].map(i => parseInt(o.shirt.slice(i, i + 2), 16)), k: Math.pow(4, o.contrast / 100), lo: o.dust / 100, hi: 1 - o.solid / 100, cos: Math.cos(o.angle * Math.PI / 180) * o.lpi / o.dpi, sin: Math.sin(o.angle * Math.PI / 180) * o.lpi / o.dpi })
  // Share of a cell that the smallest printable dot covers. Above half, neighbouring dots would touch, so it stops there.
  const least = o => Math.min(0.5, Math.PI / 4 * Math.pow((o.dot || 0) / 25.4 * o.lpi, 2))
  const C3 = new Float64Array(3)
  // How much ink one pixel needs, 0 to 1. Leaves the pixel with contrast applied in C3.
  function ink(px, i, o, q) {
    let m = 0; if (!px[i + 3]) return 0
    for (let c = 0; c < 3; c++) { let v = (px[i + c] - 127.5) * q.k + 127.5; C3[c] = v = v < 0 ? 0 : v > 255 ? 255 : v; if (o.knock) { const S = q.S[c], d = v - S, e = d > 0 ? d / (255 - S) : d < 0 ? -d / S : 0; if (e > m) m = e } }
    return o.knock ? m : 1
  }
  // Average tone and ink color of every screen cell. Feed it the whole picture before run().
  function cells(W, H, o) {
    const q = setup(o), us = [0, W * q.cos, H * q.sin, W * q.cos + H * q.sin], vs = [0, H * q.cos, -W * q.sin, H * q.cos - W * q.sin], u0 = Math.floor(Math.min(...us)) - 1, v0 = Math.floor(Math.min(...vs)) - 1, w = Math.ceil(Math.max(...us)) + 2 - u0, h = Math.ceil(Math.max(...vs)) + 2 - v0
    return { u0, v0, w, n: new Uint32Array(w * h), t: new Float32Array(w * h), full: new Uint32Array(w * h), rgb: new Float32Array(w * h * 3) }
  }
  function scan(px, w, h, o, top, g) {
    const q = setup(o)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, a = px[i + 3] / 255, m = ink(px, i, o, q), t = m * a, Y = y + top, j = (Math.round(Y * q.cos - x * q.sin) - g.v0) * g.w + Math.round(x * q.cos + Y * q.sin) - g.u0
      g.n[j]++; if (t <= q.lo) continue; if (t >= q.hi) g.full[j]++; g.t[j] += t
      for (let c = 0; c < 3; c++) g.rgb[j * 3 + c] += a * (o.knock ? m * q.S[c] + C3[c] - q.S[c] : C3[c])
    }
  }
  // px: RGBA, changed in place. top: first row of this block in the whole print. g: cells() after scan(). Returns [pixels with ink, pixels a solid print would ink].
  function run(px, w, h, o, top, g) {
    const q = setup(o), S = q.S, min = g ? least(o) : 0; let on = 0, all = 0
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, m = ink(px, i, o, q), Y = y + top, u = x * q.cos + Y * q.sin, v = Y * q.cos - x * q.sin
      let t = m * px[i + 3] / 255, keep = t >= q.hi
      if (t <= q.lo) t = 0; else all++
      if (!keep) {
        const spot = 1 - CDF[Math.round(((COS[Math.floor((u - Math.floor(u)) * 4096)] + COS[Math.floor((v - Math.floor(v)) * 4096)]) / 4 + 0.5) * 1024)]
        if (min) {
          const cu = Math.round(u), cv = Math.round(v), j = (cv - g.v0) * g.w + cu - g.u0, mean = g.t[j] / g.n[j]
          // Too light for a printable dot in every cell: keep whole dots of the smallest size, but fewer of them.
          if (mean < min && !g.full[j]) {
            if (spot < min && rank(cu, cv) < mean / min) { for (let c = 0; c < 3; c++) px[i + c] = Math.round(g.rgb[j * 3 + c] / g.t[j]); px[i + 3] = 255; on++ } else px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0
            continue
          }
        }
        keep = spot < t
      }
      if (!keep) { px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0; continue }
      // Take the shirt color out of the ink, because the shirt itself shows between the dots.
      for (let c = 0; c < 3; c++) px[i + c] = Math.round(o.knock ? S[c] + (C3[c] - S[c]) / m : C3[c])
      px[i + 3] = 255; on++
    }
    return [on, all]
  }
  // A card to print once: which dots, gaps and tones does this printer, film and powder hold?
  const CARD = { w: 2400, h: 2700, lpi: [20, 25, 28, 32, 38, 45], tones: [5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 90], dots: [0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.7, 0.8] }
  function card(x, color, shirt) {
    const { w, h, lpi, tones, dots } = CARD, mm = 300 / 25.4, X = i => 330 + i * 185
    x.fillStyle = color; x.textBaseline = 'middle'; x.textAlign = 'left'; const text = (s, a, b, z, al) => { x.font = `bold ${z}px Arial, Helvetica, sans-serif`; x.textAlign = al || 'left'; x.fillText(s, a, b) }
    text('DTF HALFTONE TEST CARD', 60, 80, 76); text('Print at 8 x 9 in, 300 DPI. Do not resize. Press, peel, wash, then read it.', 60, 160, 44)
    text('1  SMALLEST DOT THAT HOLDS (mm)', 60, 260, 48)
    dots.forEach((d, i) => { text(d.toFixed(2), X(i), 330, 44, 'center'); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { x.beginPath(); x.arc(X(i) + (c - 1) * 46, 400 + r * 46, d * mm / 2, 0, 7); x.fill() } })
    text('2  SMALLEST GAP THAT STAYS OPEN (mm)', 60, 600, 48)
    dots.forEach((d, i) => { text(d.toFixed(2), X(i), 670, 44, 'center'); x.fillRect(X(i) - 75, 710, 150, 120); x.globalCompositeOperation = 'destination-out'; for (const k of [-40, 0, 40]) x.fillRect(X(i) + k - d * mm / 2, 725, d * mm, 90); x.globalCompositeOperation = 'source-over' })
    text('3  TONES AT EACH LPI (% ink)', 60, 940, 48); tones.forEach((t, i) => text(t + '%', X(i), 1010, 44, 'center'))
    const rows = lpi.map((l, r) => { const y = 1060 + r * 215; text(l + ' LPI', 60, y + 90, 52); return y })
    text('Use the highest LPI whose lightest and darkest patches you still accept.', 60, 2400, 44); text('Enter the smallest dot from row 1 at plotandtally.github.io/dtf-halftone', 60, 2470, 44); x.strokeStyle = color; x.lineWidth = 8; x.strokeRect(14, 14, w - 28, h - 28); x.fillRect(60, 2560, 1181.1, 24); text('This bar is 100 mm long', 1290, 2572, 44)
    const d = x.getImageData(0, 0, w, h), p = d.data, rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)); for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 127) { p[i] = rgb[0]; p[i + 1] = rgb[1]; p[i + 2] = rgb[2]; p[i + 3] = 255 } else p[i] = p[i + 1] = p[i + 2] = p[i + 3] = 0
    lpi.forEach((l, r) => tones.forEach((t, i) => { const a = new Uint8ClampedArray(170 * 180 * 4); for (let j = 0; j < a.length; j += 4) { a.set(rgb, j); a[j + 3] = Math.round(t * 2.55) } run(a, 170, 180, { shirt, knock: false, contrast: 0, dust: 0, solid: 0, dot: 0, lpi: l, angle: 22.5, dpi: 300 }, 0); for (let y = 0; y < 180; y++) p.set(a.subarray(y * 680, y * 680 + 680), ((rows[r] + y) * w + X(i) - 85) * 4) }))
    x.putImageData(d, 0, 0)
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
  // Write the print resolution into the PNG, so it opens at the right size in inches.
  function withDpi(png, dpi) {
    const b = new Uint8Array(21), v = new DataView(b.buffer), ppm = Math.round(dpi / 0.0254); v.setUint32(0, 9); b.set([112, 72, 89, 115], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); b[16] = 1
    let c = 0xFFFFFFFF; for (let i = 4; i < 17; i++) c = crcTable[(c ^ b[i]) & 255] ^ (c >>> 8); v.setUint32(17, (c ^ 0xFFFFFFFF) >>> 0)
    const out = new Uint8Array(png.length + 21); out.set(png.subarray(0, 33)); out.set(b, 33); out.set(png.subarray(33), 54); return out
  }
  return { run, cells, scan, least, card, CARD, withDpi }
})()
if (typeof module !== 'undefined') module.exports = Dtf

if (typeof document !== 'undefined') (() => {
  const $ = i => document.getElementById(i), KEY = 'halftone_pro', HASH = '380fa997d395ebda9c1a17eae6bf51c0f16da7c039d78a61421d5027e2742083', FREE = 8, DPI = 300
  const nums = ['lpi', 'dot', 'angle', 'contrast', 'dust', 'solid'], base = { lpi: 28, dot: 0.45, angle: 22.5, contrast: 0, dust: 4, solid: 8, knock: true, shirt: '#000000' }
  let o = { ...base }, src = null, name = 'design', queue = [], pro = false, turn = 0, timer = 0, busy = false
  const say = (t, warn) => { $('msg').textContent = t; $('msg').className = warn ? 'warn' : '' }
  const norm = s => String(s || '').trim().toUpperCase()
  const matches = async c => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(norm(c))))].map(b => b.toString(16).padStart(2, '0')).join('') === HASH
  const width = () => Math.max(1, Math.min(16, +$('size').value || 0)), full = (s = src) => { const W = Math.round(width() * DPI); return [W, Math.max(1, Math.round(W * s.height / s.width))] }
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
  function sync() {
    for (const k of nums) { $(k).value = o[k]; $('o-' + k).textContent = (k === 'solid' ? 100 - o[k] : o[k]) + (k === 'dot' ? ' mm' : k === 'angle' ? '°' : k === 'dust' || k === 'solid' ? '%' : '') }
    $('knock').checked = o.knock; $('shirt').value = o.shirt; document.querySelectorAll('#shirts button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === o.shirt))
    $('drop').style.background = $('zoom').style.background = o.shirt; $('pay').hidden = pro || width() <= FREE; $('tool').classList.toggle('unlocked', pro); if (pro) $('more').hidden = true
    clearTimeout(timer); timer = setTimeout(preview, 80)
  }
  // The whole print on the shirt color, plus a piece of it at real print pixels.
  function preview() {
    if (!src) return
    const [W, H] = full(), k = Math.min(1, 1500 / Math.max(W, H)), w = Math.round(W * k), h = Math.max(1, Math.round(H * k)), cv = $('cv'); cv.width = w; cv.height = h
    const x = cv.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); let d = x.getImageData(0, 0, w, h); const set = { ...o, dpi: DPI * k }; let g = Dtf.cells(w, h, set); Dtf.scan(d.data, w, h, set, 0, g); const [on, all] = Dtf.run(d.data, w, h, set, 0, g); x.putImageData(d, 0, 0)
    const z = $('zoom'), n = 300, sx = Math.max(0, Math.round((W - n) * 0.42)), sy = Math.max(0, Math.round((H - n) * 0.4)), y = z.getContext('2d', { willReadFrequently: true }); z.width = z.height = n
    y.imageSmoothingQuality = 'high'; y.drawImage(src, -sx, -sy, W, H); d = y.getImageData(0, 0, n, n); const real = { ...o, dpi: DPI }; g = Dtf.cells(n, n, real); Dtf.scan(d.data, n, n, real, 0, g); Dtf.run(d.data, n, n, real, 0, g); y.putImageData(d, 0, 0)
    const less = all ? Math.round(100 - 100 * on / all) : 0, fit = Math.floor(25.4 / o.dot * Math.sqrt(2 / Math.PI)); $('ink').textContent = (less > 0 ? `About ${less}% less ink area than the same art printed solid.` : 'This art prints almost solid.') + (o.dot && o.lpi > fit ? ` ${o.lpi} LPI is too fine for a ${o.dot} mm dot. Use ${fit} LPI or lower.` : '')
    const own = Math.round(src.width / width())
    $('count').textContent = `${W.toLocaleString('en-US')} × ${H.toLocaleString('en-US')} pixels, ${width()} × ${(H / DPI).toFixed(1)} in at 300 DPI.` + (own < 150 && name !== 'sample' ? ` Your picture only has ${own} pixels per inch at this size, so it will look soft.` : '')
  }
  const clean = t => (t || 'design').replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-').slice(0, 60) || 'design'
  // Several files: free shows the first one, Pro prints them all with the same settings.
  function take(list) { const f = [...list]; if (!f.length) return; queue = f; open(f[0], f[0].name).then(() => { $('png').textContent = f.length > 1 && pro ? `Download ${f.length} print files` : 'Download 300 DPI PNG'; if (f.length > 1) { say(pro ? `${f.length} files, all with the settings and width you see here.` : `Showing the first of ${f.length} files. Printing them all at once needs Pro.`, !pro); if (!pro) $('pay').hidden = false } }) }
  async function open(file, title) {
    const mine = ++turn; let b; try { b = file instanceof Blob ? await createImageBitmap(file) : await createImageBitmap(file) } catch (e) { return say('This file could not be read as a picture. Try a PNG or JPG.', true) }
    if (mine !== turn) return; src = b; name = clean(title); say(''); sync()
  }
  const tick = () => new Promise(r => setTimeout(r))
  const store = (blob, file) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) }
  async function png(c) { const blob = await new Promise(r => c.toBlob(r, 'image/png')); if (!blob) throw 0; return new Blob([Dtf.withDpi(new Uint8Array(await blob.arrayBuffer()), DPI)], { type: 'image/png' }) }
  async function print(pic, title, note) {
    const [W, H] = full(pic), c = canvas(W, H), x = c.getContext('2d', { willReadFrequently: true }), set = { ...o, dpi: DPI }, g = Dtf.cells(W, H, set); x.imageSmoothingQuality = 'high'; x.drawImage(pic, 0, 0, W, H); let on = 0, all = 0
    for (const step of [0, 1]) for (let y = 0; y < H; y += 400) {
      const h = Math.min(400, H - y), d = x.getImageData(0, y, W, h); if (step) { const r = Dtf.run(d.data, W, h, set, y, g); on += r[0]; all += r[1]; x.putImageData(d, 0, y) } else Dtf.scan(d.data, W, h, set, y, g)
      say(`${note}${Math.round(50 * step + 50 * (y + h) / H)}%`); await tick()
    }
    const file = `${title}-dtf-${o.lpi}lpi-${width()}in.png`; store(await png(c), file); c.width = c.height = 1; return [file, all ? Math.max(0, Math.round(100 - 100 * on / all)) : 0]
  }
  async function make() {
    if (!src || busy) return
    if (width() > FREE && !pro) { say(`Prints wider than ${FREE} inches need a Pro code. Up to ${FREE} inches is free.`, true); $('pay').hidden = false; return }
    busy = true; $('png').disabled = true; let done = 0, last
    try {
      const jobs = queue.length > 1 && pro ? queue : [null], bad = []
      for (const f of jobs) { let pic = src, title = name; if (f) { try { pic = await createImageBitmap(f) } catch (e) { bad.push(f.name); continue } title = clean(f.name) } last = await print(pic, title, jobs.length > 1 ? `File ${jobs.indexOf(f) + 1} of ${jobs.length}: ` : 'Making the print file… '); done++; if (f) await new Promise(r => setTimeout(r, 400)) }
      say((done > 1 ? `Saved ${done} print files.` : last ? `Saved ${last[0]}. About ${last[1]}% less ink area than a solid print.` : 'Nothing was saved.') + (bad.length ? ` Could not read ${bad.join(', ')}.` : ''), !!bad.length); $('more').hidden = pro
    } catch (e) { say('This device ran out of memory for that size. Try a smaller print or a computer.', true) }
    busy = false; $('png').disabled = false
  }
  async function card() {
    const c = canvas(Dtf.CARD.w, Dtf.CARD.h), light = [1, 3, 5].reduce((s, i, j) => s + parseInt(o.shirt.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][j], 0) > 140
    say('Drawing the test card…'); await tick(); Dtf.card(c.getContext('2d', { willReadFrequently: true }), light ? '#000000' : '#FFFFFF', o.shirt); store(await png(c), `dtf-test-card-${light ? 'black' : 'white'}-ink.png`); say(`Saved the test card in ${light ? 'black' : 'white'} ink, for the shirt color you picked. Print it at 8 × 9 inches.`)
  }
  for (const k of nums) $(k).oninput = () => { o[k] = +$(k).value; sync() }
  $('knock').onchange = () => { o.knock = $('knock').checked; sync() }; $('shirt').oninput = () => { o.shirt = $('shirt').value; sync() }; $('size').oninput = sync; $('png').onclick = make; $('card').onclick = card
  document.querySelectorAll('#shirts button').forEach(b => b.onclick = () => { o.shirt = b.dataset.c; sync() })
  $('file').onchange = e => { take(e.target.files); e.target.value = '' }
  const d = $('drop'); d.ondragover = e => { e.preventDefault(); d.classList.add('over') }; d.ondragleave = () => d.classList.remove('over'); d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); take(e.dataTransfer.files) }
  addEventListener('paste', e => { const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f) take([new File([f], 'pasted.png', { type: f.type })]) })
  $('codeform').onsubmit = async e => { e.preventDefault(); if (await matches($('code').value)) { pro = true; try { localStorage.setItem(KEY, norm($('code').value)) } catch (x) {} sync(); if (queue.length > 1) take(queue); say('Pro unlocked on every image tool here. Thank you!') } else say('That code did not match. Copy it exactly from your purchase.', true) }
  ;(async () => { try { const c = localStorage.getItem(KEY); pro = !!c && await matches(c) } catch (e) {} sync(); const i = new Image(); i.src = '../img/' + document.body.dataset.sample; try { await i.decode(); if (!turn) open(i, 'sample') } catch (e) {} })()
})()
