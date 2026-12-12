// fetch with a timeout and a few retries on rate limits / server errors.
export async function getJson<T>(url: string, init: RequestInit = {}, tries = 3): Promise<T> {
  for (let i = 0; ; i++) {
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
