/** PMS server API (/api/pms/*) uchun yagona client chaqiruvi */
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; status: number };

export async function pmsApi<T>(
  url: string,
  init?: Omit<RequestInit, "body"> & { body?: unknown }
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      ...init,
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: (data as { error?: string }).error ?? "Server xatosi yuz berdi.",
      };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, status: 0, error: "Server bilan aloqa uzildi." };
  }
}
