'use client';

/**
 * 客户端会话管理
 *
 * token 存 localStorage，随请求以 x-session-token 头发送（无 Cookie → 无 CSRF 面）。
 * 与匿名 reader ID（x-reader-id）并存：登录后两者都带，服务端通过 reader_bind 关联。
 */
const SESSION_KEY = 'frp:session';

export interface SessionUser {
  id: string;
  username: string;
  displayName: string | null;
  role: 'user' | 'editor' | 'admin';
  status: string;
}

export function getSessionToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(SESSION_KEY) || '';
  } catch {
    return '';
  }
}

export function setSessionToken(token: string): void {
  try {
    if (token) localStorage.setItem(SESSION_KEY, token);
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* 隐私模式忽略 */
  }
}

export function clearSession(): void {
  setSessionToken('');
}

async function call<T>(
  path: string,
  init: RequestInit & { json?: unknown } = {}
): Promise<{ ok: true; data: T } | { ok: false; error: { code: string; message: string } }> {
  const headers: Record<string, string> = {
    'x-session-token': getSessionToken()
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
      return { ok: false, error: json?.error ?? { code: 'http_' + res.status, message: '请求失败' } };
    }
    return { ok: true, data: json.data as T };
  } catch (e) {
    return { ok: false, error: { code: 'network', message: (e as Error).message } };
  }
}

export const authApi = {
  register: (username: string, password: string) =>
    call<{ user: SessionUser; token: string }>('/api/v1/auth/register', {
      method: 'POST',
      json: { username, password }
    }),
  login: (username: string, password: string) =>
    call<{ user: SessionUser; token: string }>('/api/v1/auth/login', {
      method: 'POST',
      json: { username, password }
    }),
  logout: () => call<{ ok: boolean }>('/api/v1/auth/logout', { method: 'POST', json: {} }),
  me: () =>
    call<{ user: SessionUser | null; readerId: string | null; bound: boolean }>('/api/v1/auth/me', {
      method: 'GET'
    }),
  bind: () => call<{ bound: boolean }>('/api/v1/auth/bind', { method: 'POST', json: {} })
};
