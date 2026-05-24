import { motion } from 'motion/react';
import { Sparkles, Flame, Camera, MapPin, Users, Heart } from 'lucide-react';

const CATEGORIES = [
  { id: 'all', icon: Users, name: "Todas", color: "text-gray-400" },
  { id: 'hot', icon: Flame, name: "Mais Quentes", color: "text-orange-500" },
  { id: 'vip', icon: Sparkles, name: "Vips", color: "text-amber-400" },
  { id: 'verified', icon: Camera, name: "Verificadas", color: "text-musa-pink" },
  { id: 'near', icon: MapPin, name: "Perto de Mim", color: "text-blue-400" },
];

interface CategoryBarProps {
  activeCategory: string;
  onCategoryChange: (id: string) => void;
}

export default function CategoryBar({ activeCategory, onCategoryChange }: CategoryBarProps) {
  return (
    <div className="bg-musa-black/40 backdrop-blur-xl border-y border-white/5 py-6">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between sm:justify-center gap-4 sm:gap-8 overflow-x-auto pb-4 scrollbar-hide">
          {CATEGORIES.map((cat) => (
            <motion.button
              key={cat.id}
              whileHover={{ y: -4, scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => onCategoryChange(cat.id)}
              className={`flex flex-col items-center gap-3 min-w-[110px] group transition-all ${activeCategory === cat.id ? 'opacity-100' : 'opacity-80 hover:opacity-100'}`}
            >
              <div className={`w-16 h-16 rounded-2xl bg-musa-zinc border-2 flex items-center justify-center transition-all ${
                activeCategory === cat.id 
                  ? 'border-musa-pink shadow-xl shadow-musa-pink/30 scale-110' 
                  : 'border-white/10 group-hover:border-musa-pink group-hover:shadow-lg group-hover:shadow-musa-pink/10'
              }`}>
                <cat.icon size={28} className={`${cat.color} group-hover:scale-110 transition-transform`} />
              </div>
              <span className={`text-[11px] uppercase font-bold tracking-[0.15em] transition-colors ${
                activeCategory === cat.id ? 'text-musa-pink' : 'text-gray-300 group-hover:text-white'
              }`}>
                {cat.name}
              </span>
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}
