import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import Logo from './Logo';

/** Aviso de conteúdo adulto (+18) e de cookies — exigência legal e boa prática para o Google. */
export default function AgeGate() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem('mp_age_ok') !== '1') setShow(true);
    } catch {
      setShow(true);
    }
  }, []);
  const accept = () => {
    try { localStorage.setItem('mp_age_ok', '1'); } catch { /* ignora */ }
    setShow(false);
  };
  return (
    <AnimatePresence>
      {show && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[200] grid place-items-center p-4 bg-black/90 backdrop-blur-xl" role="dialog" aria-modal="true" aria-labelledby="age-title">
          <motion.div initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 240, damping: 24 }}
            className="w-full max-w-md glass rounded-[2rem] p-8 text-center frame-gold">
            <Logo size="lg" className="mx-auto mb-4" />
            <h2 id="age-title" className="text-2xl font-bold mb-2">Conteúdo para maiores de 18 anos</h2>
            <p className="text-sm text-gray-300 mb-6 leading-relaxed">
              Este site contém anúncios de acompanhantes adultas. Ao entrar, você confirma ter <strong>18 anos ou mais</strong> e
              concorda com os <a href="/termos-de-uso" className="text-musa-gold underline">Termos de Uso</a> e o uso de cookies essenciais
              (<a href="/politica-de-cookies" className="text-musa-gold underline">saiba mais</a>).
            </p>
            <div className="grid gap-3">
              <button onClick={accept} className="w-full py-4 rounded-2xl gradient-pink font-black uppercase tracking-widest text-sm hover:brightness-110 active:scale-95 transition-all shadow-xl shadow-musa-red/30">
                Tenho 18 anos ou mais — Entrar
              </button>
              <a href="https://www.google.com" className="w-full py-3 rounded-2xl border border-white/10 text-sm text-gray-400 hover:text-white">Sou menor de idade — Sair</a>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
