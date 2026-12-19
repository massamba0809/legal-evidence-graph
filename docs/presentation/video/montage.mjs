// Montage de la vidéo de démonstration d'1 minute (60 s, 1920 × 1080, 30 i/s, H.264).
//
//   node docs/presentation/video/montage.mjs
//
// Entrées : raw/*.webm et raw/*.json produits par capture.mjs (vraies captures de l'application).
// 1. Cartons (titre, fin) et incrustations (textes, halos, crédit photo) dessinés en HTML aux couleurs de la
//    présentation (bleu nuit #0B1530, bleu #2563EB, bleu ciel #38BDF8, rouge #E11D48 ; police Calibri,
//    ou Carlito, son équivalent métrique libre), rendus image par image avec Playwright.
// 2. Chaque plan est monté par ffmpeg : extrait de la capture, halo, zoom lent (Ken Burns), texte.
// 3. Les plans sont enchaînés par des fondus de 0,4 s ; la durée finale est contrôlée (60 s ± 2 s).
// Aucun texte n'est ajouté dans les captures de l'application elle-même : les incrustations sont posées
// par-dessus au montage, comme des sous-titres.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../..')
const require = createRequire(import.meta.url)
const { chromium } = require(path.join(ROOT, 'web-ui/node_modules/playwright'))

const RAW = path.join(HERE, 'raw')
const WORK = path.join(HERE, 'work')
const OUT = path.join(HERE, 'Legal_Evidence_Graph_demo.mp4')
const POSTER = path.join(HERE, 'poster.jpg')
const FPS = 30
const XF = 0.4 // fondu enchaîné
const W = 1920
const H = 1080
const C = { nuit: '#0B1530', bleu: '#2563EB', ciel: '#38BDF8', violet: '#7C3AED', rouge: '#E11D48' }
const PHOTO = { file: path.join(ROOT, 'web-ui/public/images/atelier-1920.webp'), credit: 'Photo : Hello Massamba / Unsplash' }
const EQUIPE = ['Massamba FALL SENE', 'Adama SECK', 'Samba Moussa DIOUF', 'Harouna MBAYE']
const MENTION = 'Hackathon Meta × Deep Learning IndabaX Sénégal 2026'

const ev = (s) => JSON.parse(fs.readFileSync(path.join(RAW, `${s}.json`), 'utf8'))
const A = ev('a')
const B = ev('b')
const Cc = ev('c')
const E = ev('entree')

function run(args) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'ignore', 'pipe'] })
  if (r.status !== 0) throw new Error(`ffmpeg a échoué :\n${r.stderr}\n${args.join(' ')}`)
}
const probe = (f) =>
  parseFloat(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout)

// --------------------------------------------------------------------------- Plans (timeline 60 s)
// src : instant de départ dans la capture ; speed : vitesse (1 = temps réel) ; zoom : [z début, z fin] ;
// focus : point visé (pixels de la capture) ; halo : zone mise en valeur ; text : texte à l'écran (≤ 6 mots).
const box = (b, pad = 0) => [b[0] - pad, b[1] - pad, b[2] + 2 * pad, b[3] + 2 * pad]
const center = (b) => [b[0] + b[2] / 2, b[1] + b[3] / 2]
const union = (p, q) => {
  const x = Math.min(p[0], q[0])
  const y = Math.min(p[1], q[1])
  return [x, y, Math.max(p[0] + p[2], q[0] + q[2]) - x, Math.max(p[1] + p[3], q[1] + q[3]) - y]
}
const PDF_241 = [646, 709, 690, 86] // « Article 241.- Durée légale du travail » sur la page 66 affichée (capture a.webm)

const PLANS = [
  { key: 'titre', kind: 'card', dur: 5.4, seg: 'Titre' },
  { key: 'probleme', kind: 'photo', dur: 10.4, seg: 'Le problème',
    texts: [['Plus de 1 400 articles, parfois scannés.', 0.5, 5.0], ['Une IA peut inventer une référence.', 5.3, 10.0]] },
  { key: 'a-entree', kind: 'app', scene: 'entree', src: E.events.page + 1.9, dur: 2.2, zoom: [1.0, 1.06], focus: [960, 540],
    text: 'Démonstration réelle', seg: 'Scénario A' },
  { key: 'a-saisie', kind: 'app', scene: 'a', src: A.events.saisie + 0.1, speed: 1.6, dur: 3.6, zoom: [1.12, 1.3],
    focus: center(A.boxes.saisie), halo: union(A.boxes.micro, A.boxes.saisie), text: 'Une question en langage courant', pos: 'tl', seg: 'Scénario A' },
  { key: 'a-etapes', kind: 'app', scene: 'a', src: A.events.etapes - 0.25, dur: 1.8, zoom: [1.15, 1.35], focus: center(A.boxes.etapes),
    halo: A.boxes.etapes, text: 'Étapes suivies en direct', seg: 'Scénario A' },
  { key: 'a-carte', kind: 'app', scene: 'a', src: A.events.carte241, dur: 4.6, zoom: [1.1, 1.4], focus: center(A.boxes.carte241),
    halo: A.boxes.carte241, text: 'Article 241 · page 66 · extrait exact', seg: 'Scénario A' },
  { key: 'a-pdf', kind: 'app', scene: 'a', src: A.events.pdf + 0.1, dur: 4.4, zoom: [1.0, 1.5], focus: center(PDF_241),
    halo: PDF_241, haloPad: 6, haloAt: 1.4, text: 'Le PDF, à la bonne page', seg: 'Scénario A' },
  { key: 'b-question', kind: 'app', scene: 'b', src: B.events.envoi - 2.9, dur: 3.4, zoom: [1.1, 1.2], focus: [878, 990],
    text: 'Rupture du contrat : quels articles ?', pos: 'tl', seg: 'Scénario B' },
  { key: 'b-graphe', kind: 'app', scene: 'b', src: B.events.graphe, dur: 4.6, zoom: [1.2, 1.8], focus: center(B.boxes.graphe),
    halo: B.boxes.graphe, text: 'Le graphe ajoute les articles liés', seg: 'Scénario B' },
  { key: 'b-lien131', kind: 'app', scene: 'b', src: B.events.lien131, dur: 3.6, zoom: [1.2, 1.4], focus: center(B.boxes.lien131),
    halo: B.boxes.lien131, text: 'Chaque lien cite sa phrase source', seg: 'Scénario B' },
  { key: 'b-lien149', kind: 'app', scene: 'b', src: B.events.lien149, dur: 4.6, zoom: [1.2, 1.3], focus: center(B.boxes.lien149),
    halo: B.boxes.lien149, haloEnd: 2.9, text: 'Articles 131, 149 et 150 ajoutés', seg: 'Scénario B' },
  { key: 'c-question', kind: 'app', scene: 'c', src: Cc.events.envoi - 3.3, speed: 1.2, dur: 3.0, zoom: [1.1, 1.2], focus: [878, 990],
    text: 'Hors corpus : un passeport ?', pos: 'tl', seg: 'Scénario C' },
  { key: 'c-refus', kind: 'app', scene: 'c', src: Cc.events.refus - 0.05, dur: 5.6, zoom: [1.2, 1.55], focus: center(Cc.boxes.refus),
    halo: Cc.boxes.refus, haloColor: C.rouge, text: 'Aucune preuve : aucune réponse', seg: 'Scénario C' },
  { key: 'fin', kind: 'card', dur: 8.0, seg: 'Fin' },
]

// --------------------------------------------------------------------------- Graphismes (HTML → PNG)
const FONT = `font-family: Calibri, Carlito, 'Liberation Sans', sans-serif;`
const LOGO = fs
  .readFileSync(path.join(ROOT, 'web-ui/public/favicon.svg'), 'utf8')
  .replace('<svg ', '<svg width="100%" height="100%" ')

function page(body, { bg = 'transparent' } = {}) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: ${bg}; ${FONT} -webkit-font-smoothing: antialiased; }
  .plate { position: absolute; display: inline-flex; align-items: center; gap: 22px; padding: 22px 42px 24px 34px;
    background: rgba(11, 21, 48, .86); color: #fff; font-size: 66px; font-weight: 700; line-height: 1.05; letter-spacing: -.005em;
    border-radius: 20px; box-shadow: 0 18px 50px rgba(0,0,0,.35); white-space: nowrap; }
  .plate i { width: 20px; height: 20px; border-radius: 50%; background: ${C.ciel}; box-shadow: 0 0 18px ${C.ciel}; flex: none; }
  .rise { opacity: 0; transform: translateY(22px); animation: rise .8s cubic-bezier(.22,1,.36,1) forwards; }
  @keyframes rise { to { opacity: 1; transform: none; } }
  .fade { opacity: 0; animation: fade 1s ease-out forwards; }
  @keyframes fade { to { opacity: 1; } }
  svg.motif line { stroke: ${C.ciel}; stroke-width: 2; stroke-dasharray: 600; stroke-dashoffset: 600; animation: draw 2.2s ease-out forwards; opacity: .32; }
  svg.motif circle { fill: ${C.bleu}; stroke: ${C.ciel}; stroke-width: 2; opacity: 0; animation: pop .6s ease-out forwards; }
  @keyframes draw { to { stroke-dashoffset: 0; } }
  @keyframes pop { to { opacity: .75; } }
  </style></head><body>${body}</body></html>`
}

function plate(text, pos = 'bl') {
  const where = pos === 'tl' ? 'left: 80px; top: 64px;' : 'left: 80px; bottom: 72px;'
  return page(`<div class="plate" style="${where}"><i></i>${text}</div>`)
}

function halo(b, color = C.ciel, p = 12) {
  // Le halo reste entièrement dans l'image (bordure et lueur comprises)
  const m = 10
  const x0 = Math.max(m + p, b[0])
  const y0 = Math.max(m + p, b[1])
  const x1 = Math.min(W - m - p, b[0] + b[2])
  const y1 = Math.min(H - m - p, b[1] + b[3])
  const [x, y, w, h] = [x0, y0, x1 - x0, y1 - y0]
  return page(`<div style="position:absolute;left:${x - p}px;top:${y - p}px;width:${w + 2 * p}px;height:${h + 2 * p}px;
    border:6px solid ${color};border-radius:18px;box-shadow:0 0 0 5px ${color}40, 0 0 46px 12px ${color}99, inset 0 0 26px ${color}55;"></div>`)
}

function motif() {
  const pts = [[140, 160], [380, 96], [600, 250], [260, 380], [1500, 130], [1720, 300], [1380, 330], [1640, 520], [170, 820], [430, 940], [1430, 860], [1740, 960]]
  const links = [[0, 1], [1, 2], [0, 3], [2, 3], [4, 5], [4, 6], [5, 7], [6, 7], [8, 9], [10, 11], [3, 8], [7, 11]]
  return `<svg class="motif" viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0" aria-hidden="true">${links
    .map(([a, b], i) => `<line x1="${pts[a][0]}" y1="${pts[a][1]}" x2="${pts[b][0]}" y2="${pts[b][1]}" style="animation-delay:${0.1 + i * 0.1}s"/>`)
    .join('')}${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="9" style="animation-delay:${0.05 + i * 0.07}s"/>`).join('')}</svg>`
}

const BG = `radial-gradient(1200px 700px at 85% 10%, ${C.bleu}55, transparent 60%), radial-gradient(900px 600px at 0% 100%, ${C.ciel}22, transparent 60%), ${C.nuit}`

const CARDS = {
  titre: page(
    `${motif()}<main style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#fff">
      <div class="rise" style="width:132px;height:132px;border-radius:30px;padding:10px;background:#fff;box-shadow:0 0 60px ${C.ciel}66;animation-delay:.1s">${LOGO}</div>
      <h1 class="rise" style="margin-top:38px;font-size:128px;font-weight:700;letter-spacing:-.015em;line-height:1;animation-delay:.35s">Legal Evidence Graph</h1>
      <p class="rise" style="margin-top:30px;font-size:64px;font-weight:700;color:${C.ciel};animation-delay:1.0s">Chaque réponse, avec sa preuve</p>
      <p class="rise" style="margin-top:46px;font-size:36px;font-weight:400;color:#CBD5E1;letter-spacing:.01em;animation-delay:1.7s">${MENTION}</p>
    </main>`,
    { bg: BG },
  ),
  fin: page(
    `${motif()}<main style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#fff">
      <p class="rise" style="font-size:104px;font-weight:700;letter-spacing:-.015em;line-height:1;animation-delay:.15s">Pas de preuve, pas de réponse.</p>
      <p class="rise" style="margin-top:28px;font-size:52px;font-weight:700;color:${C.ciel};animation-delay:.7s">Legal Evidence Graph</p>
      <p class="rise" style="margin-top:70px;font-size:28px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:${C.ciel};animation-delay:1.3s">L’équipe</p>
      <p class="rise" style="margin-top:16px;font-size:50px;font-weight:400;animation-delay:1.5s">${EQUIPE.join('<span style="color:' + C.ciel + ';padding:0 22px">·</span>')}</p>
      <p class="rise" style="margin-top:60px;font-size:34px;color:#CBD5E1;animation-delay:2.1s">${MENTION}</p>
      <p class="rise" style="margin-top:26px;font-size:28px;color:#E2E8F0;border:2px solid #334155;border-radius:14px;padding:10px 24px;animation-delay:2.5s">Information juridique — pas un conseil juridique</p>
    </main>`,
    { bg: BG },
  ),
}

async function renderGraphics() {
  fs.mkdirSync(path.join(WORK, 'png'), { recursive: true })
  const browser = await chromium.launch({ channel: 'chrome', headless: true, env: { ...process.env, DBUS_SESSION_BUS_ADDRESS: 'disabled:' } })
  const pg = await browser.newPage({ viewport: { width: W, height: H } })
  const shot = async (html, file) => {
    await pg.setContent(html, { waitUntil: 'load' })
    await pg.evaluate(() => document.fonts.ready)
    await pg.screenshot({ path: file, omitBackground: true })
  }
  for (const p of PLANS) {
    if (p.text) await shot(plate(p.text, p.pos), path.join(WORK, 'png', `${p.key}-texte.png`))
    if (p.halo) await shot(halo(p.halo, p.haloColor, p.haloPad), path.join(WORK, 'png', `${p.key}-halo.png`))
    if (p.kind === 'photo') {
      for (const [i, [t]] of p.texts.entries()) await shot(plate(t, 'bl').replace('bottom: 72px', 'bottom: 150px'), path.join(WORK, 'png', `${p.key}-texte${i}.png`))
      await shot(
        page(`<div style="position:absolute;inset:0;background:linear-gradient(90deg, ${C.nuit}E6 0%, ${C.nuit}99 45%, ${C.nuit}33 100%)"></div>
          <p style="position:absolute;right:40px;bottom:30px;font-size:26px;color:#fff;opacity:.9;text-shadow:0 1px 6px #000">${PHOTO.credit}</p>`),
        path.join(WORK, 'png', `${p.key}-voile.png`),
      )
    }
    if (p.kind === 'card') {
      // Animation CSS figée image par image : rendu net et déterministe
      const dir = path.join(WORK, 'png', p.key)
      fs.rmSync(dir, { recursive: true, force: true })
      fs.mkdirSync(dir, { recursive: true })
      await pg.setContent(CARDS[p.key], { waitUntil: 'load' })
      await pg.evaluate(() => document.fonts.ready)
      const n = Math.round(p.dur * FPS)
      for (let i = 0; i < n; i++) {
        await pg.evaluate((ms) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ms }), (i / FPS) * 1000)
        await pg.screenshot({ path: path.join(dir, `${String(i).padStart(4, '0')}.png`) })
      }
    }
  }
  // Police réellement utilisée par Chrome pour « Calibri » (Carlito si Calibri n'est pas installée)
  const font = spawnSync('fc-match', ['-f', '%{family}', 'Calibri'], { encoding: 'utf8' }).stdout.trim() || 'inconnue'
  await browser.close()
  return font
}

// --------------------------------------------------------------------------- Rendu des plans (ffmpeg)
const smooth = (n) => `(${n})*(${n})*(3-2*(${n}))`

function kenBurns(p, n) {
  // zoompan sur une image agrandie 2× : mouvement fluide ; x, y en pixels de l'image agrandie
  const [z0, z1] = p.zoom
  const prog = `min(1,on/${Math.max(n - 1, 1)})`
  const z = `${z0}+(${z1 - z0})*${smooth(prog)}`
  const [fx, fy] = p.focus
  const x = `max(0,min(iw-iw/zoom,${fx * 2}-iw/zoom/2))`
  const y = `max(0,min(ih-ih/zoom,${fy * 2}-ih/zoom/2))`
  return `scale=${W * 2}:${H * 2}:flags=lanczos,zoompan=z='${z}':x='${x}':y='${y}':d=1:s=${W}x${H}:fps=${FPS}`
}

function renderPlan(p, i) {
  const out = path.join(WORK, `plan-${String(i).padStart(2, '0')}-${p.key}.mp4`)
  const n = Math.round(p.dur * FPS)
  const png = (s) => path.join(WORK, 'png', `${p.key}-${s}.png`)
  const enc = ['-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-frames:v', String(n), out]
  const textIn = (st, en) => `format=rgba,fade=t=in:st=${st}:d=0.35:alpha=1,fade=t=out:st=${en}:d=0.3:alpha=1`

  if (p.kind === 'card') {
    run(['-framerate', String(FPS), '-i', path.join(WORK, 'png', p.key, '%04d.png'), '-vf', 'format=yuv420p', ...enc])
    return out
  }
  if (p.kind === 'photo') {
    const inputs = ['-loop', '1', '-framerate', String(FPS), '-t', String(p.dur), '-i', PHOTO.file, '-loop', '1', '-t', String(p.dur), '-i', png('voile')]
    p.texts.forEach((_, k) => inputs.push('-loop', '1', '-t', String(p.dur), '-i', png(`texte${k}`)))
    const prog = `min(1,on/${n - 1})`
    let f = `[0:v]scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,crop=${W * 2}:${H * 2},` +
      `zoompan=z='1.0+0.12*${smooth(prog)}':x='iw*0.56-iw/zoom/2':y='ih*0.5-ih/zoom/2':d=1:s=${W}x${H}:fps=${FPS}[bg];` +
      `[1:v]format=rgba,fade=t=in:st=0:d=0.6:alpha=1[v];[bg][v]overlay=0:0[b0]`
    p.texts.forEach(([, st, en], k) => {
      f += `;[${k + 2}:v]${textIn(st, en - 0.3)}[t${k}];[b${k}][t${k}]overlay=0:0[b${k + 1}]`
    })
    f += `;[b${p.texts.length}]format=yuv420p[out]`
    run([...inputs, '-filter_complex', f, '-map', '[out]', ...enc])
    return out
  }
  // Plan de l'application
  const speed = p.speed || 1
  const srcDur = p.dur * speed + 0.5
  const inputs = ['-ss', p.src.toFixed(3), '-t', srcDur.toFixed(3), '-i', path.join(RAW, `${p.scene}.webm`)]
  let f = `[0:v]setpts=(PTS-STARTPTS)/${speed},fps=${FPS},tpad=stop_mode=clone:stop_duration=3,format=rgba[v]`
  let last = 'v'
  let k = 1
  if (p.halo) {
    inputs.push('-loop', '1', '-t', String(p.dur + 1), '-i', png('halo'))
    const st = p.haloAt ?? 0.3
    const en = p.haloEnd ?? p.dur
    f += `;[${k}:v]format=rgba,fade=t=in:st=${st}:d=0.4:alpha=1${en < p.dur ? `,fade=t=out:st=${en}:d=0.4:alpha=1` : ''}[h];[${last}][h]overlay=0:0[vh]`
    last = 'vh'
    k++
  }
  f += `;[${last}]${kenBurns(p, n)}[z]`
  inputs.push('-loop', '1', '-t', String(p.dur + 1), '-i', png('texte'))
  f += `;[${k}:v]${textIn(0.25, p.dur - 0.55)}[t];[z][t]overlay=0:0,format=yuv420p[out]`
  run([...inputs, '-filter_complex', f, '-map', '[out]', ...enc])
  return out
}

// --------------------------------------------------------------------------- Assemblage
async function main() {
  fs.mkdirSync(WORK, { recursive: true })
  console.log('Graphismes…')
  const font = await renderGraphics()
  console.log(`  police utilisée : ${font}`)
  const files = PLANS.map((p, i) => {
    process.stdout.write(`Plan ${i + 1}/${PLANS.length} ${p.key}… `)
    const f = renderPlan(p, i)
    console.log(`${probe(f).toFixed(2)} s`)
    return f
  })

  // Fondus enchaînés de 0,4 s entre tous les plans
  let filter = ''
  let prev = '0:v'
  const starts = []
  PLANS.forEach((p, i) => starts.push(i === 0 ? 0 : starts[i - 1] + PLANS[i - 1].dur - XF))
  const timeline = PLANS.map((p, i) => ({ plan: p.key, segment: p.seg, debut: +starts[i].toFixed(2), fin: +(starts[i] + p.dur).toFixed(2),
    texte: p.text ?? p.texts?.map((t) => t[0]).join(' / ') ?? null }))
  for (let i = 1; i < PLANS.length; i++) {
    filter += `[${prev}][${i}:v]xfade=transition=fade:duration=${XF}:offset=${starts[i].toFixed(3)}[x${i}];`
    prev = `x${i}`
  }
  filter += `[${prev}]format=yuv420p[out]`
  const inputs = files.flatMap((f) => ['-i', f])
  run([...inputs, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-filter_complex', filter, '-map', '[out]', '-map', `${files.length}:a`, '-shortest',
    '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '20', '-maxrate', '3M', '-bufsize', '6M', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '96k', '-ar', '48000', '-movflags', '+faststart', OUT])

  const total = probe(OUT)
  const size = fs.statSync(OUT).size / 1024 / 1024
  // Vignette : la carte de preuve de l'article 241 (image réelle de la vidéo)
  const carte = timeline.find((t) => t.plan === 'a-carte')
  run(['-ss', (carte.debut + 2.6).toFixed(2), '-i', OUT, '-frames:v', '1', '-q:v', '2', POSTER])
  fs.writeFileSync(path.join(HERE, 'timeline.json'), JSON.stringify({ duree: +total.toFixed(2), taille_mo: +size.toFixed(1), police: font, plans: timeline }, null, 1))
  console.log(`\nVidéo : ${OUT}\n  durée ${total.toFixed(2)} s · ${size.toFixed(1)} Mo · police ${font}`)
  if (Math.abs(total - 60) > 2) throw new Error(`Durée hors tolérance : ${total.toFixed(2)} s`)
  if (size >= 30) throw new Error(`Fichier trop lourd : ${size.toFixed(1)} Mo`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
