// Outside calls per host per UTC day, for the admin page.
export const calls = { day: '', byHost: new Map<string, number>() };
export function countCall(url: string) {
  const day = new Date().toISOString().slice(0, 10);
  if (calls.day !== day) {
    calls.day = day;
    calls.byHost.clear();
  }
  const host = new URL(url).host;
  calls.byHost.set(host, (calls.byHost.get(host) ?? 0) + 1);
}

// fetch with a timeout and a few retries on rate limits / server errors.
export async function getJson<T>(url: string, init: RequestInit = {}, tries = 3): Promise<T> {
  for (let i = 0; ; i++) {
    countCall(url);
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) }).catch((e: unknown) => {
      if (i + 1 >= tries) throw e;
      return null;
    });
    if (res?.ok) return (await res.json()) as T;
    if (res && res.status !== 429 && res.status < 500) throw new Error(`${res.status} ${new URL(url).pathname}: ${(await res.text()).slice(0, 200)}`);
    if (i + 1 >= tries) throw new Error(`${res?.status ?? 'network'} ${new URL(url).pathname}`);
    await new Promise((r) => setTimeout(r, 600 * 2 ** i));
  }
}
