import { motion, AnimatePresence } from 'motion/react';
import { ShieldCheck, Zap, MapPin, Search, SlidersHorizontal, BadgeCheck, Lock, Sparkles, ArrowRight, Crown } from 'lucide-react';
import { useState } from 'react';
import { InstallAppHeroButton } from './InstallAppButton';
import { CITIES } from '../../shared/cities';

export interface AdvancedFilters {
  neighborhood: string;
  minAge: string;
  maxAge: string;
  minPrice: string;
  maxPrice: string;
}

interface HeroProps {
  onSearch: (value: string) => void;
  onCityChange: (slug: string) => void;
  city: string;
  detectedCity?: { slug: string; name: string } | null;
  onAnuncieAgora: () => void;
  onAdvancedSearch: (filters: AdvancedFilters | null) => void;
  /** Quantas musas estão online; null quando não há nenhuma (o selo não aparece). */
  aviso: string | null;
}

const EMPTY: AdvancedFilters = { neighborhood: '', minAge: '', maxAge: '', minPrice: '', maxPrice: '' };

export default function Hero({ onSearch, onCityChange, city, detectedCity, onAnuncieAgora, onAdvancedSearch, aviso }: HeroProps) {
  const [q, setQ] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [filters, setFilters] = useState<AdvancedFilters>(EMPTY);

  const go = () => {
    onSearch(q.trim());
    if (showAdvanced) onAdvancedSearch(filters);
    document.getElementById('vitrine')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      {/* Banner principal */}
      <section aria-label="Destaque Musa Privé" className="relative px-3 md:px-6 lg:px-8 pt-4 md:pt-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
          className="relative max-w-7xl mx-auto overflow-hidden rounded-[1.6rem] md:rounded-[2.2rem] border border-musa-gold/25 shadow-[0_30px_120px_-20px_rgba(224,16,47,0.45)] group"
        >
          <picture>
            <source media="(max-width: 768px)" srcSet="/brand/hero-768.webp" type="image/webp" />
            <source srcSet="/brand/hero.webp" type="image/webp" />
            <img
              src="/brand/hero.jpg"
              alt="Musa Privé — acompanhantes de luxo verificadas: venha viver uma experiência inesquecível"
              width={1536}
              height={1024}
              fetchPriority="high"
              className="w-full h-auto block transition-transform duration-[2500ms] group-hover:scale-[1.03]"
            />
          </picture>
          {/* brilho que atravessa o banner */}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(110deg,transparent_35%,rgba(255,240,200,0.18)_50%,transparent_65%)] bg-[length:250%_100%] animate-shimmer" />
          {/* área clicável sobre o botão "ENTRE E DESCUBRA" da arte */}
          <button
            onClick={() => document.getElementById('vitrine')?.scrollIntoView({ behavior: 'smooth' })}
            aria-label="Entre e descubra as acompanhantes"
            className="absolute left-[62.4%] top-[90%] -translate-x-1/2 -translate-y-1/2 w-[20%] h-[6.5%] rounded-full hover:shadow-[0_0_40px_rgba(255,30,60,0.9)] transition-shadow"
          />
          {aviso && <div className="absolute top-3 left-3 md:top-5 md:left-5 flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur border border-emerald-400/30 text-[10px] md:text-xs font-bold text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            {aviso}
          </div>}
        </motion.div>
      </section>

      <section className="relative pt-12 md:pt-16 pb-10 overflow-hidden">
        <div className="absolute -top-10 right-0 w-[520px] h-[520px] bg-musa-red/10 rounded-full blur-[130px] -z-10" />
        <div className="absolute bottom-0 left-0 w-[340px] h-[340px] bg-musa-gold/10 rounded-full blur-[110px] -z-10" />

        <div className="max-w-6xl mx-auto px-4 text-center">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-musa-gold/10 border border-musa-gold/30 text-musa-gold text-[11px] font-black uppercase tracking-[0.2em] mb-6">
            <Crown size={14} /> Plataforma premium • perfis verificados
          </motion.div>

          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.1 }}
            className="text-4xl sm:text-5xl md:text-7xl font-bold leading-[1.02] tracking-tight mb-6 text-balance">
            Acompanhantes de luxo <span className="gradient-gold font-serif italic">verificadas</span>
            <br className="hidden md:block" /> perto de você
          </motion.h1>

          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.2 }}
            className="max-w-2xl mx-auto text-base md:text-lg text-gray-300 mb-10">
            Encontre a sua musa em segundos. Fotos reais, contato direto pelo WhatsApp e total discrição —
            tudo em um ambiente seguro, elegante e feito para quem exige o melhor.
          </motion.p>

          {/* Busca */}
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, delay: 0.3 }}
            className="max-w-3xl mx-auto mb-6 relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-musa-red via-musa-gold to-musa-pink rounded-[2rem] blur opacity-30 group-hover:opacity-60 transition duration-700" />
            <div className="relative flex flex-col md:flex-row items-stretch glass rounded-[1.6rem] md:rounded-full p-2 gap-2 md:gap-0 shadow-2xl">
              <label className="flex items-center gap-2 px-5 h-14 md:border-r border-white/10 md:w-64">
                <MapPin size={20} className="text-musa-red shrink-0" />
                <span className="sr-only">Cidade</span>
                <select value={city} onChange={(e) => onCityChange(e.target.value)}
                  className="bg-transparent text-sm font-bold text-white focus:outline-none cursor-pointer w-full">
                  <option value="all" className="bg-musa-dark">Todas as cidades</option>
                  {CITIES.map((c) => <option key={c.slug} value={c.slug} className="bg-musa-dark">{c.name} - {c.uf}</option>)}
                </select>
              </label>
              <label className="flex-1 flex items-center gap-3 px-5 h-14">
                <Search size={20} className="text-musa-gold shrink-0" />
                <span className="sr-only">Buscar</span>
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()}
                  placeholder="Nome, bairro ou estilo..." className="bg-transparent w-full text-sm font-semibold text-white placeholder:text-gray-500 focus:outline-none" />
              </label>
              <button onClick={go} className="h-14 md:h-auto md:w-40 gradient-pink rounded-2xl md:rounded-full font-black text-sm tracking-widest hover:brightness-110 active:scale-95 transition-all shadow-xl shadow-musa-red/30 flex items-center justify-center gap-2">
                <Search size={17} strokeWidth={3} /> BUSCAR
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
              <button onClick={() => setShowAdvanced((v) => !v)} className="text-[11px] font-bold uppercase tracking-widest text-gray-300 hover:text-white flex items-center gap-2 bg-white/5 px-4 py-2 rounded-full border border-white/10">
                <SlidersHorizontal size={13} /> {showAdvanced ? 'Fechar filtros' : 'Filtros (bairro, idade, valor)'}
              </button>
              {detectedCity && city === 'all' && (
                <button onClick={() => onCityChange(detectedCity.slug)} className="text-[11px] font-bold uppercase tracking-widest text-musa-gold flex items-center gap-2 bg-musa-gold/10 px-4 py-2 rounded-full border border-musa-gold/30 hover:bg-musa-gold/20">
                  <MapPin size={13} /> Ver musas em {detectedCity.name}
                </button>
              )}
            </div>

            <AnimatePresence>
              {showAdvanced && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <div className="mt-5 p-6 glass rounded-3xl grid grid-cols-2 md:grid-cols-5 gap-3 text-left">
                    <Field label="Bairro" className="col-span-2 md:col-span-1">
                      <input value={filters.neighborhood} onChange={(e) => setFilters({ ...filters, neighborhood: e.target.value })} placeholder="Qualquer" className={inp} />
                    </Field>
                    <Field label="Idade mín."><input type="number" min={18} value={filters.minAge} onChange={(e) => setFilters({ ...filters, minAge: e.target.value })} placeholder="18" className={inp} /></Field>
                    <Field label="Idade máx."><input type="number" min={18} value={filters.maxAge} onChange={(e) => setFilters({ ...filters, maxAge: e.target.value })} placeholder="60" className={inp} /></Field>
                    <Field label="Valor mín. R$"><input type="number" min={0} value={filters.minPrice} onChange={(e) => setFilters({ ...filters, minPrice: e.target.value })} className={inp} /></Field>
                    <Field label="Valor máx. R$"><input type="number" min={0} value={filters.maxPrice} onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })} className={inp} /></Field>
                    <div className="col-span-2 md:col-span-5 flex justify-end gap-3 pt-2">
                      <button onClick={() => { setFilters(EMPTY); onAdvancedSearch(null); }} className="px-5 py-2 text-xs font-bold uppercase tracking-widest text-gray-400 hover:text-white">Limpar</button>
                      <button onClick={go} className="bg-gold text-black px-7 py-2.5 rounded-full font-black uppercase text-xs tracking-widest hover:scale-105 transition-transform">Aplicar filtros</button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* CTAs */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.4 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-8">
            <button onClick={() => document.getElementById('vitrine')?.scrollIntoView({ behavior: 'smooth' })}
              className="w-full sm:w-auto px-9 py-4 bg-white text-black rounded-full font-black text-base hover:shadow-2xl hover:shadow-white/20 hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2 group">
              Ver as musas <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </button>
            <button onClick={onAnuncieAgora}
              className="w-full sm:w-auto px-9 py-4 border-2 border-musa-gold text-musa-gold rounded-full font-black text-base hover:bg-musa-gold hover:text-black hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2">
              <Zap size={18} fill="currentColor" /> Anunciar grátis por 45 dias
            </button>
            <InstallAppHeroButton />
          </motion.div>

          {/* Selos de confiança */}
          <ul className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-3 max-w-4xl mx-auto text-left">
            {[
              { icon: BadgeCheck, t: 'Perfis verificados', d: 'Moderação humana diária' },
              { icon: Lock, t: '100% discreto', d: 'Conexão criptografada (HTTPS)' },
              { icon: ShieldCheck, t: 'Somente maiores', d: 'Tolerância zero a abusos' },
              { icon: Sparkles, t: 'Contato direto', d: 'WhatsApp, sem intermediários' },
            ].map((x, i) => (
              <motion.li key={x.t} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}
                className="glass rounded-2xl p-4 flex items-start gap-3">
                <x.icon className="text-musa-gold shrink-0 mt-0.5" size={20} />
                <div>
                  <p className="text-sm font-bold text-white">{x.t}</p>
                  <p className="text-[11px] text-gray-400">{x.d}</p>
                </div>
              </motion.li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

const inp = 'w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-musa-gold transition-colors';

function Field({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`space-y-1 block ${className}`}>
      <span className="text-[10px] uppercase font-black tracking-widest text-gray-500 ml-1">{label}</span>
      {children}
    </label>
  );
}
