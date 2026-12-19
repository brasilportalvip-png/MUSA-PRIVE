import { Check, Zap, Gem, Crown, ArrowLeft, ArrowRight, Sparkles, ShieldCheck, Clock } from 'lucide-react';
import { motion } from 'motion/react';
import { PLANS, PLAN_ORDER, PlanId, TRIAL_DAYS } from '../constants';
import SpecialTarotPlan from './SpecialTarotPlan';

const LOOK: Record<PlanId, { icon: any; color: string; btn: string; card: string }> = {
  elite_seo: { icon: Crown, color: 'text-musa-gold', btn: 'bg-gold text-black', card: 'frame-gold shadow-2xl shadow-musa-gold/20 lg:scale-105' },
  vip: { icon: Gem, color: 'text-musa-pink', btn: 'bg-musa-pink text-white', card: 'border border-musa-pink/30' },
  turbo: { icon: Zap, color: 'text-orange-400', btn: 'bg-orange-600 text-white', card: 'border border-orange-500/30' },
  free: { icon: Sparkles, color: 'text-gray-200', btn: 'bg-white text-black', card: 'border border-white/10' },
};

export default function Pricing({ onSelect, onSelectSpecial, onBack }: { onSelect: (planId: PlanId) => void; onSelectSpecial: (planId: string) => void; onBack: () => void }) {
  return (
    <div className="px-4 md:px-8 py-14 md:py-20 min-h-screen relative">
      <div className="max-w-7xl mx-auto mb-10">
        <button onClick={onBack} className="flex items-center gap-2 text-musa-gold font-bold uppercase text-[11px] tracking-widest hover:opacity-80">
          <ArrowLeft size={14} /> Voltar para o início
        </button>
      </div>

      <div className="max-w-3xl mx-auto text-center mb-14">
        <h1 className="text-4xl md:text-6xl font-bold mb-4">Escolha seu <span className="gradient-gold font-serif italic">plano</span></h1>
        <p className="text-gray-300 text-lg">
          Comece com <strong className="text-white">{TRIAL_DAYS} dias grátis</strong>. Quando quiser mais destaque, contrate um plano —
          os dias são <strong className="text-musa-gold">somados</strong> ao tempo que você ainda tem.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto items-stretch">
        {PLAN_ORDER.map((id, i) => {
          const plan = PLANS[id];
          const L = LOOK[id];
          return (
            <motion.div key={id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
              className={`relative flex flex-col p-7 rounded-[2rem] bg-musa-dark ${L.card}`}>
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-gold text-black text-[10px] font-black px-4 py-1.5 rounded-full uppercase tracking-widest shadow-lg whitespace-nowrap">
                  🔥 Mais escolhido
                </div>
              )}
              <div className="w-14 h-14 rounded-2xl bg-white/5 grid place-items-center mb-5"><L.icon size={28} className={L.color} /></div>
              <h2 className="text-xl font-black">{plan.name}</h2>
              <p className="text-[10px] uppercase font-black tracking-widest text-gray-500 mt-1 mb-5">{plan.tagline}</p>
              <div className="mb-6">
                <span className="text-sm font-bold text-gray-400">R$ </span>
                <span className="text-5xl font-black">{plan.price.toFixed(2).replace('.', ',')}</span>
                <span className="text-gray-500 text-sm ml-1">/ {plan.days} dias</span>
              </div>
              <ul className="space-y-3 mb-8 flex-1">
                {plan.benefits.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-sm text-gray-300">
                    <Check size={15} className={`${L.color} mt-0.5 shrink-0`} /> {b}
                  </li>
                ))}
              </ul>
              <button onClick={() => onSelect(id)} className={`w-full py-4 rounded-2xl font-black uppercase tracking-widest text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-95 transition-all ${L.btn}`}>
                {id === 'free' ? 'Começar grátis' : 'Contratar agora'} <ArrowRight size={17} />
              </button>
            </motion.div>
          );
        })}
      </div>

      <SpecialTarotPlan onBuy={onSelectSpecial} />

      <div className="max-w-4xl mx-auto mt-16 grid md:grid-cols-3 gap-4 text-sm">
        <Info icon={Clock} title="Prazo somado">Contratou antes de vencer? Os dias do plano entram por cima do que ainda resta.</Info>
        <Info icon={ShieldCheck} title="Pagamento seguro">Pix e cartão pelo Mercado Pago. Liberação automática após a aprovação.</Info>
        <Info icon={Sparkles} title="Regra do teste grátis">{TRIAL_DAYS} dias, uma única vez por pessoa. Ao vencer, o anúncio sai do ar e fica guardado até você contratar um plano.</Info>
      </div>
    </div>
  );
}

function Info({ icon: Icon, title, children }: { icon: any; title: string; children: React.ReactNode }) {
  return (
    <div className="glass rounded-2xl p-5">
      <p className="flex items-center gap-2 font-bold text-white mb-1"><Icon size={16} className="text-musa-gold" /> {title}</p>
      <p className="text-gray-400 text-xs leading-relaxed">{children}</p>
    </div>
  );
}
