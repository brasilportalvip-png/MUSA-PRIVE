import { useEffect, useState } from 'react';

/**
 * Relógio sincronizado com o servidor.
 * O prazo dos planos é calculado com o horário oficial (servidor), e não com o
 * relógio do aparelho da pessoa — que pode estar errado ou ser manipulado.
 */
let offset = 0;
let synced = false;
let syncing: Promise<void> | null = null;
const listeners = new Set<(n: number) => void>();
let timer: number | null = null;

export function serverNow(): number {
  return Date.now() + offset;
}

export function isSynced() {
  return synced;
}

export function syncServerTime(): Promise<void> {
  if (syncing) return syncing;
  syncing = (async () => {
    try {
      const t0 = Date.now();
      const r = await fetch('/api/time', { cache: 'no-store' });
      const t1 = Date.now();
      if (r.ok) {
        const d = await r.json();
        if (typeof d.now === 'number') {
          offset = d.now - (t0 + t1) / 2;
          synced = true;
          return;
        }
      }
      // Alternativa: cabeçalho Date da resposta (precisão de 1s)
      const dh = r.headers.get('date');
      if (dh) {
        offset = Date.parse(dh) + 500 - (t0 + t1) / 2;
        synced = true;
      }
    } catch {
      /* sem servidor (ex.: modo offline): usa o relógio do aparelho */
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

function ensureTimer() {
  if (timer != null) return;
  timer = window.setInterval(() => {
    const n = serverNow();
    listeners.forEach((l) => l(n));
  }, 1000);
}

/** Hook: devolve o "agora" do servidor e atualiza a cada segundo. */
export function useServerNow(): number {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    listeners.add(setNow);
    ensureTimer();
    if (!synced) syncServerTime().then(() => setNow(serverNow()));
    return () => {
      listeners.delete(setNow);
      if (!listeners.size && timer != null) {
        clearInterval(timer);
        timer = null;
      }
    };
  }, []);
  return now;
}

// Ressincroniza a cada 10 minutos e quando a aba volta ao foco
if (typeof window !== 'undefined') {
  syncServerTime();
  window.setInterval(syncServerTime, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncServerTime();
  });
}
