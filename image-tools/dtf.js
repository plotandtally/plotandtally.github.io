// Print-size halftone for shirt transfers: real colors, shirt color removed, every pixel fully on or fully off.
const Dtf = (() => {
  // Share of a dot cell that is darker than each value of the spot function, so 30% opacity covers 30% of the film.
  const CDF = (() => { const N = 256, a = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) a.push((Math.cos(2 * Math.PI * x / N) + Math.cos(2 * Math.PI * y / N)) / 4 + 0.5); a.sort((p, q) => p - q); const t = new Float32Array(1025); let j = 0; for (let i = 0; i <= 1024; i++) { while (j < a.length && a[j] <= i / 1024) j++; t[i] = j / a.length } return t })()
  const COS = Float32Array.from({ length: 4097 }, (_, i) => Math.cos(2 * Math.PI * i / 4096))
  // px: RGBA, changed in place. top: first row of this block in the whole print.
  function run(px, w, h, o, top) {
    const S = [1, 3, 5].map(i => parseInt(o.shirt.slice(i, i + 2), 16)), f = o.lpi / o.dpi, a = o.angle * Math.PI / 180, cos = Math.cos(a) * f, sin = Math.sin(a) * f
    const k = Math.pow(4, o.contrast / 100), lo = o.dust / 100, hi = 1 - o.solid / 100; let on = 0
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, alpha = px[i + 3] / 255
      let m = 0
      if (alpha > 0) for (let c = 0; c < 3; c++) {
        let v = (px[i + c] - 127.5) * k + 127.5; v = v < 0 ? 0 : v > 255 ? 255 : v; px[i + c] = v
        if (o.knock) { const d = v - S[c], q = d > 0 ? d / (255 - S[c]) : d < 0 ? -d / S[c] : 0; if (q > m) m = q }
      }
      if (!o.knock) m = alpha > 0 ? 1 : 0
      let t = m * alpha
      if (t <= lo) t = 0; else if (t >= hi) t = 1
      let keep = t === 1
      if (t > 0 && t < 1) {
        const Y = y + top, u = x * cos + Y * sin, v = Y * cos - x * sin
        keep = 1 - CDF[Math.round(((COS[Math.floor((u - Math.floor(u)) * 4096)] + COS[Math.floor((v - Math.floor(v)) * 4096)]) / 4 + 0.5) * 1024)] < t
      }
      if (!keep) { px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0; continue }
      // Take the shirt color out of the ink, because the shirt itself shows between the dots.
      if (o.knock && m > 0) for (let c = 0; c < 3; c++) px[i + c] = Math.round(S[c] + (px[i + c] - S[c]) / m)
      px[i + 3] = 255; on++
    }
    return on
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 })
  // Write the print resolution into the PNG, so it opens at the right size in inches.
  function withDpi(png, dpi) {
    const b = new Uint8Array(21), v = new DataView(b.buffer), ppm = Math.round(dpi / 0.0254); v.setUint32(0, 9); b.set([112, 72, 89, 115], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); b[16] = 1
    let c = 0xFFFFFFFF; for (let i = 4; i < 17; i++) c = crcTable[(c ^ b[i]) & 255] ^ (c >>> 8); v.setUint32(17, (c ^ 0xFFFFFFFF) >>> 0)
    const out = new Uint8Array(png.length + 21); out.set(png.subarray(0, 33)); out.set(b, 33); out.set(png.subarray(33), 54); return out
  }
  return { run, withDpi }
})()
if (typeof module !== 'undefined') module.exports = Dtf

if (typeof document !== 'undefined') (() => {
  const $ = i => document.getElementById(i), KEY = 'halftone_pro', HASH = '380fa997d395ebda9c1a17eae6bf51c0f16da7c039d78a61421d5027e2742083', FREE = 8, DPI = 300
  const nums = ['lpi', 'angle', 'contrast', 'dust', 'solid'], base = { lpi: 35, angle: 22.5, contrast: 0, dust: 4, solid: 8, knock: true, shirt: '#000000' }
  let o = { ...base }, src = null, name = 'design', pro = false, turn = 0, timer = 0, busy = false
  const say = (t, warn) => { $('msg').textContent = t; $('msg').className = warn ? 'warn' : '' }
  const norm = s => String(s || '').trim().toUpperCase()
  const matches = async c => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(norm(c))))].map(b => b.toString(16).padStart(2, '0')).join('') === HASH
  const width = () => Math.max(1, Math.min(16, +$('size').value || 0)), full = () => { const W = Math.round(width() * DPI); return [W, Math.max(1, Math.round(W * src.height / src.width))] }
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })
  function sync() {
    for (const k of nums) { $(k).value = o[k]; $('o-' + k).textContent = (k === 'solid' ? 100 - o[k] : o[k]) + (k === 'angle' ? '°' : k === 'dust' || k === 'solid' ? '%' : '') }
    $('knock').checked = o.knock; $('shirt').value = o.shirt; document.querySelectorAll('#shirts button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === o.shirt))
    $('drop').style.background = $('zoom').style.background = o.shirt; $('pay').hidden = pro || width() <= FREE; $('tool').classList.toggle('unlocked', pro); if (pro) $('more').hidden = true
    clearTimeout(timer); timer = setTimeout(preview, 80)
  }
  // The whole print on the shirt color, plus a piece of it at real print pixels.
  function preview() {
    if (!src) return
    const [W, H] = full(), k = Math.min(1, 1500 / Math.max(W, H)), w = Math.round(W * k), h = Math.max(1, Math.round(H * k)), cv = $('cv'); cv.width = w; cv.height = h
    const x = cv.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); let d = x.getImageData(0, 0, w, h); Dtf.run(d.data, w, h, { ...o, dpi: DPI * k }, 0); x.putImageData(d, 0, 0)
    const z = $('zoom'), n = 300, sx = Math.max(0, Math.round((W - n) * 0.42)), sy = Math.max(0, Math.round((H - n) * 0.4)), y = z.getContext('2d', { willReadFrequently: true }); z.width = z.height = n
    y.imageSmoothingQuality = 'high'; y.drawImage(src, -sx, -sy, W, H); d = y.getImageData(0, 0, n, n); Dtf.run(d.data, n, n, { ...o, dpi: DPI }, 0); y.putImageData(d, 0, 0)
    const own = Math.round(src.width / width())
    $('count').textContent = `${W.toLocaleString('en-US')} × ${H.toLocaleString('en-US')} pixels, ${width()} × ${(H / DPI).toFixed(1)} in at 300 DPI.` + (own < 150 && name !== 'sample' ? ` Your picture only has ${own} pixels per inch at this size, so it will look soft.` : '')
  }
  async function open(file, title) {
    const mine = ++turn; let b; try { b = file instanceof Blob ? await createImageBitmap(file) : await createImageBitmap(file) } catch (e) { return say('This file could not be read as a picture. Try a PNG or JPG.', true) }
    if (mine !== turn) return; src = b; name = (title || 'design').replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-').slice(0, 60) || 'design'; say(''); sync()
  }
  async function make() {
    if (!src || busy) return
    if (width() > FREE && !pro) { say(`Prints wider than ${FREE} inches need a Pro code. Up to ${FREE} inches is free.`, true); $('pay').hidden = false; return }
    busy = true; $('png').disabled = true
    try {
      const [W, H] = full(), c = canvas(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W, H); let on = 0; const set = { ...o, dpi: DPI }
      for (let y = 0; y < H; y += 400) { const h = Math.min(400, H - y), d = x.getImageData(0, y, W, h); on += Dtf.run(d.data, W, h, set, y); x.putImageData(d, 0, y); say(`Making the print file… ${Math.round(100 * (y + h) / H)}%`); await new Promise(r => setTimeout(r)) }
      const blob = await new Promise(r => c.toBlob(r, 'image/png')); if (!blob) throw 0
      const file = new Blob([Dtf.withDpi(new Uint8Array(await blob.arrayBuffer()), DPI)], { type: 'image/png' }), a = document.createElement('a')
      a.href = URL.createObjectURL(file); a.download = `${name}-dtf-${o.lpi}lpi-${width()}in.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000)
      say(`Saved ${a.download}. Ink covers ${Math.round(100 * on / W / H)}% of the film.`); $('more').hidden = pro
    } catch (e) { say('This device ran out of memory for that size. Try a smaller print or a computer.', true) }
    busy = false; $('png').disabled = false
  }
  for (const k of nums) $(k).oninput = () => { o[k] = +$(k).value; sync() }
  $('knock').onchange = () => { o.knock = $('knock').checked; sync() }; $('shirt').oninput = () => { o.shirt = $('shirt').value; sync() }; $('size').oninput = sync; $('png').onclick = make
  document.querySelectorAll('#shirts button').forEach(b => b.onclick = () => { o.shirt = b.dataset.c; sync() })
  $('file').onchange = e => { const f = e.target.files[0]; if (f) open(f, f.name); e.target.value = '' }
  const d = $('drop'); d.ondragover = e => { e.preventDefault(); d.classList.add('over') }; d.ondragleave = () => d.classList.remove('over'); d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) open(f, f.name) }
  addEventListener('paste', e => { const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f) open(f, 'pasted') })
  $('codeform').onsubmit = async e => { e.preventDefault(); if (await matches($('code').value)) { pro = true; try { localStorage.setItem(KEY, norm($('code').value)) } catch (x) {} sync(); say('Pro unlocked on every image tool here. Thank you!') } else say('That code did not match. Copy it exactly from your purchase.', true) }
  ;(async () => { try { const c = localStorage.getItem(KEY); pro = !!c && await matches(c) } catch (e) {} sync(); const i = new Image(); i.src = '../img/' + document.body.dataset.sample; try { await i.decode(); if (!turn) open(i, 'sample') } catch (e) {} })()
})()
