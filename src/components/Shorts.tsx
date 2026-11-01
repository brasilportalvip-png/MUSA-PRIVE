import { useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import { Play, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { PublicProfile, profileImage } from './ProfileCard';

/** Musa Shorts — vídeos curtos dos perfis ativos (apenas perfis dentro do prazo). */
export default function Shorts({ profiles, onOpen }: { profiles: PublicProfile[]; onOpen: (p: PublicProfile) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const shorts = useMemo(
    () => profiles.filter((p) => p.videos?.length).flatMap((p) => (p.videos || []).slice(0, 2).map((v, i) => ({ key: `${p.id}-${i}`, video: v, profile: p }))).slice(0, 20),
    [profiles],
  );
  if (!shorts.length) return null;
  const scroll = (d: number) => row.current?.scrollBy({ left: d * 320, behavior: 'smooth' });

  return (
    <section id="shorts-section" className="px-4 md:px-8 py-12 scroll-mt-24" aria-labelledby="shorts-title">
      <div className="flex items-center justify-between mb-7">
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-9 bg-gradient-to-b from-musa-red to-musa-gold rounded-full" />
          <h2 id="shorts-title" className="text-3xl font-bold font-serif">Musa <span className="gradient-gold">Shorts</span></h2>
        </div>
        <div className="hidden md:flex gap-2">
          <button onClick={() => scroll(-1)} aria-label="Anterior" className="p-2.5 rounded-full border border-white/10 hover:border-musa-gold"><ChevronLeft size={18} /></button>
          <button onClick={() => scroll(1)} aria-label="Próximo" className="p-2.5 rounded-full border border-white/10 hover:border-musa-gold"><ChevronRight size={18} /></button>
        </div>
      </div>
      <div ref={row} className="flex gap-5 overflow-x-auto pb-4 pt-2 scrollbar-hide snap-x snap-mandatory">
        {shorts.map(({ key, video, profile }) => (
          <motion.button key={key} whileHover={{ y: -6 }} onClick={() => onOpen(profile)}
            className="relative snap-start min-w-[220px] md:min-w-[260px] h-[400px] md:h-[460px] rounded-[1.8rem] overflow-hidden bg-musa-dark border border-white/10 hover:border-musa-gold/50 shadow-2xl group text-left">
            <video src={video} poster={profileImage(profile)} className="w-full h-full object-cover" muted loop playsInline preload="none"
              onMouseEnter={(e) => e.currentTarget.play().catch(() => {})} onMouseLeave={(e) => e.currentTarget.pause()} />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
            <span className="absolute top-4 right-4 w-11 h-11 rounded-full bg-black/50 backdrop-blur grid place-items-center group-hover:scale-110 transition-transform"><Play size={18} fill="currentColor" /></span>
            <div className="absolute bottom-6 left-5 right-5 flex items-center gap-3">
              <img src={profileImage(profile)} alt="" className="w-11 h-11 rounded-full border-2 border-musa-gold object-cover" loading="lazy" />
              <div>
                <p className="font-bold text-white leading-tight">{profile.name}</p>
                <p className="text-[11px] text-gray-300 flex items-center gap-1"><Eye size={11} /> {profile.stats?.views ? `${profile.stats.views} visualizações` : profile.city || profile.location}</p>
              </div>
            </div>
          </motion.button>
        ))}
      </div>
    </section>
  );
}
