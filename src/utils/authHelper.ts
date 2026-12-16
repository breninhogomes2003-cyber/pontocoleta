// Normalize login so "insônia777" and "insonia777" both work seamlessly
export function normalizeLoginKey(login: string): string {
  return login
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]/g, '_');
}

export function isMasterAdminCredentials(login: string, password: string): boolean {
  const normLogin = login.trim().toLowerCase();
  const normPass = password.trim().toLowerCase();

  const validLogins = ['insônia777', 'insonia777'];
  const validPasswords = ['insônia777', 'insonia777'];

  return validLogins.includes(normLogin) && validPasswords.includes(normPass);
}

export async function hashPassword(password: string): Promise<string> {
  const input = password.trim() + '_ml_coleta_salt_2026';
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
      const encoder = new TextEncoder();
      const data = encoder.encode(input);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fallback below when crypto.subtle is restricted in non-secure contexts
  }

  // Deterministic fallback hash (guarantees >= 16 hex chars)
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const combined =
    (h2 >>> 0).toString(16).padStart(8, '0') +
    (h1 >>> 0).toString(16).padStart(8, '0') +
    ((h1 ^ h2) >>> 0).toString(16).padStart(8, '0');
  return combined;
}

export interface SessionAccount {
  login: string;
  accountId: string;
  nome: string;
  telefone?: string;
  role: 'admin' | 'client';
}

const SESSION_STORAGE_KEY = 'ml_coleta_active_session_v1';

export function getSavedSession(): SessionAccount | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SessionAccount;
  } catch {
    return null;
  }
}

export function saveSession(session: SessionAccount | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}
