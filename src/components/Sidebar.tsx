import { Home, Compass, PlusCircle, Star, Shield, CreditCard, HelpCircle, Video, User, MapPin, Crown, Gem, Zap, Sparkles, FileText } from 'lucide-react';
import type { ReactNode } from 'react';
import Logo from './Logo';
import { useAuth } from '../lib/AuthContext';
import { SUPPORT_WHATSAPP_LINK } from '../constants';
import { CITIES } from '../../shared/cities';

interface Props {
  onNavigateHome: () => void;
  onShowPricing: () => void;
  onShowCreateAd: () => void;
  onOpenDashboard: () => void;
  onJump: (sectionId: string) => void;
  currentTab?: string;
}

export default function Sidebar({ onNavigateHome, onShowPricing, onShowCreateAd, onOpenDashboard, onJump, currentTab = 'home' }: Props) {
  const { user } = useAuth();
  return (
    <aside className="hidden lg:flex flex-col w-[264px] h-screen sticky top-0 border-r border-musa-gold/15 px-5 py-6 bg-black/60 backdrop-blur-xl">
      <a href="/" onClick={(e) => { e.preventDefault(); onNavigateHome(); }} className="mb-8 block" aria-label="Página inicial">
        <Logo className="w-full justify-center" />
      </a>

      <nav className="flex-1 space-y-7 overflow-y-auto pr-1 scrollbar-hide" aria-label="Navegação lateral">
        <div className="space-y-1">
          <Label>Menu</Label>
          <Item icon={Home} label="Início" onClick={onNavigateHome} active={currentTab === 'home'} />
          {user && <Item icon={User} label="Meu Painel" onClick={onOpenDashboard} active={currentTab === 'dashboard'} />}
          <Item icon={Compass} label="Explorar Musas" onClick={() => onJump('vitrine')} />
          <Item icon={Video} label="Musa Shorts" onClick={() => onJump('shorts-section')} />
          <Item icon={Star} label="Planos & Preços" onClick={onShowPricing} active={currentTab === 'pricing'} />
        </div>

        <div className="space-y-1">
          <Label>Vitrines</Label>
          <Item icon={Crown} label="Elite SEO" tone="text-musa-gold" onClick={() => onJump('vitrine-elite_seo')} />
          <Item icon={Gem} label="VIP" tone="text-musa-pink" onClick={() => onJump('vitrine-vip')} />
          <Item icon={Zap} label="Turbo" tone="text-orange-400" onClick={() => onJump('vitrine-turbo')} />
          <Item icon={Sparkles} label="Novas Musas" tone="text-gray-300" onClick={() => onJump('vitrine-free')} />
        </div>

        <div className="space-y-1">
          <Label>Cidades</Label>
          {CITIES.slice(0, 8).map((c) => (
            <a key={c.slug} href={`/acompanhantes/${c.slug}`} className="w-full flex items-center gap-3 py-2 px-3 rounded-lg text-[13px] text-gray-300 hover:text-white hover:bg-white/5 transition-colors">
              <MapPin size={14} className="text-musa-red" /> {c.name}
            </a>
          ))}
          <a href="/acompanhantes" className="block px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-musa-gold hover:underline">Ver todas as cidades →</a>
        </div>

        <div className="space-y-1 pb-6">
          <Label>Suporte & Info</Label>
          <ItemLink icon={Shield} label="Segurança" href="/seguranca" />
          <ItemLink icon={FileText} label="Termos de Uso" href="/termos-de-uso" />
          <ItemLink icon={CreditCard} label="Privacidade" href="/politica-de-privacidade" />
          <Item icon={HelpCircle} label="Ajuda (WhatsApp)" onClick={() => window.open(SUPPORT_WHATSAPP_LINK, '_blank', 'noopener')} />
        </div>
      </nav>

      <button onClick={onShowCreateAd} className="mt-4 w-full gradient-pink text-white font-black py-4 rounded-xl text-sm shadow-2xl shadow-musa-red/40 uppercase tracking-widest hover:brightness-110 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 border border-white/10 animate-glow">
        <PlusCircle size={20} strokeWidth={3} /> Anunciar Grátis
      </button>
      <p className="mt-2 text-center text-[10px] text-gray-500">45 dias grátis • sem cartão</p>
    </aside>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <p className="text-[10px] text-musa-gold/70 uppercase tracking-[0.25em] mb-3 font-black">{children}</p>;
}

function Item({ icon: Icon, label, active = false, onClick, tone = 'text-gray-400' }: { icon: any; label: string; active?: boolean; onClick?: () => void; tone?: string }) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 py-2.5 px-3 rounded-lg text-[13px] font-semibold transition-all ${active ? 'bg-musa-gold/10 text-white border-l-2 border-musa-gold' : 'text-gray-300 hover:text-white hover:bg-white/5'}`}>
      <Icon size={17} className={active ? 'text-musa-gold' : tone} /> {label}
    </button>
  );
}

function ItemLink({ icon: Icon, label, href }: { icon: any; label: string; href: string }) {
  return (
    <a href={href} className="w-full flex items-center gap-3 py-2.5 px-3 rounded-lg text-[13px] font-semibold text-gray-300 hover:text-white hover:bg-white/5 transition-all">
      <Icon size={17} className="text-gray-400" /> {label}
    </a>
  );
}
