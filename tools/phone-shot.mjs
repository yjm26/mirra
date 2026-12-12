// Phone-framed screenshot of one or more routes. usage: node tools/phone-shot.mjs <out.png> /a,/b,/c [fresh|-] [scrollY,scrollY,...]
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const [out, paths = '/', freshArg, scrolls = ''] = process.argv.slice(2)
const fresh = freshArg && freshArg !== '-'
const base = 'http://localhost:8091'
const n = paths.split(',').length
const width = Math.min(n, 4) * 446 + 64, height = Math.ceil(n / 4) * 930 + 40
const port = 9300 + Math.floor(Math.random() * 500)
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'ph-'))}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let t
for (let i = 0; i < 50 && !t; i++) { await sleep(200); try { t = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === 'page') } catch {} }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r))
let id = 0; const pend = new Map()
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) } })
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
await send('Page.enable')
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false })
if (fresh) { await send('Page.navigate', { url: base + '/phone.html' }); await sleep(800); await send('Runtime.evaluate', { expression: 'localStorage.clear()' }) }
if (process.env.DARK) { await send('Page.navigate', { url: base + '/phone.html' }); await sleep(800); await send('Runtime.evaluate', { expression: "localStorage.setItem('mirra-appearance','dark')" }) }
await send('Page.navigate', { url: `${base}/phone.html?paths=${paths}` })
await sleep(4000 + n * 1200)
if (scrolls) {
  await send('Runtime.evaluate', { expression: `[...document.querySelectorAll('iframe')].forEach((f, i) => { const y = [${scrolls}][i] || 0; [...f.contentDocument.querySelectorAll('div')].filter((d) => d.scrollHeight > d.clientHeight + 20 && getComputedStyle(d).overflowY !== 'visible').forEach((d) => d.scrollTop = y) })` })
  await sleep(1200)
}
const s = await send('Page.captureScreenshot', { format: 'png' })
writeFileSync(out, Buffer.from(s.result.data, 'base64')); console.log(out)
ws.close(); chrome.kill()
