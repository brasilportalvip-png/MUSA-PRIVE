import { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

/**
 * Botão "Instalar app": instala o site como aplicativo (PWA) na tela inicial.
 * - Android/Chrome/Edge: abre o convite oficial do navegador.
 * - iPhone/iPad (Safari): mostra como fazer pelo botão Compartilhar.
 * Some sozinho quando o site já está aberto como app instalado.
 */
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true;
}

function isIos(): boolean {
  const ua = navigator.userAgent || '';
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && 'ontouchend' in document);
}

let deferredPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    listeners.forEach((notify) => notify());
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    listeners.forEach((notify) => notify());
  });
}

function useInstallApp() {
  const [, force] = useState(0);
  const [installed, setInstalled] = useState(isStandalone());
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    const notify = () => { force((n) => n + 1); setInstalled(isStandalone()); };
    listeners.add(notify);
    return () => { listeners.delete(notify); };
  }, []);

  const ios = typeof navigator !== 'undefined' && isIos();
  const available = !installed && (Boolean(deferredPrompt) || ios);

  const install = async () => {
    if (deferredPrompt) {
      const prompt = deferredPrompt;
      deferredPrompt = null;
      await prompt.prompt();
      const choice = await prompt.userChoice.catch(() => null);
      if (choice?.outcome === 'accepted') setInstalled(true);
      listeners.forEach((notify) => notify());
      return;
    }
    setShowIosHelp(true);
  };

  const help = showIosHelp ? (
    <div className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Como instalar no iPhone" onClick={() => setShowIosHelp(false)}>
      <div className="w-full max-w-sm rounded-2xl border border-musa-gold/30 bg-musa-black p-5 text-sm text-gray-200" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <p className="font-black text-musa-gold tracking-wider">INSTALAR NO IPHONE</p>
          <button onClick={() => setShowIosHelp(false)} aria-label="Fechar" className="text-gray-400 hover:text-white"><X size={18} /></button>
        </div>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Toque em <Share size={14} className="inline -mt-1 text-musa-gold" /> <b>Compartilhar</b>, na barra do Safari.</li>
          <li>Escolha <b>Adicionar à Tela de Início</b>.</li>
          <li>Toque em <b>Adicionar</b>. Pronto: a Musa Privé vira um app no seu iPhone.</li>
        </ol>
      </div>
    </div>
  ) : null;

  return { available, install, help };
}

/** 1) Topo do site (todas as páginas). */
export default function InstallAppButton({ className = '' }: { className?: string }) {
  const { available, install, help } = useInstallApp();
  if (!available) return null;
  return (
    <>
      <button
        onClick={install}
        className={`flex items-center gap-1.5 px-3 py-2 rounded-full border border-musa-gold/40 text-musa-gold text-xs font-black tracking-wider hover:bg-musa-gold/10 transition-colors ${className}`}
        aria-label="Instalar o app Musa Privé"
      >
        <Download size={15} />
        <span className="hidden sm:inline">INSTALAR APP</span>
      </button>
      {help}
    </>
  );
}

/** 2) Banner principal (primeira tela), ao lado dos botões de ação. */
export function InstallAppHeroButton() {
  const { available, install, help } = useInstallApp();
  if (!available) return null;
  return (
    <>
      <button
        onClick={install}
        className="w-full sm:w-auto px-9 py-4 bg-musa-gold/10 border-2 border-musa-gold/60 text-musa-gold rounded-full font-black text-base hover:bg-musa-gold hover:text-black hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2"
      >
        <Smartphone size={18} /> Instalar o app
      </button>
      {help}
    </>
  );
}

const BANNER_KEY = 'musa.installBanner.dismissedAt';
const BANNER_SNOOZE_MS = 3 * 86_400_000; // volta a aparecer depois de 3 dias

/** 3) Faixa flutuante no celular (acima do menu de baixo), com botão de fechar. */
export function InstallAppBanner() {
  const { available, install, help } = useInstallApp();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let dismissedAt = 0;
    try { dismissedAt = Number(localStorage.getItem(BANNER_KEY) || 0); } catch { /* navegação privada */ }
    if (Date.now() - dismissedAt < BANNER_SNOOZE_MS) return;
    const timer = window.setTimeout(() => setVisible(true), 4000);
    return () => window.clearTimeout(timer);
  }, []);

  const close = () => {
    setVisible(false);
    try { localStorage.setItem(BANNER_KEY, String(Date.now())); } catch { /* ok */ }
  };

  if (!available || !visible) return help;
  return (
    <>
      <div className="lg:hidden fixed inset-x-3 bottom-20 z-50 glass rounded-2xl border border-musa-gold/30 p-3 flex items-center gap-3 shadow-2xl shadow-black" role="region" aria-label="Instalar o app">
        <img src="/favicon-192.png" alt="" width={40} height={40} className="h-10 w-10 rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black text-white">Musa Privé no seu celular</p>
          <p className="text-[11px] text-gray-400">Abra em 1 toque, direto da tela inicial.</p>
        </div>
        <button onClick={install} className="shrink-0 px-4 py-2 rounded-full bg-gold text-black text-xs font-black tracking-wider">INSTALAR</button>
        <button onClick={close} aria-label="Fechar" className="shrink-0 p-1 text-gray-400 hover:text-white"><X size={16} /></button>
      </div>
      {help}
    </>
  );
}
