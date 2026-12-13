// Mirra admin page: wallet sign-in, then stats every 30 s and the switches.
const $ = (id) => document.getElementById(id);
const KEY = 'mirra-admin';
let session = JSON.parse(sessionStorage.getItem(KEY) || 'null');
let timer = null;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const short = (a) => (a ? `${a.slice(0, 4)}…${a.slice(-4)}` : '');
const num = (n) => Number(n || 0).toLocaleString('en-US');
const usd = (n) => (n == null ? '—' : `$${Number(n).toLocaleString('en-US', { maximumFractionDigits: n >= 100 ? 0 : 2 })}`);
const ago = (ms) => {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
const solscan = (a, label) => `<a class="mono sec" style="text-decoration:none" href="https://solscan.io/account/${esc(a)}" target="_blank" rel="noreferrer">${esc(label ?? short(a))}</a>`;

async function api(path, body) {
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...(session ? { authorization: `Bearer ${session.token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && session) signOut();
  if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
  return data;
}

// ---- sign-in

const wallet = () => window.phantom?.solana ?? window.solflare ?? window.backpack ?? window.solana ?? null;

$('connect').onclick = async () => {
  const err = $('signinErr');
  err.textContent = '';
  const p = wallet();
  if (!p) return (err.textContent = 'No Solana wallet found. Install Phantom or Solflare.');
  $('connect').disabled = true;
  try {
    const r = await p.connect();
    const address = (r?.publicKey ?? p.publicKey).toString();
    const { nonce, message } = await api('/admin/nonce', { wallet: address });
    const signed = await p.signMessage(new TextEncoder().encode(message), 'utf8');
    const sig = signed instanceof Uint8Array ? signed : signed.signature;
    const signature = btoa(String.fromCharCode(...sig));
    session = await api('/admin/login', { nonce, signature });
    sessionStorage.setItem(KEY, JSON.stringify(session));
    show();
  } catch (e) {
    err.textContent = /reject|cancel|denied/i.test(e.message) ? 'Cancelled in wallet.' : e.message;
  } finally {
    $('connect').disabled = false;
  }
};

function signOut() {
  session = null;
  sessionStorage.removeItem(KEY);
  clearInterval(timer);
  show();
}
$('out').onclick = signOut;

function show() {
  const inside = !!session;
  $('signin').hidden = inside;
  $('dash').hidden = !inside;
  $('who').hidden = !inside;
  if (inside) {
    $('me').textContent = short(session.wallet);
    load();
    clearInterval(timer);
    timer = setInterval(load, 30_000);
  }
}

// ---- stats

async function load() {
  try {
    render(await api('/admin/stats'));
  } catch (e) {
    $('updated').textContent = `Could not load: ${e.message}`;
  }
}

const tile = (k, v, s = '') => `<div class="card tile"><div class="k">${esc(k)}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;

function render(d) {
  const u = d.users;
  $('userTiles').innerHTML = [
    tile('Installs', num(u.installs), 'App opened at least once'),
    tile('Connected now', num(u.connected), 'Wallet signed in'),
    tile('Wallets ever', num(u.walletsEver), 'Unique wallets'),
    tile('Active today', num(u.active24h), 'Last 24 hours'),
    tile('Active 7 days', num(u.active7d), 'Last 7 days'),
    tile('New today', num(u.new24h), 'First open, 24 hours'),
  ].join('');

  const top = Math.max(1, ...u.days.map((x) => x.active));
  $('bars').innerHTML = u.days
    .map((x) => {
      const h = Math.round((x.active / top) * 100);
      const n = x.active ? Math.round((x.new / x.active) * 100) : 0;
      return `<div class="bar" title="${esc(x.day)} · ${x.active} active · ${x.new} new"><i style="height:${h}%"><u style="height:${Math.min(100, n)}%"></u></i><span>${esc(x.day.slice(8))}</span></div>`;
    })
    .join('');
  $('platforms').textContent = u.platforms.map((p) => `${p.platform} ${p.n}`).join(' · ');

  $('recentUsers').innerHTML =
    u.recent
      .map((r) => `<tr><td>${r.wallet ? solscan(r.wallet) : '<span class="muted">No wallet</span>'}</td><td class="sec">${esc(r.platform)} ${esc(r.version ?? '')}</td><td class="r muted">${ago(r.firstAt)}</td><td class="r">${ago(r.lastAt)}</td></tr>`)
      .join('') || '<tr><td colspan="4" class="empty">No app opens yet.</td></tr>';

  const t = d.trades;
  const rate = t.all.count ? Math.round((t.all.landed / t.all.count) * 100) : null;
  $('tradeTiles').innerHTML = [
    tile('Trades today', num(t.day.landed), `${num(t.all.landed)} all time`),
    tile('Volume today', usd(t.day.volumeUsd), `${usd(t.all.volumeUsd)} all time`),
    tile('Traders', num(t.all.traders), `${num(t.day.traders)} today`),
    tile('Landed', rate == null ? '—' : `${rate}%`, `${num(t.all.count - t.all.landed)} failed`),
  ].join('');

  $('recentTrades').innerHTML =
    t.recent
      .map(
        (r) =>
          `<tr><td class="muted">${ago(r.at)}</td><td>${solscan(r.wallet)}</td><td><span class="${r.side === 'buy' ? 'up' : 'down'}">${r.side === 'buy' ? 'Buy' : 'Sell'}</span> ${esc(r.symbol ?? short(r.mint))}${r.ok ? '' : ` <span class="down" title="${esc(r.error)}">failed</span>`}</td><td class="r">${usd(r.usd)}</td></tr>`,
      )
      .join('') || '<tr><td colspan="4" class="empty">No trades yet.</td></tr>';

  $('topTokens').innerHTML =
    t.topTokens.map((r) => `<tr><td>${esc(r.symbol ?? short(r.mint))}</td><td class="r">${num(r.n)}</td><td class="r">${usd(r.volumeUsd)}</td></tr>`).join('') ||
    '<tr><td colspan="3" class="empty">No trades yet.</td></tr>';

  const s = d.system;
  const a = d.alerts;
  const rows = [
    ['Phones with alerts', num(a.phones)],
    ['Wallets followed', num(a.follows)],
    ...a.topWallets.map((w, i) => [i === 0 ? 'Most tracked' : '', `${solscan(w.wallet)} <span class="muted">${w.n}</span>`]),
    ['Mirra fee', s.feeBps ? `${s.feeBps / 100}%` : 'Off'],
    ['Helius', s.heliusOut ? '<span class="down">Out of credits</span>' : 'OK'],
    ['Server up', ago(s.upSince).replace(' ago', '')],
    ...s.callsToday.map((c) => [`Calls today · ${esc(c.host)}`, num(c.n)]),
  ];
  $('system').innerHTML = rows.map(([k, v]) => `<tr><td class="muted">${k}</td><td class="r">${v}</td></tr>`).join('');

  renderFlags(d.flags);
  $('updated').textContent = `Updated ${new Date(d.at).toISOString().slice(11, 19)} UTC · refreshes every 30 s`;
}

// ---- switches

function renderFlags(f) {
  $('swTrade').classList.toggle('on', f.tradingPaused);
  $('swTrade').setAttribute('aria-pressed', String(f.tradingPaused));
  $('swAlerts').classList.toggle('on', f.alertsPaused);
  $('swAlerts').setAttribute('aria-pressed', String(f.alertsPaused));
  $('blocked').innerHTML = f.blocked.map((b) => `<span class="chip">${esc(b.symbol ?? short(b.mint))}<button data-mint="${esc(b.mint)}" aria-label="Unblock">×</button></span>`).join('');
}

async function flip(body) {
  $('flagErr').textContent = '';
  try {
    renderFlags(await api('/admin/flags', body));
    return true;
  } catch (e) {
    $('flagErr').textContent = e.message;
    return false;
  }
}

$('swTrade').onclick = () => {
  const on = !$('swTrade').classList.contains('on');
  if (on && !confirm('Pause all buys and sells in Mirra?')) return;
  flip({ tradingPaused: on });
};
$('swAlerts').onclick = () => flip({ alertsPaused: !$('swAlerts').classList.contains('on') });
$('blocked').onclick = (e) => {
  const mint = e.target?.dataset?.mint;
  if (mint) flip({ unblock: mint });
};
$('blockForm').onsubmit = (e) => {
  e.preventDefault();
  const mint = $('blockInput').value.trim();
  if (!mint) return;
  flip({ block: mint }).then((ok) => ok && ($('blockInput').value = ''));
};

show();
