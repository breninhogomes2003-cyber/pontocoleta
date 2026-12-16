import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

export interface VisitorSessionItem {
  id: string;
  visitorId: string;
  ip: string;
  localizacao: string;
  dispositivo: string;
  navegador: string;
  paginaAtual: string;
  cliques: number;
  ultimoClique: string;
  ultimasAcoes: string;
  createdAt: string;
  updatedAt: string;
  updatedAtMs: number;
}

const VISITOR_ID_KEY = 'ml_coleta_visitor_id_v1';
const IP_CACHE_KEY = 'ml_coleta_visitor_ip_v1';

interface CachedIpInfo {
  ip: string;
  localizacao: string;
}

let inMemoryIpInfo: CachedIpInfo | null = null;
let initialized = false;
let initializingPromise: Promise<void> | null = null;
let currentClicksCount = 0;
let docCreatedInFirestore = false;
let recentActions: string[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let latestPage = 'Página Principal';
let latestActionLabel = 'Acessou o site';

export function getOrCreateVisitorId(): string {
  try {
    const saved = localStorage.getItem(VISITOR_ID_KEY);
    if (saved && /^[a-zA-Z0-9_-]{6,120}$/.test(saved)) {
      return saved;
    }
    const generated = `vis_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem(VISITOR_ID_KEY, generated);
    return generated;
  } catch {
    return `vis_${Date.now()}_anon`;
  }
}

function detectDevice(): string {
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'Android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'iPhone/iOS';
  return 'Computador';
}

function detectBrowser(): string {
  const ua = navigator.userAgent || '';
  if (/edg/i.test(ua)) return 'Edge';
  if (/opr|opera/i.test(ua)) return 'Opera';
  if (/chrome|crios/i.test(ua)) return 'Chrome';
  if (/firefox|fxios/i.test(ua)) return 'Firefox';
  if (/safari/i.test(ua)) return 'Safari';
  return 'Navegador';
}

async function fetchWithTimeout(url: string, timeoutMs = 3000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

async function resolvePublicIp(): Promise<CachedIpInfo> {
  if (inMemoryIpInfo) return inMemoryIpInfo;

  try {
    const cachedRaw = sessionStorage.getItem(IP_CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as CachedIpInfo;
      if (parsed?.ip) {
        inMemoryIpInfo = parsed;
        return parsed;
      }
    }
  } catch {
    // Ignore sessionStorage read errors
  }

  // Provider 1: ipwho.is (returns IP + City/Region over HTTPS CORS)
  try {
    const res = await fetchWithTimeout('https://ipwho.is/', 3200);
    if (res.ok) {
      const data = await res.json();
      if (data && data.ip) {
        const parts = [data.city, data.region_code || data.region, data.country_code]
          .filter(Boolean)
          .join(', ');
        const resolved: CachedIpInfo = {
          ip: String(data.ip).slice(0, 80),
          localizacao: (parts || 'Brasil').slice(0, 120),
        };
        inMemoryIpInfo = resolved;
        try {
          sessionStorage.setItem(IP_CACHE_KEY, JSON.stringify(resolved));
        } catch {
          // Ignore storage error
        }
        return resolved;
      }
    }
  } catch {
    // Fallback to ipify
  }

  // Provider 2: api64.ipify.org
  try {
    const res = await fetchWithTimeout('https://api64.ipify.org?format=json', 3000);
    if (res.ok) {
      const data = await res.json();
      if (data && data.ip) {
        const resolved: CachedIpInfo = {
          ip: String(data.ip).slice(0, 80),
          localizacao: 'Localização não informada',
        };
        inMemoryIpInfo = resolved;
        try {
          sessionStorage.setItem(IP_CACHE_KEY, JSON.stringify(resolved));
        } catch {
          // Ignore storage error
        }
        return resolved;
      }
    }
  } catch {
    // Ignore blocked IP API
  }

  const fallback: CachedIpInfo = {
    ip: 'IP protegido/oculto',
    localizacao: 'Bloqueador ativo no navegador',
  };
  inMemoryIpInfo = fallback;
  return fallback;
}

function formatRecentActionsString(actions: string[]): string {
  return actions.slice(0, 6).join(' • ').slice(0, 495);
}

function nowTimeShort(): string {
  try {
    return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

async function persistVisitorState(): Promise<void> {
  const visitorId = getOrCreateVisitorId();
  const ipInfo = await resolvePublicIp();
  const docRef = doc(db, 'visitor_sessions', visitorId);

  const safeClicks = Math.max(0, Math.min(1000000, Math.floor(currentClicksCount)));
  const safeLastClick = (latestActionLabel || 'Navegando no site').slice(0, 160);
  const safePage = (latestPage || 'Página Principal').slice(0, 80);
  const safeActions = formatRecentActionsString(recentActions);

  try {
    if (!docCreatedInFirestore) {
      await setDoc(docRef, {
        visitorId,
        ip: ipInfo.ip,
        localizacao: ipInfo.localizacao,
        dispositivo: detectDevice().slice(0, 40),
        navegador: detectBrowser().slice(0, 40),
        paginaAtual: safePage,
        cliques: safeClicks,
        ultimoClique: safeLastClick,
        ultimasAcoes: safeActions,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      docCreatedInFirestore = true;
    } else {
      await updateDoc(docRef, {
        ip: ipInfo.ip,
        localizacao: ipInfo.localizacao,
        dispositivo: detectDevice().slice(0, 40),
        navegador: detectBrowser().slice(0, 40),
        paginaAtual: safePage,
        cliques: safeClicks,
        ultimoClique: safeLastClick,
        ultimasAcoes: safeActions,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking analytics failure should never disrupt site usage
  }
}

export async function initVisitorTracking(paginaAtual: string): Promise<void> {
  latestPage = paginaAtual;
  if (initialized) {
    return;
  }
  if (initializingPromise) {
    return initializingPromise;
  }

  initializingPromise = (async () => {
    const visitorId = getOrCreateVisitorId();
    const docRef = doc(db, 'visitor_sessions', visitorId);
    try {
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        const data = existingSnap.data();
        docCreatedInFirestore = true;
        currentClicksCount = typeof data.cliques === 'number' ? data.cliques : 0;
        const rawActions = typeof data.ultimasAcoes === 'string' ? data.ultimasAcoes : '';
        recentActions = rawActions
          ? rawActions
              .split(' • ')
              .map((s) => s.trim())
              .filter(Boolean)
          : [];
      }
    } catch {
      // Proceed cleanly even if initial getDoc fails
    }

    const timeTag = nowTimeShort();
    const entryAction = timeTag ? `[${timeTag}] Acessou: ${paginaAtual}` : `Acessou: ${paginaAtual}`;
    latestActionLabel = `Acessou: ${paginaAtual}`;
    recentActions = [entryAction, ...recentActions.filter((a) => a !== entryAction)].slice(0, 6);

    initialized = true;
    await persistVisitorState();
  })();

  return initializingPromise;
}

export function trackVisitorClick(actionLabel: string, paginaAtual: string): void {
  latestPage = paginaAtual;
  currentClicksCount += 1;
  latestActionLabel = actionLabel.slice(0, 160);

  const timeTag = nowTimeShort();
  const entry = timeTag ? `[${timeTag}] ${actionLabel}` : actionLabel;
  recentActions = [entry, ...recentActions].slice(0, 6);

  if (!initialized) {
    void initVisitorTracking(paginaAtual);
    return;
  }

  if (flushTimer) {
    clearTimeout(flushTimer);
  }
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void persistVisitorState();
  }, 900);
}

export function updateVisitorPage(paginaAtual: string): void {
  if (!initialized || latestPage === paginaAtual) return;
  latestPage = paginaAtual;
  const timeTag = nowTimeShort();
  latestActionLabel = `Abriu: ${paginaAtual}`;
  const entry = timeTag ? `[${timeTag}] Abriu: ${paginaAtual}` : `Abriu: ${paginaAtual}`;
  recentActions = [entry, ...recentActions].slice(0, 6);

  if (flushTimer) {
    clearTimeout(flushTimer);
  }
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void persistVisitorState();
  }, 800);
}

export function describeClickedElement(target: EventTarget | null): string {
  if (!(target instanceof HTMLElement)) {
    return 'Clique na página';
  }

  const interactive = target.closest('button, a, select, input, textarea, [role="button"]');
  if (interactive instanceof HTMLElement) {
    const tag = interactive.tagName.toLowerCase();
    const aria = interactive.getAttribute('aria-label')?.trim();
    const text = (interactive.innerText || interactive.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();

    if (tag === 'input' || tag === 'textarea' || tag === 'select') {
      const placeholder = interactive.getAttribute('placeholder')?.trim();
      const name = interactive.getAttribute('name')?.trim();
      const labelText = aria || placeholder || name || 'campo';
      return `Campo: ${labelText.slice(0, 50)}`;
    }

    const label = (text || aria || '').slice(0, 55);
    if (tag === 'a') {
      return label ? `Link: ${label}` : 'Link clicado';
    }
    return label ? `Botão: ${label}` : 'Botão clicado';
  }

  const section = target.closest('section');
  if (section?.id) {
    return `Seção: #${section.id}`;
  }

  return 'Clique na página';
}
