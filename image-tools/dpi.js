// Image DPI checker for shirt prints. Everything runs in the browser.
(() => {
  const $ = i => document.getElementById(i), PLACES = [['Sleeve', 3], ['Left chest', 4], ['Youth front', 8], ['Adult front', 10], ['Large front', 11], ['Full back', 12]]
  const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
  const crc = b => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0 }
  const isPng = b => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47, isJpg = b => b[0] === 0xFF && b[1] === 0xD8
  const view = b => new DataView(b.buffer, b.byteOffset, b.byteLength), tag = (b, i, n) => String.fromCharCode(...b.subarray(i, i + n))

  function* pngChunks(b) { const v = view(b); for (let i = 8; i + 12 <= b.length;) { const n = v.getUint32(i); yield { type: tag(b, i + 4, 4), at: i, data: i + 8, end: i + 12 + n }; i += 12 + n } }
  function* jpgSegments(b) { const v = view(b); for (let i = 2; i + 4 <= b.length && b[i] === 0xFF && b[i + 1] !== 0xDA;) { if (b[i + 1] === 0xFF) { i++; continue } const n = v.getUint16(i + 2); yield { id: b[i + 1], at: i, data: i + 4, end: i + 2 + n }; i += 2 + n } }
  // Resolution tags in the first EXIF directory: positions of the values, so they can be read or changed in place.
  function exif(b, s) {
    if (s.id !== 0xE1 || tag(b, s.data, 4) !== 'Exif') return null
    const v = view(b), t = s.data + 6, le = b[t] === 0x49, dir = t + v.getUint32(t + 4, le), r = { le }
    if (dir + 2 > s.end) return null
    for (let k = 0, n = v.getUint16(dir, le); k < n; k++) { const e = dir + 2 + 12 * k; if (e + 12 > s.end) break; const id = v.getUint16(e, le), p = t + v.getUint32(e + 8, le); if (id === 0x11A && p + 8 <= s.end) r.x = p; if (id === 0x11B && p + 8 <= s.end) r.y = p; if (id === 0x128) r.unit = e + 8 }
    return r.x ? r : null
  }
  function readDpi(b) {
    const v = view(b)
    if (isPng(b)) { for (const c of pngChunks(b)) if (c.type === 'pHYs') return b[c.data + 8] === 1 ? Math.round(v.getUint32(c.data) * 0.0254 * 10) / 10 : null; return null }
    if (!isJpg(b)) return null
    let jf = null, ex = null
    for (const s of jpgSegments(b)) {
      if (s.id === 0xE0 && tag(b, s.data, 4) === 'JFIF' && b[s.data + 7]) jf = v.getUint16(s.data + 8) * (b[s.data + 7] === 2 ? 2.54 : 1)
      const e = exif(b, s); if (e) { const d = v.getUint32(e.x + 4, e.le); if (d) ex = v.getUint32(e.x, e.le) / d * (e.unit && v.getUint16(e.unit, e.le) === 3 ? 2.54 : 1) }
    }
    const r = jf || ex; return r ? Math.round(r * 10) / 10 : null
  }
  const join = (...p) => { const o = new Uint8Array(p.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length } return o }
  // Writes the DPI tag only. The picture data is copied byte for byte.
  function writeDpi(src, dpi) {
    if (isPng(src)) {
      const c = new Uint8Array(21), v = view(c), ppm = Math.round(dpi / 0.0254); v.setUint32(0, 9); c.set([0x70, 0x48, 0x59, 0x73], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); c[16] = 1; v.setUint32(17, crc(c.subarray(4, 17)))
      const out = [src.subarray(0, 8)]; for (const k of pngChunks(src)) { if (k.type !== 'pHYs') out.push(src.subarray(k.at, k.end)); if (k.type === 'IHDR') out.push(c) } return join(...out)
    }
    if (!isJpg(src)) return null
    const b = src.slice(), v = view(b); let jfif = false
    for (const s of jpgSegments(b)) {
      if (s.id === 0xE0 && tag(b, s.data, 4) === 'JFIF') { jfif = true; b[s.data + 7] = 1; v.setUint16(s.data + 8, dpi); v.setUint16(s.data + 10, dpi) }
      const e = exif(b, s); if (e) { for (const p of [e.x, e.y]) if (p) { v.setUint32(p, dpi, e.le); v.setUint32(p + 4, 1, e.le) } if (e.unit) v.setUint16(e.unit, 2, e.le) }
    }
    if (jfif) return b
    const a = new Uint8Array(18); a.set([0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 1]); view(a).setUint16(12, dpi); view(a).setUint16(14, dpi); return join(b.subarray(0, 2), a, b.subarray(2))
  }
  const grade = d => d >= 300 ? ['ok', 'Sharp', 'Ready: 300 DPI or more at this size.'] : d >= 150 ? ['mid', 'Usable', 'Usable: fine at arm’s length, a little soft up close.'] : ['bad', 'Too small', 'Too small: expect visible softness at this size.']
  const atWidth = (px, inches) => Math.floor(px / inches), maxIn = (px, dpi) => Math.floor(px / dpi * 10) / 10

  // Counts clear and half-transparent pixels at full size, in tiles.
  async function alpha(img, w, h) {
    const T = 1024, c = document.createElement('canvas'), x = (c.width = c.height = T, c.getContext('2d', { willReadFrequently: true })); let clear = 0, half = 0
    for (let ty = 0; ty < h; ty += T) { for (let tx = 0; tx < w; tx += T) { const W = Math.min(T, w - tx), H = Math.min(T, h - ty); x.clearRect(0, 0, T, T); x.drawImage(img, -tx, -ty); const d = x.getImageData(0, 0, W, H).data; for (let i = 3; i < d.length; i += 4) d[i] === 0 ? clear++ : d[i] < 255 && half++ } await new Promise(r => setTimeout(r)) }
    return { clear, half, art: w * h - clear }
  }
  window.PTDPI = { readDpi, writeDpi, grade, atWidth, maxIn }
  if (!$('dpi-tool')) return

  let pic = null, turn = 0
  const say = (t, warn) => { $('msg').textContent = t; $('msg').className = warn ? 'warn' : '' }, n = x => x.toLocaleString('en-US')
  const width = () => Math.max(0.5, Math.min(60, +$('size').value || 10))
  function show() {
    if (!pic) return
    const W = width(), d = atWidth(pic.w, W), g = grade(d)
    $('eff').textContent = n(d) + ' DPI'; $('eff-at').textContent = 'at ' + W + ' × ' + (Math.round(W * pic.h / pic.w * 10) / 10) + ' in'
    $('verdict').textContent = g[2]; $('verdict').className = 'v-' + g[0]
    $('px').textContent = n(pic.w) + ' × ' + n(pic.h); $('saved').textContent = pic.dpi ? n(pic.dpi) : pic.known ? 'None' : 'Not read'
    $('m300').textContent = maxIn(pic.w, 300) + ' × ' + maxIn(pic.h, 300) + ' in'; $('m150').textContent = maxIn(pic.w, 150) + ' × ' + maxIn(pic.h, 150) + ' in'
    $('places').replaceChildren(...PLACES.map(([name, inch]) => { const q = atWidth(pic.w, inch), k = grade(q), r = document.createElement('tr'); r.innerHTML = `<th scope="row">${name}</th><td>${inch} in</td><td>${n(q)}</td><td class="v-${k[0]}">${k[1]}</td>`; return r }))
  }
  function edges(a) {
    const p = a.art ? Math.round(a.half / a.art * 1000) / 10 : 0
    $('bg').textContent = !a.art ? 'The picture is empty: every pixel is transparent.' : !a.clear && !a.half ? 'No transparency. The whole rectangle, background included, would print as a block. Remove the background first.' : 'Transparent background found.'
    $('soft').textContent = !a.half ? 'No half-transparent pixels.' : p + '% of the art is half-transparent. ' + (p > 5 ? 'That is more than smooth edges usually need, so look for glows, shadows or fades. In DTF they can print with a pale haze.' : 'That is about what smooth edges need.')
    $('fix').hidden = !(p > 5)
  }
  async function open(file, name) {
    const me = ++turn; say('Reading…')
    try {
      const b = new Uint8Array(await file.arrayBuffer()), url = URL.createObjectURL(file), img = new Image(); img.src = url; await img.decode(); if (me !== turn) return
      const w = img.naturalWidth, h = img.naturalHeight; pic = { b, img, w, h, dpi: readDpi(b), known: isPng(b) || isJpg(b), name: name.replace(/\.[^.]+$/, '') || 'picture' }
      const c = $('cv'), k = Math.min(1, 1000 / Math.max(w, h)); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      show(); $('bg').textContent = 'Checking transparency…'; $('soft').textContent = ''; const a = await alpha(img, w, h); if (me === turn) { edges(a); say('') }
    } catch { if (me === turn) say('That file did not open as a picture. Try a PNG or JPG.', true) }
  }
  async function save() {
    if (!pic) return
    let out = writeDpi(pic.b, 300), ext = isPng(pic.b) ? 'png' : 'jpg'
    if (!out) { const c = document.createElement('canvas'); c.width = pic.w; c.height = pic.h; c.getContext('2d').drawImage(pic.img, 0, 0); const f = await new Promise(r => c.toBlob(r, 'image/png')); if (!f) return say('This picture is too large to convert here.', true); out = writeDpi(new Uint8Array(await f.arrayBuffer()), 300); ext = 'png' }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([out], { type: ext === 'png' ? 'image/png' : 'image/jpeg' })); a.download = pic.name + '-300dpi.' + ext; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000)
    say('Saved. It now opens at ' + maxIn(pic.w, 300) + ' × ' + maxIn(pic.h, 300) + ' in. The pixels are the same.'); $('more').hidden = false
  }
  $('file').onchange = e => { const f = e.target.files[0]; if (f) open(f, f.name) }; $('size').oninput = show; $('save').onclick = save
  const drop = $('drop'); for (const t of ['dragover', 'dragleave', 'drop']) drop.addEventListener(t, e => { e.preventDefault(); drop.classList.toggle('over', t === 'dragover'); if (t === 'drop' && e.dataTransfer.files[0]) open(e.dataTransfer.files[0], e.dataTransfer.files[0].name) })
  addEventListener('paste', e => { const f = [...e.clipboardData.files][0]; if (f) open(f, 'pasted.png') })
  fetch('../img/' + document.body.dataset.sample).then(r => r.blob()).then(f => { if (!turn) open(f, 'sample.jpg') }).catch(() => {})
})()
