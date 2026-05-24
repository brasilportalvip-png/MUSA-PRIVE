import { Search, User, Heart, Wallet, LogOut, Home } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import Logo from './Logo';
import { SUPPORT_WHATSAPP_LINK } from '../constants';

export default function Header({ 
  onShowPricing, 
  onOpenAuth, 
  onOpenDashboard,
  onNavigateHome
}: { 
  onShowPricing: () => void, 
  onOpenAuth: () => void, 
  onOpenDashboard: () => void,
  onNavigateHome: () => void
}) {
  const { user, logout } = useAuth();

  return (
    <header className="h-20 flex items-center justify-between px-8 border-b border-white/5 bg-musa-black/50 backdrop-blur-xl sticky top-0 z-40">
      <div className="flex items-center gap-12">
        <button onClick={onNavigateHome} className="hover:opacity-80 transition-opacity">
          <Logo />
        </button>
        
        <nav className="hidden lg:flex space-x-8">
          <button onClick={onNavigateHome} className="text-sm font-bold text-white hover:text-musa-pink transition-colors">INÍCIO</button>
          <button 
            onClick={onShowPricing}
            className="text-sm font-bold text-gray-200 hover:text-white transition-colors"
          >
            PLANOS
          </button>
          <button 
            onClick={onShowPricing}
            className="text-sm font-bold text-gray-200 hover:text-white transition-colors"
          >
            VIP CLUB
          </button>
          <a 
            href={SUPPORT_WHATSAPP_LINK}
            target="_blank" 
            rel="noopener noreferrer" 
            className="text-sm font-bold text-gray-200 hover:text-white transition-colors"
          >
            SUPORTE
          </a>
        </nav>
      </div>

      <div className="flex items-center space-x-6">
        {user && (
          <div className="hidden sm:flex items-center gap-4 px-4 py-2 bg-musa-dark border border-white/10 rounded-full shadow-lg">
            <Wallet size={16} className="text-musa-gold" />
            <div className="text-right">
              <p className="text-[9px] text-gray-400 uppercase font-bold leading-none tracking-wider">Saldo</p>
              <p className="text-sm font-bold text-musa-yellow">R$ 450,00</p>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button className="p-2 text-gray-300 hover:text-musa-pink transition-colors">
            <Search size={20} />
          </button>
          <button className="p-2 text-musa-pink hover:scale-110 hover:brightness-110 transition-all">
            <Heart size={20} />
          </button>
          
          {user ? (
            <div className="flex items-center gap-4">
              <div 
                onClick={onOpenDashboard}
                className="cursor-pointer hover:opacity-80 transition-opacity transform scale-75 origin-right"
                title={user.displayName || 'Minha Conta'}
              >
                <Logo />
              </div>
              <div className="hidden md:block">
                <p className="text-[10px] text-gray-400 uppercase font-bold leading-none mb-1 tracking-wider">Bem-vindo</p>
                <button onClick={onOpenDashboard} className="text-xs font-bold text-white hover:text-musa-gold transition-colors block text-left">
                  MINHA CONTA
                </button>
              </div>
              <button 
                onClick={logout}
                className="p-2 text-gray-400 hover:text-white transition-colors"
                title="Sair"
              >
                <LogOut size={20} />
              </button>
            </div>
          ) : (
            <button 
              onClick={onOpenAuth}
              className="flex items-center gap-2 bg-musa-pink hover:bg-musa-pink/90 hover:scale-105 active:scale-95 text-white px-6 py-2 rounded-full font-bold transition-all shadow-lg shadow-musa-pink/30"
            >
              <User size={18} />
              <span>Entrar</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
