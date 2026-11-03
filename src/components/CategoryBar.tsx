import { motion } from 'motion/react';
import { Users, Crown, Gem, BadgeCheck, Video, Sparkles, Zap, Navigation } from 'lucide-react';

export const CATEGORIES = [
  { id: 'all', icon: Users, name: 'Todas', color: 'text-gray-300' },
  { id: 'disponiveis', icon: Zap, name: 'Disponível agora', color: 'text-emerald-400' },
  { id: 'perto', icon: Navigation, name: 'Perto de mim', color: 'text-sky-400' },
  { id: 'elite', icon: Crown, name: 'Elite', color: 'text-musa-gold' },
  { id: 'vip', icon: Gem, name: 'VIP', color: 'text-musa-pink' },
  { id: 'verified', icon: BadgeCheck, name: 'Verificadas', color: 'text-emerald-400' },
  { id: 'videos', icon: Video, name: 'Com vídeo', color: 'text-musa-red' },
  { id: 'new', icon: Sparkles, name: 'Novas musas', color: 'text-orange-400' },
];

export default function CategoryBar({ activeCategory, onCategoryChange }: { activeCategory: string; onCategoryChange: (id: string) => void }) {
  return (
    <div className="border-y border-white/5 bg-black/30 backdrop-blur-xl py-5">
      <div className="max-w-6xl mx-auto px-4 flex items-center justify-start md:justify-center gap-3 md:gap-6 overflow-x-auto scrollbar-hide">
        {CATEGORIES.map((cat) => {
          const active = activeCategory === cat.id;
          return (
            <motion.button key={cat.id} whileHover={{ y: -3 }} whileTap={{ scale: 0.95 }} onClick={() => onCategoryChange(cat.id)}
              className="flex flex-col items-center gap-2 min-w-[78px]" aria-pressed={active}>
              <span className={`w-14 h-14 rounded-2xl grid place-items-center border-2 transition-all ${active ? 'border-musa-gold bg-musa-gold/10 shadow-lg shadow-musa-gold/30' : 'border-white/10 bg-musa-zinc hover:border-musa-gold/50'}`}>
                <cat.icon size={24} className={cat.color} />
              </span>
              <span className={`text-[10px] uppercase font-black tracking-[0.15em] ${active ? 'text-musa-gold' : 'text-gray-300'}`}>{cat.name}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
