import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

export class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message = code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type Params = Record<string, string>;
type Handler = (ctx: { params: Params; query: URLSearchParams; req: IncomingMessage }) => Promise<unknown>;
type Route = { method: string; parts: string[]; handler: Handler };

// Tiny router: GET /wallets/:address style paths, JSON in and out.
export function createRouter(origins: string[]) {
  const routes: Route[] = [];
  const get = (path: string, handler: Handler) => routes.push({ method: 'GET', parts: path.split('/').filter(Boolean), handler });

  const match = (method: string, path: string) => {
    const segs = path.split('/').filter(Boolean);
    for (const r of routes) {
      if (r.method !== method || r.parts.length !== segs.length) continue;
      const params: Params = {};
      if (r.parts.every((p, i) => (p.startsWith(':') ? ((params[p.slice(1)] = decodeURIComponent(segs[i]!)), true) : p === segs[i]))) return { r, params };
    }
    return null;
  };

  const send = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };

  const server = createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin && origins.includes(origin)) {
      res.setHeader('access-control-allow-origin', origin);
      res.setHeader('vary', 'origin');
    }
    if (req.method === 'OPTIONS') return void res.writeHead(204, { 'access-control-allow-methods': 'GET', 'access-control-allow-headers': 'content-type' }).end();
    const url = new URL(req.url ?? '/', 'http://x');
    const m = match(req.method ?? 'GET', url.pathname);
    if (!m) return send(res, 404, { error: 'not_found' });
    const started = Date.now();
    try {
      send(res, 200, await m.r.handler({ params: m.params, query: url.searchParams, req }));
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { error: e.code, message: e.message });
      console.error(`${req.method} ${url.pathname}`, e);
      send(res, 502, { error: 'upstream', message: 'Data source failed, try again' });
    } finally {
      if (Date.now() - started > 3000) console.log(`slow ${url.pathname} ${Date.now() - started}ms`);
    }
  });

  return { get, server };
}
