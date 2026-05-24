import React from 'react';
import { MapPin, Heart, ExternalLink, Crown, Zap, Gem, Sparkles, Video } from 'lucide-react';
import { motion } from 'motion/react';
import { AdPlan } from '../constants';

interface ProfileCardProps {
  name: string;
  age: number;
  location: string;
  neighborhood?: string;
  street?: string;
  image: string;
  price: string;
  isVip?: boolean;
  online?: boolean;
  planType?: string;
  certifiedByAI?: boolean;
  hasVideos?: boolean;
}

const ProfileCard: React.FC<ProfileCardProps> = ({ 
  name, 
  age, 
  location, 
  neighborhood,
  street,
  image, 
  price, 
  isVip = false, 
  online = true,
  planType = AdPlan.FREE,
  certifiedByAI = false,
  hasVideos = false
}) => {
  const getPlanStyles = () => {
    switch (planType) {
      case AdPlan.DIAMANTE_PLUS:
        return {
          border: 'border-musa-gold shadow-[0_0_25px_rgba(212,175,55,0.3)] hover:shadow-[0_0_50px_rgba(212,175,55,0.5)]',
          badge: 'bg-musa-gold text-black',
          badgeText: 'Diamante Plus',
          icon: Crown,
          iconColor: 'text-musa-gold'
        };
      case AdPlan.DIAMANTE:
        return {
          border: 'border-musa-pink shadow-[0_0_20px_rgba(255,20,147,0.2)] hover:shadow-[0_0_40px_rgba(255,20,147,0.4)]',
          badge: 'bg-musa-pink text-white',
          badgeText: 'Vip Diamante',
          icon: Gem,
          iconColor: 'text-musa-pink'
        };
      case AdPlan.TURBO:
        return {
          border: 'border-orange-500 shadow-[0_0_15px_rgba(249,115,22,0.15)] hover:shadow-[0_0_30px_rgba(249,115,22,0.3)]',
          badge: 'bg-orange-600 text-white',
          badgeText: 'VIP Turbo',
          icon: Zap,
          iconColor: 'text-orange-500'
        };
      default:
        return {
          border: 'border-white/5 shadow-black/50 hover:border-musa-pink/30',
          badge: 'hidden',
          badgeText: '',
          iconColor: 'text-gray-400'
        };
    }
  };

  const styles = getPlanStyles();

  return (
    <div 
      className={`group relative bg-musa-dark rounded-xl overflow-hidden transition-all duration-500 shadow-2xl ${styles.border} hover:scale-[1.02]`}
    >
      {planType !== AdPlan.FREE && (
        <>
          <div className={`absolute top-0 right-4 -translate-y-1/2 ${styles.badge} text-[10px] font-bold px-3 py-1 rounded-sm uppercase tracking-widest z-20 shadow-lg`}>
            {styles.badgeText}
          </div>
          <div className={`absolute inset-0 bg-gradient-to-tr ${planType === AdPlan.DIAMANTE_PLUS ? 'from-musa-gold/10' : 'from-musa-pink/10'} via-transparent to-transparent pointer-events-none group-hover:opacity-100 transition-opacity`} />
          <motion.div 
            className="absolute inset-0 overflow-hidden pointer-events-none"
            initial={false}
          >
            <div className="absolute top-0 -left-full w-full h-full bg-gradient-to-r from-transparent via-white/10 to-transparent skew-x-[-20deg] group-hover:left-[200%] transition-all duration-1000 ease-in-out" />
          </motion.div>
        </>
      )}
      
      {/* Image Container */}
      <div className="aspect-[4/5] relative overflow-hidden bg-musa-zinc">
        <img 
          src={image || `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'Musa')}&background=1A1A1A&color=FF1493&size=512`} 
          alt={name} 
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 group-hover:opacity-100"
          referrerPolicy="no-referrer"
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            // Prevent infinite loop
            if (target.src.includes('placehold.co')) return;
            
            if (target.src.includes('ui-avatars.com')) {
              target.src = `https://placehold.co/400x500/1A1A1A/FF1493?text=${encodeURIComponent(name || 'Erro')}`;
            } else {
              target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'Musa')}&background=1A1A1A&color=FF1493&size=512`;
            }
          }}
        />
        
        {/* Heart Overlay */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-20 transition-opacity pointer-events-none">
          <Heart size={80} className="text-musa-pink fill-musa-pink" />
        </div>

        {hasVideos && (
          <div className="absolute bottom-4 right-4 bg-musa-pink p-2 rounded-full text-white shadow-lg animate-bounce">
            <Video size={16} />
          </div>
        )}

        <div className="absolute top-4 left-4">
          <button 
            onClick={(e) => {
              e.stopPropagation();
              alert("Adicionado aos favoritos!");
            }}
            className="p-2 rounded-full bg-black/40 backdrop-blur-md text-white hover:text-musa-pink transition-colors active:scale-110"
          >
            <Heart size={16} />
          </button>
        </div>
      </div>

      {/* Info Area */}
      <div className="p-4 bg-musa-dark">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h3 className="font-bold text-sm text-white group-hover:text-musa-pink transition-colors flex items-center gap-2">
              {name}, {age}
            </h3>
            <p className="text-[10px] text-gray-300 flex flex-col gap-0.5 font-medium leading-none mt-1">
              <span className="flex items-center gap-1">
                <MapPin size={10} className="text-musa-pink shadow-sm" />
                {location}
              </span>
              {neighborhood && (
                <span className="ml-3.5 text-musa-gold font-bold">
                  {neighborhood}{street ? `, ${street}` : ''}
                </span>
              )}
            </p>
          </div>
          {online ? (
            <span className="text-green-400 text-[10px] flex items-center gap-1 font-bold animate-pulse">
              <div className="w-1.5 h-1.5 rounded-full bg-green-400 shadow-[0_0_5px_rgba(74,222,128,0.5)]" />
              Online
            </span>
          ) : (
            <span className="text-gray-400 text-[10px] uppercase font-bold">15 min atrás</span>
          )}
        </div>

        <div className="flex justify-between items-center">
          <span className={`font-black text-sm tracking-tight ${isVip ? 'text-musa-yellow drop-shadow-sm' : 'text-white'}`}>
            {price}/h
          </span>
          <div className="flex items-center gap-2">
            <div className={`px-4 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all flex items-center gap-2 border-2 ${
              isVip 
                ? 'bg-musa-pink/20 border-musa-pink text-musa-pink group-hover:bg-musa-pink group-hover:text-white shadow-lg shadow-musa-pink/10' 
                : 'bg-white/5 border-white/10 text-gray-200 group-hover:border-musa-pink group-hover:text-musa-pink group-hover:bg-musa-pink/5'
            }`}>
              Ver Perfil
              <ExternalLink size={11} strokeWidth={3} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileCard;
