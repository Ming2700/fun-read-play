/**
 * 密码哈希（Node 内置 scrypt，无第三方依赖、无原生编译）
 *
 * 存储格式：scrypt$N$r$p$<saltHex>$<hashHex>
 * - N 默认 16384（2^14），r=8，p=1，keylen=64
 * - 校验用 timingSafeEqual，避免时序侧信道
 * - 参数随哈希一起存储，将来调高强度可兼容旧哈希
 */
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 64;
const SALT_BYTES = 16;

export function hashPassword(plain: string): string {
  const salt = randomBytes(SALT_BYTES);
  const hash = scryptSync(plain.normalize('NFKC'), salt, KEYLEN, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function verifyPassword(plain: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;

  const [, nStr, rStr, pStr, saltHex, hashHex] = parts as [
    string,
    string,
    string,
    string,
    string,
    string
  ];
  const n = Number(nStr);
  const r = Number(rStr);
  const p = Number(pStr);
  if (!Number.isFinite(n) || !Number.isFinite(r) || !Number.isFinite(p)) return false;

  try {
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(hashHex, 'hex');
    const actual = scryptSync(plain.normalize('NFKC'), salt, expected.length, { N: n, r, p });
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/** 密码强度：至少 8 位，含字母与数字；返回 null 表示通过，否则返回原因 */
export function checkPasswordStrength(plain: string): string | null {
  if (plain.length < 8) return '密码至少 8 位';
  if (plain.length > 128) return '密码最长 128 位';
  if (!/[a-zA-Z]/.test(plain)) return '密码需包含字母';
  if (!/\d/.test(plain)) return '密码需包含数字';
  return null;
}
