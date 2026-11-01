import { useState } from 'react';
import { motion } from 'motion/react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, FreeMode, Navigation, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import { Crown, Gem, Zap, Sparkles, ChevronDown, ArrowRight } from 'lucide-react';
import ProfileCard, { PublicProfile } from './ProfileCard';
import { PLANS, PlanId } from '../constants';

const THEME: Record<PlanId, { icon: any; title: string; subtitle: string; accent: string; line: string; cta: string }> = {
  elite_seo: { icon: Crown, title: 'Elite SEO', subtitle: 'As musas mais exclusivas da plataforma', accent: 'gradient-gold', line: 'from-musa-gold via-yellow-200 to-transparent', cta: 'Quero ser Elite' },
  vip: { icon: Gem, title: 'VIP', subtitle: 'Perfis com selo de confiança', accent: 'text-musa-pink', line: 'from-musa-pink to-transparent', cta: 'Quero ser VIP' },
  turbo: { icon: Zap, title: 'Turbo', subtitle: 'Destaque acelerado nas buscas', accent: 'text-orange-400', line: 'from-orange-500 to-transparent', cta: 'Ativar Turbo' },
  free: { icon: Sparkles, title: 'Novas Musas', subtitle: 'Recém-chegadas na Musa Privé', accent: 'text-white', line: 'from-white/60 to-transparent', cta: 'Anunciar grátis' },
};

interface Props {
  planId: PlanId;
  profiles: PublicProfile[];
  favorites: Set<string>;
  onToggleFavorite: (id: string) => void;
  onOpen: (p: PublicProfile) => void;
  onUpgrade: () => void;
}

/**
 * Vitrine de um plano: carrossel animado + "janelas" (grade lado a lado) com todos os perfis do plano.
 */
export default function PlanShowcase({ planId, profiles, favorites, onToggleFavorite, onOpen, onUpgrade }: Props) {
  const t = THEME[planId];
  const Icon = t.icon;
  const PAGE = planId === 'free' ? 12 : 8;
  const [visible, setVisible] = useState(PAGE);
  if (!profiles.length) return null;

  return (
    <section id={`vitrine-${planId}`} className="mb-20 scroll-mt-28" aria-labelledby={`titulo-${planId}`}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
        <div>
          <div className="flex items-center gap-3">
            <span className={`w-11 h-11 rounded-2xl grid place-items-center ${planId === 'elite_seo' ? 'bg-gold text-black animate-glow' : 'bg-white/5 border border-white/10'}`}>
              <Icon size={22} className={planId === 'elite_seo' ? '' : t.accent} />
            </span>
            <h2 id={`titulo-${planId}`} className={`text-3xl md:text-4xl font-bold font-serif ${t.accent}`}>{t.title}</h2>
            <span className="text-xs font-bold text-gray-400 bg-white/5 px-2.5 py-1 rounded-full">{profiles.length}</span>
          </div>
          <p className="text-gray-400 text-sm mt-2">{t.subtitle}</p>
          <div className={`h-[2px] w-40 mt-3 bg-gradient-to-r ${t.line}`} />
        </div>
        <button onClick={onUpgrade} className="self-start sm:self-auto text-[11px] font-black uppercase tracking-widest text-musa-gold hover:text-white flex items-center gap-1.5">
          {t.cta} <ArrowRight size={14} />
        </button>
      </div>

      {/* Carrossel */}
      <Swiper
        className="musa-swiper"
        modules={[Autoplay, FreeMode, Navigation, Pagination]}
        autoplay={{ delay: planId === 'elite_seo' ? 2800 : 3400, disableOnInteraction: false, pauseOnMouseEnter: true }}
        loop={profiles.length > 8}
        spaceBetween={18}
        slidesPerView={1.3}
        grabCursor
        navigation
        pagination={{ clickable: true, dynamicBullets: true }}
        breakpoints={{ 480: { slidesPerView: 1.8 }, 768: { slidesPerView: 2.6 }, 1024: { slidesPerView: 3.4 }, 1440: { slidesPerView: 4.2 } }}
      >
        {profiles.slice(0, 15).map((p, i) => (
          <SwiperSlide key={`c-${p.id}`} className="pt-3 pb-1">
            <ProfileCard profile={p} priority={planId === 'elite_seo' && i < 3} isFavorite={favorites.has(p.id)} onToggleFavorite={() => onToggleFavorite(p.id)} onOpen={() => onOpen(p)} />
          </SwiperSlide>
        ))}
      </Swiper>

      {/* Janelas lado a lado */}
      <div className="mt-6">
        <p className="text-[10px] uppercase tracking-[0.25em] font-black text-gray-500 mb-4">Todas as musas {PLANS[planId].short}</p>
        <div className={`grid gap-4 md:gap-5 ${planId === 'elite_seo' ? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4' : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5'}`}>
          {profiles.slice(0, visible).map((p, i) => (
            <motion.div key={`g-${p.id}`} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.5, delay: (i % 4) * 0.06 }}>
              <ProfileCard profile={p} isFavorite={favorites.has(p.id)} onToggleFavorite={() => onToggleFavorite(p.id)} onOpen={() => onOpen(p)} />
            </motion.div>
          ))}
        </div>
        {profiles.length > visible && (
          <div className="text-center mt-8">
            <button onClick={() => setVisible((v) => v + PAGE)} className="inline-flex items-center gap-2 px-7 py-3 rounded-full border border-white/15 text-xs font-black uppercase tracking-widest hover:border-musa-gold hover:text-musa-gold transition-colors">
              Ver mais {profiles.length - visible} musas <ChevronDown size={14} />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
