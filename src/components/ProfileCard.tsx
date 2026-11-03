import { MapPin, Heart, Crown, Zap, Gem, Video, BadgeCheck, Eye } from 'lucide-react';
import { normalizePlanId, PlanId } from '../constants';
import { isAvailableNow, activeStop } from '../../shared/tour';

export interface PublicProfile {
  id: string;
  name: string;
  age: number;
  location: string;
  city?: string;
  uf?: string;
  neighborhood?: string;
  image?: string;
  images?: string[];
  videos?: string[];
  price?: string;
  planId?: PlanId | string;
  planType?: string;
  verified?: boolean;
  online?: boolean;
  description?: string;
  tags?: string[];
  services?: string[];
  phone?: string;
  instagram?: string;
  slug?: string;
  citySlug?: string;
  stats?: { views?: number; contacts?: number };
  demo?: boolean;
  [k: string]: any;
}

const STYLES: Record<PlanId, { wrap: string; badge: string; label: string; icon: any; ring: string }> = {
  elite_seo: { wrap: 'frame-gold shadow-[0_0_40px_rgba(212,175,55,0.25)]', badge: 'bg-gold text-black', label: 'Elite', icon: Crown, ring: 'ring-musa-gold/60' },
  vip: { wrap: 'border border-musa-pink/60 shadow-[0_0_28px_rgba(255,20,147,0.2)]', badge: 'bg-musa-pink text-white', label: 'VIP', icon: Gem, ring: 'ring-musa-pink/50' },
  turbo: { wrap: 'border border-orange-500/60 shadow-[0_0_22px_rgba(249,115,22,0.18)]', badge: 'bg-orange-600 text-white', label: 'Turbo', icon: Zap, ring: 'ring-orange-500/40' },
  free: { wrap: 'border border-white/10', badge: '', label: '', icon: null, ring: 'ring-white/10' },
};

export function profileImage(p: PublicProfile) {
  return p.image || p.images?.[0] || `https://ui-avatars.com/api/?name=${encodeURIComponent(p.name || 'Musa')}&background=1A1A1A&color=D4AF37&size=512`;
}

export default function ProfileCard({ profile, isFavorite, onToggleFavorite, onOpen, priority = false }: {
  profile: PublicProfile;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onOpen: () => void;
  priority?: boolean;
}) {
  const plan = normalizePlanId(profile.planId || profile.planType);
  const s = STYLES[plan];
  const Icon = s.icon;
  const city = profile.city ? `${profile.city}${profile.uf ? ' - ' + profile.uf : ''}` : profile.location;
  const href = `/perfil/${profile.slug ? profile.slug + '-' : ''}${profile.id}`;
  const now = Date.now();
  const available = isAvailableNow(profile as any, now);
  const stop = activeStop(profile as any, now);
  const touring = stop && stop.citySlug !== profile.citySlug ? stop : null;

  return (
    <article className={`group relative rounded-2xl bg-musa-dark overflow-visible transition-all duration-500 hover:-translate-y-1.5 ${s.wrap}`}>
      <a href={href} onClick={(e) => { e.preventDefault(); onOpen(); }} className="block rounded-2xl overflow-hidden" aria-label={`Ver perfil de ${profile.name}, acompanhante em ${city}`}>
        <div className="aspect-[4/5] relative overflow-hidden bg-musa-zinc">
          <img
            src={profileImage(profile)}
            alt={`${profile.name}, ${profile.age} anos, acompanhante em ${city}`}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-transform duration-[1200ms] group-hover:scale-110"
            onError={(e) => {
              const t = e.currentTarget;
              if (!t.src.includes('ui-avatars')) t.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(profile.name || 'Musa')}&background=1A1A1A&color=D4AF37&size=512`;
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/10 to-transparent" />
          {plan !== 'free' && (
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              <div className="absolute top-0 -left-full w-1/2 h-full bg-gradient-to-r from-transparent via-white/15 to-transparent skew-x-[-20deg] group-hover:left-[160%] transition-all duration-1000" />
            </div>
          )}

          <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1.5">
              {Icon && (
                <span className={`inline-flex items-center gap-1 ${s.badge} text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest shadow-lg`}>
                  <Icon size={11} /> {s.label}
                </span>
              )}
              {profile.verified && (
                <span className="inline-flex items-center gap-1 bg-emerald-500/90 text-white text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest">
                  <BadgeCheck size={11} /> Verificada
                </span>
              )}
              {available && (
                <span className="inline-flex items-center gap-1 bg-emerald-400 text-black text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest shadow-lg shadow-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-black animate-pulse" /> Disponível agora
                </span>
              )}
              {touring && (
                <span className="inline-flex items-center gap-1 bg-violet-600 text-white text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest">
                  <MapPin size={11} /> Em turnê: {touring.city}
                </span>
              )}
            </div>
            <button
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggleFavorite(); }}
              aria-label={isFavorite ? 'Remover das favoritas' : 'Adicionar às favoritas'}
              className={`p-2 rounded-full backdrop-blur-md transition-all active:scale-125 ${isFavorite ? 'bg-musa-pink text-white' : 'bg-black/50 text-white hover:text-musa-pink'}`}
            >
              <Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
          </div>

          {profile.videos && profile.videos.length > 0 && (
            <span className="absolute top-14 right-3 bg-musa-red p-2 rounded-full text-white shadow-lg animate-float"><Video size={14} /></span>
          )}

          <div className="absolute bottom-0 inset-x-0 p-4">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-bold text-lg leading-tight text-white drop-shadow">{profile.name}<span className="text-gray-300 font-medium">, {profile.age}</span></h3>
              {profile.online !== false && <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)] animate-pulse" title="Online" />}
            </div>
            <p className="text-[11px] text-gray-300 flex items-center gap-1 truncate">
              <MapPin size={11} className="text-musa-red shrink-0" />
              {touring ? `Em ${touring.city} - ${touring.uf} até ${touring.to.slice(8, 10)}/${touring.to.slice(5, 7)}` : <>{profile.neighborhood ? `${profile.neighborhood} • ` : ''}{city}</>}
            </p>
            <div className="mt-3 flex items-center justify-between">
              <span className={`font-black text-sm ${plan === 'free' ? 'text-white' : 'text-musa-yellow'}`}>{profile.price || 'Consultar'}</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-full border border-white/20 bg-white/5 group-hover:bg-musa-gold group-hover:text-black group-hover:border-musa-gold transition-colors">
                <Eye size={11} /> Ver perfil
              </span>
            </div>
          </div>
          {profile.demo && <span className="absolute bottom-24 left-3 text-[9px] uppercase font-bold tracking-widest bg-black/70 px-2 py-0.5 rounded">Perfil demonstrativo</span>}
        </div>
      </a>
    </article>
  );
}
