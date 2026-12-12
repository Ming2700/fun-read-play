'use client';

/**
 * 客户端读者身份与 API 封装
 * 匿名 ID 只存在浏览器 localStorage，不上报任何个人信息。
 */

const KEY = 'frp:reader-id';

export function getReaderId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = localStorage.getItem(KEY);
    if (existing && /^[a-z0-9-]{8,64}$/i.test(existing)) return existing;
    const id =
      'r-' +
      (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now());
    localStorage.setItem(KEY, id);
    return id;
  } catch {
    return '';
  }
}

async function request<T>(
  path: string,
  init: RequestInit & { json?: unknown } = {}
): Promise<{ ok: true; data: T } | { ok: false; error: { code: string; message: string } }> {
  const headers: Record<string, string> = {
    'x-reader-id': getReaderId()
  };
  let body: string | undefined;
  if (init.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(init.json);
  }

  try {
    const res = await fetch(path, { ...init, headers: { ...headers, ...(init.headers as object) }, body });
    const json = await res.json();
    if (!res.ok || json.ok === false) {
      return {
        ok: false,
        error: json?.error ?? { code: 'http_' + res.status, message: '请求失败' }
      };
    }
    return { ok: true, data: json.data as T };
  } catch (e) {
    return { ok: false, error: { code: 'network', message: (e as Error).message } };
  }
}

export const clientApi = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  post: <T>(path: string, json: unknown) => request<T>(path, { method: 'POST', json }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  put: <T>(path: string, json: unknown) => request<T>(path, { method: 'PUT', json }),
  patch: <T>(path: string, json: unknown) => request<T>(path, { method: 'PATCH', json })
};
