import { User, Heart, LogOut, Crown, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import Logo from './Logo';
import LiveClock from './LiveClock';
import InstallAppButton from './InstallAppButton';
import { SUPPORT_WHATSAPP_LINK } from '../constants';

interface Props {
  onShowPricing: () => void;
  onOpenAuth: () => void;
  onOpenDashboard: () => void;
  onOpenAdmin: () => void;
  onNavigateHome: () => void;
  onShowFavorites: () => void;
  favoritesCount: number;
}

export default function Header({ onShowPricing, onOpenAuth, onOpenDashboard, onOpenAdmin, onNavigateHome, onShowFavorites, favoritesCount }: Props) {
  const { user, isAdmin, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-musa-gold/15 bg-musa-black/70 backdrop-blur-xl">
      <div className="hidden md:flex items-center justify-between px-6 lg:px-8 h-8 text-[11px] border-b border-white/5 bg-black/40">
        <LiveClock />
        <div className="flex items-center gap-5 text-gray-400">
          <span className="flex items-center gap-1.5"><ShieldCheck size={12} className="text-emerald-400" /> Ambiente seguro e criptografado</span>
          <span className="text-musa-gold font-bold">Anuncie grátis por 45 dias</span>
        </div>
      </div>
      <div className="h-16 md:h-20 flex items-center justify-between px-4 md:px-6 lg:px-8 gap-4">
        <div className="flex items-center gap-10">
          <a href="/" onClick={(e) => { e.preventDefault(); onNavigateHome(); }} aria-label="Musa Privé — página inicial" className="hover:opacity-90 transition-opacity">
            <span className="md:hidden"><Logo size="sm" /></span>
            <span className="hidden md:inline lg:hidden"><Logo /></span>
          </a>
          <nav className="hidden lg:flex items-center gap-7" aria-label="Menu principal">
            <a href="/" onClick={(e) => { e.preventDefault(); onNavigateHome(); }} className="text-[13px] font-bold tracking-widest text-white hover:text-musa-gold transition-colors">INÍCIO</a>
            <a href="/acompanhantes" className="text-[13px] font-bold tracking-widest text-gray-300 hover:text-musa-gold transition-colors">CIDADES</a>
            <button onClick={onShowPricing} className="text-[13px] font-bold tracking-widest text-gray-300 hover:text-musa-gold transition-colors">PLANOS</button>
            <a href="/seguranca" className="text-[13px] font-bold tracking-widest text-gray-300 hover:text-musa-gold transition-colors">SEGURANÇA</a>
            <a href={SUPPORT_WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="text-[13px] font-bold tracking-widest text-gray-300 hover:text-musa-gold transition-colors">SUPORTE</a>
          </nav>
        </div>

        <div className="flex items-center gap-2 md:gap-3">
          <InstallAppButton />
          <button onClick={onShowFavorites} className="relative p-2 text-musa-pink hover:scale-110 transition-transform" aria-label="Favoritas">
            <Heart size={20} />
            {favoritesCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-musa-red text-[10px] font-black grid place-items-center">{favoritesCount}</span>
            )}
          </button>
          {isAdmin && (
            <button onClick={onOpenAdmin} className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-full border border-musa-gold/40 text-musa-gold text-xs font-black tracking-widest hover:bg-musa-gold/10">
              <Crown size={14} /> ADMIN
            </button>
          )}
          {user ? (
            <div className="flex items-center gap-2">
              <button onClick={onOpenDashboard} className="flex items-center gap-2 px-3 md:px-4 py-2 rounded-full bg-white/5 border border-white/10 hover:border-musa-gold/50 text-xs font-bold tracking-wider transition-colors">
                <LayoutDashboard size={16} className="text-musa-gold" />
                <span className="hidden sm:inline">MEU PAINEL</span>
              </button>
              <button onClick={logout} className="p-2 text-gray-400 hover:text-white transition-colors" title="Sair" aria-label="Sair">
                <LogOut size={18} />
              </button>
            </div>
          ) : (
            <button onClick={onOpenAuth} className="flex items-center gap-2 gradient-pink hover:brightness-110 active:scale-95 text-white px-5 py-2.5 rounded-full text-sm font-bold transition-all shadow-lg shadow-musa-red/30">
              <User size={16} /> Entrar
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
