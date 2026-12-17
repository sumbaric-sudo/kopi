export interface SafeJsonResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  errorMessage?: string;
}

export async function safeFetchJson<T = Record<string, unknown>>(
  url: string,
  init?: RequestInit
): Promise<SafeJsonResult<T>> {
  const resp = await fetch(url, init);
  const rawText = await resp.text();
  const trimmed = rawText.trim();

  if (!trimmed) {
    return {
      ok: resp.ok,
      status: resp.status,
      data: null,
      errorMessage: resp.ok ? undefined : `Server mengembalikan respons kosong (HTTP ${resp.status}).`,
    };
  }

  // Guard against HTML SPA fallbacks / proxy error pages that trigger Safari's
  // "The string did not match the expected pattern" SyntaxError on JSON.parse.
  if (trimmed.startsWith('<')) {
    return {
      ok: false,
      status: resp.status,
      data: null,
      errorMessage: `Endpoint ${url.split('?')[0]} mengembalikan HTML alih-alih JSON (HTTP ${resp.status}).`,
    };
  }

  try {
    const parsed = JSON.parse(trimmed) as T & { error?: unknown };
    const errText = typeof parsed?.error === 'string' && parsed.error.trim() ? parsed.error.trim() : undefined;
    return {
      ok: resp.ok,
      status: resp.status,
      data: parsed,
      errorMessage: !resp.ok ? errText || `Permintaan gagal (HTTP ${resp.status}).` : undefined,
    };
  } catch {
    return {
      ok: false,
      status: resp.status,
      data: null,
      errorMessage: `Format data server tidak valid (HTTP ${resp.status}).`,
    };
  }
}
