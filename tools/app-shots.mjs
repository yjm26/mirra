// Screenshots every screen/state of the web build at phone size. usage: node tools/app-shots.mjs <outDir> [baseUrl]
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [outDir, base = 'http://localhost:8091'] = process.argv.slice(2)
mkdirSync(outDir, { recursive: true })
const ME = '3vHmNmz1R3JdXcy7zPSo3GTWd6v7JhbZ8wUQ7x7XqJxw'
const session = (wallet = ME) => JSON.stringify({ state: { onboarded: true, walletAddress: wallet, followed: [], muted: [], minAlertUsd: 1000 }, version: 0 })
const click = (label) => `(() => { const el=document.querySelector('[aria-label*="' + ${JSON.stringify(label)} + '"]'); el && el.click(); return !!el })()`

const scenes = [
  ['01-intro', '/intro', null],
  ['02-connect', '/connect', null],
  ['03-following', '/following', session()],
  ['04-following-loading', '/following?devState=loading', session()],
  ['05-following-empty', '/following?devState=empty', session()],
  ['06-following-error', '/following?devState=error', session()],
  ['07-following-offline', '/following?devState=offline', session()],
  ['08-following-ratelimit', '/following?devState=rate_limited', session()],
  ['09-copy-sheet', '/following', session(), click('of WIF. Open copy'), 1500],
  ['10-copy-sheet-risky', '/following', session(), click('of NEWT. Open copy'), 1500],
  ['11-discover', '/discover', session()],
  ['12-token-holders', '/token/EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', session()],
  ['13-token-404', '/token/notarealtoken', session()],
  ['14-wallet', '/wallet/5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1', session()],
  ['15-wallet-404', '/wallet/nope', session()],
  ['16-report', '/report', session()],
  ['17-report-no-wallet', '/report', session(null)],
  ['18-settings', '/settings', session()],
  ['19-not-found', '/this-page-does-not-exist', session()],
]

const port = 9300 + Math.floor(Math.random() * 500)
const profile = mkdtempSync(join(tmpdir(), 'shots-'))
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--no-first-run', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let target
for (let i = 0; i < 50 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page') } catch {} }
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r))
let id = 0; const pending = new Map()
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) } })
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
const evalJs = (expression) => send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })

await send('Page.enable')
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
for (const [name, path, store, action, wait = 0] of scenes) {
  await send('Page.navigate', { url: base + '/' })
  await sleep(1500)
  await evalJs(store ? `localStorage.setItem('mirra.session', ${JSON.stringify(store)})` : `localStorage.clear()`)
  await send('Page.navigate', { url: base + path })
  await sleep(3500)
  if (action) { const r = await evalJs(action); if (!r.result?.result?.value) console.warn(name, 'action target not found') }
  if (wait) await sleep(wait)
  const shot = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(join(outDir, `${name}.png`), Buffer.from(shot.result.data, 'base64'))
  console.log(name)
}
ws.close()
chrome.kill()
await sleep(500)
try { rmSync(profile, { recursive: true, force: true }) } catch {}
