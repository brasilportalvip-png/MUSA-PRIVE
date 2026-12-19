import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';

const KEY = 'musa_18_ok';

/** Aviso na entrada: o site tem conteúdo adulto (fotos explícitas). Só maiores de 18 anos. */
export default function AgeGate() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let ok = false;
    try { ok = localStorage.getItem(KEY) === '1'; } catch { /* navegador sem armazenamento */ }
    // Testes automáticos do navegador (Playwright) seguem direto
    if (!ok && !(navigator as any).webdriver) setOpen(true);
  }, []);
  if (!open) return null;
  const accept = () => {
    try { localStorage.setItem(KEY, '1'); } catch { /* ignora */ }
    setOpen(false);
  };
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="agegate-title" className="fixed inset-0 z-[200] grid place-items-center bg-black/95 backdrop-blur-md p-6">
      <div className="max-w-md w-full text-center rounded-3xl border border-musa-gold/30 bg-musa-dark p-8 shadow-[0_0_60px_rgba(212,175,55,0.2)]">
        <ShieldCheck className="mx-auto mb-4 text-musa-gold" size={40} />
        <h2 id="agegate-title" className="text-2xl font-black mb-3">Conteúdo adulto</h2>
        <p className="text-sm text-gray-300 mb-6">Este site tem fotos e conteúdo para maiores de 18 anos. Ao entrar, você confirma que tem 18 anos ou mais e que esse conteúdo é permitido onde você está.</p>
        <div className="flex flex-col gap-3">
          <button type="button" onClick={accept} className="py-3 rounded-full bg-gold text-black font-black">Tenho 18 anos ou mais — Entrar</button>
          <a href="https://www.google.com" className="py-3 rounded-full border border-white/15 text-gray-300 font-bold">Sair</a>
        </div>
      </div>
    </div>
  );
}
