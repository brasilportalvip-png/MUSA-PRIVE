import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';

export interface CtaMessage {
  emoji: string;
  title: string;
  text: string;
  action: () => void;
}

const VISIBLE_MS = 3000; // nunca passa de 3 segundos na tela
const FIRST_DELAY_MS = 9000;
const INTERVAL_MS = 38000;
const MAX_PER_SESSION = 6;

/**
 * Chamada para ação discreta: aparece no canto, some sozinha em 3s,
 * não bloqueia a tela e não aparece enquanto um modal estiver aberto.
 */
export default function CtaPopup({ messages, paused }: { messages: CtaMessage[]; paused: boolean }) {
  const [current, setCurrent] = useState<CtaMessage | null>(null);
  const idx = useRef(0);
  const shown = useRef(0);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    let hideT: number | undefined;
    try {
      if (sessionStorage.getItem('mp_cta_off') === '1') return;
      shown.current = Number(sessionStorage.getItem('mp_cta_n') || 0);
    } catch { /* ignora */ }

    const show = () => {
      if (pausedRef.current || document.visibilityState !== 'visible' || !messages.length) return;
      if (shown.current >= MAX_PER_SESSION) return;
      const m = messages[idx.current % messages.length];
      idx.current++;
      shown.current++;
      try { sessionStorage.setItem('mp_cta_n', String(shown.current)); } catch { /* ignora */ }
      setCurrent(m);
      hideT = window.setTimeout(() => setCurrent(null), VISIBLE_MS);
    };
    const first = window.setTimeout(show, FIRST_DELAY_MS);
    const every = window.setInterval(show, INTERVAL_MS);
    return () => { clearTimeout(first); clearInterval(every); if (hideT) clearTimeout(hideT); };
  }, [messages]);

  useEffect(() => { if (paused) setCurrent(null); }, [paused]);

  return (
    <div className="fixed z-[55] bottom-28 lg:bottom-6 left-3 right-3 sm:right-auto sm:left-6 pointer-events-none" aria-live="polite">
      <AnimatePresence>
        {current && (
          <motion.div
            key={current.title}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="pointer-events-auto sm:w-[360px] glass rounded-2xl shadow-[0_20px_60px_-10px_rgba(224,16,47,0.45)] overflow-hidden"
          >
            <button onClick={() => { current.action(); setCurrent(null); }} className="w-full text-left flex items-start gap-3 p-4 pr-10">
              <span className="text-2xl leading-none animate-float">{current.emoji}</span>
              <span>
                <span className="block text-sm font-black text-white">{current.title}</span>
                <span className="block text-xs text-gray-300 mt-0.5">{current.text}</span>
              </span>
            </button>
            <button
              onClick={() => { setCurrent(null); try { sessionStorage.setItem('mp_cta_off', '1'); } catch { /* ignora */ } }}
              aria-label="Não mostrar mais"
              className="absolute top-2.5 right-2.5 p-1 text-gray-500 hover:text-white"
            >
              <X size={14} />
            </button>
            <motion.div initial={{ width: '100%' }} animate={{ width: '0%' }} transition={{ duration: VISIBLE_MS / 1000, ease: 'linear' }} className="h-[3px] bg-gradient-to-r from-musa-red via-musa-gold to-musa-pink" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
