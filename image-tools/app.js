// Shared page code for the posterize, stencil and Ben-Day tools. Everything runs in the browser.
(() => {
  const $ = i => document.getElementById(i), kind = document.body.dataset.tool, KEY = 'halftone_pro', HASH = '380fa997d395ebda9c1a17eae6bf51c0f16da7c039d78a61421d5027e2742083'
  const adjust = [['contrast', 'Contrast', -50, 100, 5, ''], ['brightness', 'Brightness', -100, 100, 5, ''], ['smooth', 'Smooth', 0, 8, 1, ''], ['speck', 'Min. area', 0, 300, 10, '']]
  const TOOLS = {
    posterize: {
      base: { colors: 4, contrast: 10, brightness: 0, smooth: 2, speck: 60, invert: false, tint: false, light: '#FFF3D6', dark: '#2B2BD9' },
      looks: [['Poster', {}], ['Bold', { colors: 3, contrast: 25, smooth: 3, speck: 120 }], ['Two-tone', { colors: 2, tint: true, light: '#FFF6E9', dark: '#1D2A6D', contrast: 20 }], ['Blueprint', { colors: 4, tint: true, light: '#EAF3FF', dark: '#0B3C8C' }], ['Warm', { colors: 4, tint: true, light: '#FFE9C7', dark: '#7A1F2B' }], ['Detailed', { colors: 9, smooth: 1, speck: 20 }]],
      sliders: [['colors', 'Colors', 2, 12, 1, ''], ...adjust], checks: [['tint', 'My own colors'], ['invert', 'Invert']], inks: [['light', 'Lightest', o => o.tint], ['dark', 'Darkest', o => o.tint]],
      make: (p, o) => Trace.posterize(p.px, p.w, p.h, p.W, { ...o, palette: o.tint ? [o.light, o.dark] : null }),
      paidSvg: o => o.colors > 4, why: 'SVG files with 5 or more colors are Pro. The PNG is free with any number, and so is the SVG with up to 4 colors.',
      note: l => l.length + ' flat colors, ' + l.reduce((s, x) => s + x.shapes, 0).toLocaleString('en-US') + ' shapes', split: 'One file per color (Pro)'
    },
    stencil: {
      base: { layers: 1, threshold: 45, bridge: 0.15, contrast: 20, brightness: 0, smooth: 2, speck: 80, invert: false, result: false, ink: '#1A1A1A', sheet: '#E3C795' },
      looks: [['One layer', {}], ['Bolder', { threshold: 58, smooth: 4, speck: 200, bridge: 0.25 }], ['Finer', { threshold: 42, smooth: 1, speck: 30, bridge: 0.1 }], ['Two layers', { layers: 2 }], ['Three layers', { layers: 3 }], ['Four layers', { layers: 4, speck: 60 }]],
      sliders: [['threshold', 'Cut level', 10, 90, 1, ''], ['layers', 'Layers', 1, 4, 1, ''], ['bridge', 'Bridges', 0, 0.5, 0.05, '″'], ...adjust], checks: [['result', 'Show painted result'], ['invert', 'Invert']], inks: [['ink', 'Paint', () => true]],
      make: (p, o) => { const l = Trace.stencil(p.px, p.w, p.h, p.W, { ...o, bridge: o.bridge * Math.max(p.W, p.H) / size() }), c = v => [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)), a = c(o.ink); return l.map((x, i) => ({ ...x, color: '#' + a.map(v => Math.round(v + (255 - v) * 0.72 * (l.length - 1 - i) / Math.max(1, l.length - 1)).toString(16).padStart(2, '0')).join('') })) },
      paidSvg: o => o.layers > 1, paidPng: o => o.layers > 1, why: 'Stencils with 2 to 4 layers are Pro. One-layer stencils with bridges are free as SVG and PNG.',
      note: l => { const b = l.reduce((s, x) => s + x.bridges, 0), i = l.reduce((s, x) => s + x.islands, 0); return l.reduce((s, x) => s + x.shapes, 0).toLocaleString('en-US') + ' cut-outs' + (b ? ', ' + b + (b === 1 ? ' bridge' : ' bridges') + ' added so no piece falls out' : i ? ', but ' + i + (i === 1 ? ' loose piece' : ' loose pieces') + ' would fall out: turn Bridges up' : '') }, split: 'One file per layer (Pro)'
    },
    benday: {
      base: { detail: 70, angle: 45, dot: 68, shadow: 33, light: 70, contrast: 15, brightness: 0, smooth: 2, speck: 60, two: false, invert: false, ink: '#141414', color: '#E5352B', color2: '#FFD23F', paper: '#FFF8EA' },
      looks: [['Comic red', {}], ['Big dots', { detail: 40, dot: 74, color: '#1F6FD6', paper: '#FFFFFF' }], ['Pop yellow', { color: '#141414', paper: '#FFD23F', dot: 45 }], ['Red + yellow', { two: true }], ['Blue + pink', { two: true, color: '#1F4FD6', color2: '#FF9EC4', paper: '#FFFFFF' }], ['Fine tint', { detail: 130, dot: 60 }]],
      sliders: [['detail', 'Dots across', 20, 180, 2, ''], ['dot', 'Dot size', 20, 95, 1, '%'], ['angle', 'Angle', 0, 90, 1, '°'], ['light', 'Dot area', 30, 100, 1, ''], ['shadow', 'Solid ink', 0, 70, 1, ''], ...adjust], checks: [['two', 'Second color (Pro)'], ['invert', 'Invert']], inks: [['ink', 'Ink', () => true], ['color', 'Dots', () => true], ['color2', 'Second', o => o.two], ['paper', 'Paper', () => true]],
      make: (p, o) => Trace.benday(p.px, p.w, p.h, p.W, o),
      paidSvg: o => o.two || o.detail > 100, paidPng: o => o.two || o.detail > 100, why: 'A second color and more than 100 dots across are Pro. One dot color plus ink is free as SVG and PNG.',
      note: l => l.find(x => x.dots).shapes.toLocaleString('en-US') + ' dots, all the same size', split: 'One file per color (Pro)'
    }
  }
  const T = TOOLS[kind]; let o = { ...T.base }, look = 0, pic = null, layers = [], pro = false, name = kind, turn = 0, timer = 0
  const size = () => Math.max(1, Math.min(200, +$('size').value || 10))
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
  const say = (t, warn) => { $('msg').textContent = t; $('msg').className = warn ? 'warn' : '' }
  const norm = s => String(s || '').trim().toUpperCase()
  const matches = async c => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(norm(c))))].map(b => b.toString(16).padStart(2, '0')).join('') === HASH
  const paidLook = v => T.paidSvg(v) && (kind !== 'posterize')

  T.looks.forEach(([n, v], i) => { const b = el('button', { type: 'button', textContent: n, className: paidLook({ ...T.base, ...v }) ? 'pro' : '' }); b.onclick = () => { o = { ...T.base, ...v }; look = i; sync() }; $('looks').append(b) })
  T.sliders.forEach(([k, label, min, max, step]) => { const r = el('input', { type: 'range', id: k, min, max, step }); r.oninput = () => { o[k] = +r.value; look = -1; sync() }; $('sliders').append(el('div', { className: 'ctl' }, el('label', { htmlFor: k, textContent: label }), r, el('output', { id: 'o-' + k }))) })
  T.inks.forEach(([k, label]) => { const c = el('input', { type: 'color', id: k }); c.oninput = () => { o[k] = c.value; sync() }; $('inks').append(el('label', { id: 'w-' + k }, c, ' ' + label)) })
  T.checks.forEach(([k, label]) => { const c = el('input', { type: 'checkbox', id: k }); c.onchange = () => { o[k] = c.checked; sync() }; $('inks').append(el('label', {}, c, ' ' + label)) })
  $('split').textContent = T.split; $('why').textContent = T.why

  function sync() {
    for (const [k, , , , , unit] of T.sliders) { $(k).value = o[k]; $('o-' + k).textContent = (k === 'bridge' ? (o[k] ? o[k].toFixed(2) : 'off') : o[k]) + (k === 'bridge' && !o[k] ? '' : unit) }
    for (const [k, , show] of T.inks) { $(k).value = o[k]; $('w-' + k).hidden = !show(o) }
    for (const [k] of T.checks) $(k).checked = o[k]
    ;[...$('looks').children].forEach((b, i) => { b.classList.toggle('on', i === look); b.setAttribute('aria-pressed', i === look) })
    $('tool').classList.toggle('unlocked', pro); $('pay').hidden = pro || !T.paidSvg(o); if (pro) $('more').hidden = true
    clearTimeout(timer); timer = setTimeout(preview, 60)
  }
  function paint(cv, long) {
    const k = long / Math.max(pic.W, pic.H), x = cv.getContext('2d'); cv.width = Math.round(pic.W * k); cv.height = Math.round(pic.H * k)
    x.fillStyle = kind === 'benday' ? o.paper : '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.scale(cv.width / pic.W, cv.height / pic.H)
    if (kind === 'stencil' && !o.result && layers.length === 1 && long < 2000) { x.fillStyle = o.sheet; x.fillRect(0, 0, pic.W, pic.H) }
    for (const l of layers) { x.fillStyle = l.color; x.fill(new Path2D(l.d), 'evenodd') }
  }
  function preview() { if (!pic) return; layers = T.make(pic, o); paint($('cv'), 1400); $('count').textContent = T.note(layers) }
  async function open(src, title) {
    const mine = ++turn; let b
    try { b = src instanceof Blob ? await createImageBitmap(src) : src } catch (e) { return say('This file could not be read as a picture. Try a JPG or PNG.', true) }
    if (mine !== turn) return
    const k = Math.min(1, 700 / Math.max(b.width, b.height)), c = el('canvas', { width: Math.max(8, Math.round(b.width * k)), height: Math.max(8, Math.round(b.height * k)) }), x = c.getContext('2d', { willReadFrequently: true })
    x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); const s = 1200 / Math.max(c.width, c.height)
    pic = { w: c.width, h: c.height, W: c.width * s, H: c.height * s, px: x.getImageData(0, 0, c.width, c.height).data }
    name = (title || kind).replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-').slice(0, 60) || kind; say(''); preview()
  }
  // Real size in inches, so cutters and layout programs open the file at the size typed on the page.
  function svg(list, marks) {
    const m = marks ? 60 : 0, W = pic.W + 2 * m, H = pic.H + 2 * m, u = size() / Math.max(pic.W, pic.H), n = v => +v.toFixed(3)
    const cross = [[m / 2, m / 2], [W - m / 2, m / 2], [m / 2, H - m / 2], [W - m / 2, H - m / 2]].map(([x, y]) => `M${n(x - 18)} ${n(y - 1.5)}h16.5v-16.5h3v16.5h16.5v3h-16.5v16.5h-3v-16.5h-16.5z`).join('')
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(W * u)}in" height="${n(H * u)}in" viewBox="0 0 ${n(W)} ${n(H)}">` + list.map(l => `<path id="${l.name.replace(/ /g, '-')}" fill="${l.color}" fill-rule="evenodd"${m ? ` transform="translate(${m} ${m})"` : ''} d="${l.d}"/>`).join('') + (marks ? `<path id="Registration-marks" fill="#000" d="${cross}"/>` : '') + '</svg>'
  }
  const paper = () => ({ name: 'Paper', color: o.paper, d: `M0 0H${pic.W}V${pic.H}H0Z` })
  function zip(files) {
    const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0 }), enc = new TextEncoder(), parts = [], dir = []; let at = 0
    const bytes = (...v) => { const b = []; for (const [n, x] of v) for (let i = 0; i < n; i++) b.push((x >>> (8 * i)) & 255); return new Uint8Array(b) }
    for (const [fn, text] of files) {
      const d = enc.encode(text), f = enc.encode(fn); let c = 0xFFFFFFFF; for (const b of d) c = table[(c ^ b) & 255] ^ (c >>> 8); c = (c ^ 0xFFFFFFFF) >>> 0
      const head = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 33], [4, c], [4, d.length], [4, d.length], [2, f.length], [2, 0]]
      parts.push(bytes([4, 0x04034b50], ...head), f, d); dir.push(bytes([4, 0x02014b50], [2, 20], ...head, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]), f); at += 30 + f.length + d.length
    }
    const len = dir.reduce((s, b) => s + b.length, 0)
    return new Blob([...parts, ...dir, bytes([4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, len], [4, at], [2, 0])], { type: 'application/zip' })
  }
  function ready(paid) {
    clearTimeout(timer); preview(); if (!pic || !layers.some(l => l.d)) { say('There is nothing to download yet.', true); return false }
    if (paid && !pro) { say(T.why, true); $('pay').hidden = false; return false }
    return true
  }
  function save(blob, end) { const a = el('a', { href: URL.createObjectURL(blob), download: name + '-' + end }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); say('Saved ' + a.download + '.'); $('more').hidden = pro }
  $('svg').onclick = () => { if (ready(T.paidSvg(o))) save(new Blob([svg(kind === 'benday' ? [paper(), ...layers] : layers)], { type: 'image/svg+xml' }), kind + '.svg') }
  $('png').onclick = () => { if (!ready(T.paidPng && T.paidPng(o))) return; const c = el('canvas'); paint(c, 3000); c.toBlob(b => b ? save(b, kind + '.png') : say('The PNG could not be made on this device. Try the SVG.', true), 'image/png') }
  $('split').onclick = () => { if (!ready(true)) return; save(zip(layers.map((l, i) => [`${name}-${i + 1}-${l.name.replace(/ /g, '-').toLowerCase()}.svg`, svg([kind === 'stencil' ? { ...l, color: '#000000' } : l], true)])), kind + '-files.zip') }
  $('size').oninput = () => { if (kind === 'stencil') sync() }
  $('file').onchange = e => { const f = e.target.files[0]; if (f) open(f, f.name); e.target.value = '' }
  const d = $('drop'); d.ondragover = e => { e.preventDefault(); d.classList.add('over') }; d.ondragleave = () => d.classList.remove('over'); d.ondrop = e => { e.preventDefault(); d.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) open(f, f.name) }
  addEventListener('paste', e => { const f = [...e.clipboardData.files].find(f => f.type.startsWith('image/')); if (f) open(f, 'pasted') })
  $('codeform').onsubmit = async e => { e.preventDefault(); if (await matches($('code').value)) { pro = true; try { localStorage.setItem(KEY, norm($('code').value)) } catch (x) {} sync(); say('Pro unlocked on every image tool here. Thank you!') } else say('That code did not match. Copy it exactly from your purchase.', true) }
  ;(async () => { try { const c = localStorage.getItem(KEY); pro = !!c && await matches(c) } catch (e) {} sync(); const i = new Image(); i.src = '../img/' + document.body.dataset.sample; try { await i.decode(); if (!turn) open(i, 'sample') } catch (e) {} })()
})()
