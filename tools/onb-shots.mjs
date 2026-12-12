// Screens of the onboarding flow incl. typed username states. usage: node tools/onb-shots.mjs <outDir>
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const [outDir, base = 'http://localhost:8091'] = process.argv.slice(2)
mkdirSync(outDir, { recursive: true })
const port = 9300 + Math.floor(Math.random() * 500)
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'onb-'))}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let target
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page') } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r))
let id = 0; const pending = new Map()
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) } })
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
const shot = async (n) => { const s = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(outDir, n + '.png'), Buffer.from(s.result.data, 'base64')); console.log(n) }
const type = async (t) => { await send('Runtime.evaluate', { expression: `document.querySelector('input').focus()` }); await send('Input.insertText', { text: t }); await sleep(900) }
await send('Page.enable')
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
await send('Page.navigate', { url: base + '/connect' }); await sleep(4000); await shot('a-connect')
await send('Page.navigate', { url: base + '/username' }); await sleep(3500); await shot('b-username-empty')
await type('whale'); await shot('c-username-taken')
await send('Page.navigate', { url: base + '/username' }); await sleep(3500); await type('kidljane'); await shot('d-username-ok')
await send('Page.navigate', { url: base + '/traders' }); await sleep(4000); await shot('e-traders')
await send('Runtime.evaluate', { expression: `[...document.querySelectorAll('[role=button]')].find(e=>e.textContent==='Show more')?.click()` }); await sleep(1200); await shot('f-traders-more')
ws.close(); chrome.kill()
