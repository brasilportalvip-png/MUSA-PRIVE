import { Home, Compass, PlusCircle, Star, Clock, Globe, Shield, CreditCard, HelpCircle, Users, User } from 'lucide-react';
import Logo from './Logo';
import { useAuth } from '../lib/AuthContext';
import { SUPPORT_WHATSAPP_LINK } from '../constants';

export default function Sidebar({ 
  onNavigateHome, 
  onShowPricing, 
  onShowCreateAd, 
  onResetFilters, 
  onOpenDashboard,
  onCategoryChange,
  onSortChange,
  onViewShorts,
  currentTab = 'home'
}: { 
  onNavigateHome: () => void, 
  onShowPricing: () => void, 
  onShowCreateAd: () => void, 
  onResetFilters: () => void, 
  onOpenDashboard: () => void,
  onCategoryChange: (id: string) => void,
  onSortChange: (sort: 'recent' | 'rated') => void,
  onViewShorts: () => void,
  currentTab?: string
}) {
  const { user } = useAuth();
  
  return (
    <aside className="hidden lg:flex flex-col w-[260px] h-screen sticky top-0 border-r border-musa-gold/20 p-6 bg-musa-black">
      <div className="mb-10 cursor-pointer" onClick={onNavigateHome}>
        <Logo className="scale-90 origin-left" />
      </div>

      <nav className="flex-1 space-y-7 overflow-y-auto pr-1">
        <div className="space-y-1">
          <p className="text-[10px] text-gray-400 uppercase tracking-widest mb-4 font-bold opacity-80">Menu Principal</p>
          <SidebarLink icon={Home} label="Início" onClick={onNavigateHome} active={currentTab === 'home'} />
          {user && (
            <SidebarLink icon={User} label="Minha Conta" onClick={onOpenDashboard} active={currentTab === 'dashboard'} />
          )}
          <SidebarLink icon={Compass} label="Explorar Musas" onClick={onResetFilters} active={currentTab === 'explore'} />
          <SidebarLink icon={Star} label="VIP Club" onClick={onShowPricing} active={currentTab === 'pricing'} />
          <SidebarLink icon={Users} label="Shorts" onClick={onViewShorts} active={currentTab === 'shorts'} />
        </div>

        <div className="space-y-1">
          <p className="text-[10px] text-gray-400 uppercase tracking-widest mb-4 font-bold opacity-80">Categorias</p>
          <div className="space-y-1">
            <CategoryLink label="Ver Todas" color="bg-gray-300" onClick={onResetFilters} />
            <CategoryLink label="Vip Diamond" color="bg-musa-gold" onClick={() => onCategoryChange('vip')} />
            <CategoryLink label="Mais Quentes" color="bg-orange-500" onClick={() => onCategoryChange('hot')} />
            <CategoryLink label="Verificadas" color="bg-musa-pink" onClick={() => onCategoryChange('verified')} />
            <CategoryLink label="Novidades" color="bg-zinc-600" onClick={() => { onCategoryChange('all'); onSortChange('recent'); }} />
          </div>
        </div>

        <div className="space-y-1 pb-10">
          <p className="text-[10px] text-gray-400 uppercase tracking-widest mb-4 font-bold opacity-80">Suporte & Info</p>
          <SidebarLink icon={Shield} label="Privacidade" />
          <SidebarLink icon={CreditCard} label="Planos & Preços" onClick={onShowPricing} />
          <SidebarLink 
            icon={HelpCircle} 
            label="Ajuda" 
            onClick={() => window.open(SUPPORT_WHATSAPP_LINK, '_blank')} 
          />
        </div>
      </nav>

      <div className="mt-auto pt-6">
        <button 
          onClick={onShowCreateAd}
          className="w-full gradient-pink text-white font-black py-4 rounded-xl text-sm shadow-2xl shadow-musa-pink/40 uppercase tracking-widest hover:brightness-110 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 border border-white/10"
        >
          <PlusCircle size={20} strokeWidth={3} />
          Anunciar Agora
        </button>
      </div>
    </aside>
  );
}

function SidebarLink({ icon: Icon, label, active = false, onClick }: { icon: any, label: string, active?: boolean, onClick?: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-3 py-2.5 px-3 rounded-lg text-sm font-bold transition-all group ${
        active 
          ? "text-white bg-musa-pink shadow-lg shadow-musa-pink/20" 
          : "text-gray-300 hover:text-white hover:bg-white/10"
      }`}
    >
      <Icon size={20} className={active ? "text-white" : "text-gray-400 group-hover:text-musa-pink transition-colors"} />
      <span>{label}</span>
    </button>
  );
}

function CategoryLink({ label, color, onClick }: { label: string, color: string, onClick?: () => void }) {
  return (
    <button onClick={onClick} className="w-full flex items-center text-sm font-bold text-gray-300 hover:text-white py-2.5 group transition-colors px-3 rounded-lg hover:bg-white/5">
      <div className={`w-2.5 h-2.5 rounded-full ${color} mr-3 group-hover:scale-125 transition-transform shadow-lg`}></div>
      {label}
    </button>
  );
}
