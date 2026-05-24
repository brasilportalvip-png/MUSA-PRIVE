import { Check, Zap, Star, Crown, ArrowRight, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../lib/AuthContext';

const PLANS = [
  {
    packageId: 'free',
    name: "PLANO FREE",
    price: "0,00",
    credits: 0,
    icon: ShieldCheck,
    color: "text-gray-300",
    bg: "bg-gray-300/10",
    border: "border-gray-300/20",
    button: "bg-gray-300 text-black",
    tagline: "COMECE GRATUITAMENTE",
    benefits: [
      "1 anúncio ativo por conta",
      "45 dias grátis",
      "WhatsApp liberado",
      "Fotos liberadas",
      "Perfil público na plataforma",
      "Aparece nas buscas normais"
    ]
  },

  {
    packageId: 'turbo',
    name: "PLANO TURBO",
    price: "39,00",
    credits: 100,
    icon: Zap,
    color: "text-musa-pink",
    bg: "bg-musa-pink/10",
    border: "border-musa-pink/20",
    button: "bg-musa-pink text-white",
    tagline: "MAIS VISIBILIDADE",
    benefits: [
      "1 anúncio ativo por 30 dias",
      "🔥 Símbolo de destaque",
      "🚀 Mais visibilidade",
      "📈 Até 50% mais visualizações",
      "📲 Mais contatos no WhatsApp",
      "🔎 Prioridade nas buscas"
    ]
  },

  {
    packageId: 'vip',
    name: "PLANO VIP",
    price: "45,00",
    credits: 200,
    icon: Star,
    color: "text-blue-400",
    bg: "bg-blue-400/10",
    border: "border-blue-400/20",
    button: "bg-blue-500 text-white",
    tagline: "MAIS CONFIANÇA",
    benefits: [
      "1 anúncio ativo por 30 dias",
      "✅ Perfil verificado",
      "🔒 Mais credibilidade",
      "📲 Maior taxa de contato",
      "⭐ Destaque pela confiança",
      "📈 Até 75% mais visualizações"
    ]
  },

  {
    packageId: 'elite_seo',
    name: "PLANO ELITE SEO",
    price: "52,00",
    credits: 500,
    icon: Crown,
    color: "text-musa-gold",
    bg: "bg-musa-gold/10",
    border: "border-musa-gold/30",
    button: "bg-musa-gold text-black shadow-lg shadow-musa-gold/20",
    tagline: "MÁXIMA VISIBILIDADE",
    popular: true,
    benefits: [
      "1 anúncio ativo por 30 dias",
      "👑 Destaque máximo",
      "✅ Perfil verificado",
      "🚀 Prioridade total nas buscas",
      "📈 Até 100% mais visualizações",
      "📝 Postagem no blog oficial",
      "🌎 Chance de aparecer no Google",
      "📲 Muito mais contatos"
    ]
  }
];

export default function Pricing({ onSelect, onBack }: { onSelect: (plan: { name: string, price: string, packageId: string }) => void, onBack: () => void }) {
  const { user } = useAuth();

  const handleSelectPlan = (plan: any) => {
    onSelect({ name: plan.name, price: plan.price, packageId: plan.packageId });
  };

  return (
    <div className="px-8 py-20 bg-musa-black min-h-screen relative">
      <div className="max-w-7xl mx-auto mb-10">
        <button 
          onClick={onBack}
          className="flex items-center gap-2 text-musa-pink font-bold uppercase text-[10px] tracking-widest hover:opacity-80 transition-all font-sans"
        >
          <div className="rotate-180"><ArrowRight size={14} /></div>
          Voltar para o Início
        </button>
      </div>

      <div className="max-w-7xl mx-auto text-center mb-16">
        <h2 className="text-4xl md:text-6xl font-bold font-sans mb-4">
          Escolha seu <span className="text-musa-pink">Plano</span>
        </h2>

        <p className="text-gray-400 text-lg max-w-2xl mx-auto">
          Mais destaque, mais visualizações e mais contatos todos os dias.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto">
        {PLANS.map((plan, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className={`relative flex flex-col p-8 rounded-[2.5rem] bg-musa-dark border-2 transition-all group ${
              plan.popular
                ? 'border-musa-gold shadow-2xl shadow-musa-gold/20 scale-105'
                : 'border-white/5 hover:border-white/20'
            }`}
          >
            {plan.popular && (
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-musa-gold text-black text-[10px] font-black px-4 py-1.5 rounded-full uppercase tracking-widest shadow-lg">
                🔥 MAIS ESCOLHIDO
              </div>
            )}

            <div className={`w-16 h-16 rounded-2xl ${plan.bg} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
              <plan.icon size={32} className={plan.color} />
            </div>

            <h3 className="text-2xl font-bold mb-2">{plan.name}</h3>

            <p className="text-[10px] uppercase font-bold tracking-widest text-gray-500 mb-6">
              {plan.tagline}
            </p>

            <div className="mb-8">
              <span className="text-sm font-bold text-gray-400">R$</span>
              <span className="text-5xl font-black">{plan.price}</span>
              <span className="text-gray-500 text-sm font-medium ml-1">
                {plan.price === "0,00" ? "/45 dias" : "/30 dias"}
              </span>
            </div>

            <div className="space-y-4 mb-10 flex-1">
              {plan.benefits.map((benefit, j) => (
                <div key={j} className="flex items-start gap-3 text-sm text-gray-400 font-medium">
                  <div className={`mt-1 p-0.5 rounded-full ${plan.bg}`}>
                    <Check size={12} className={plan.color} />
                  </div>
                  {benefit}
                </div>
              ))}
            </div>

            <button 
              onClick={() => handleSelectPlan(plan)}
              className={`w-full py-4 rounded-2xl font-bold uppercase tracking-widest text-sm transition-all flex items-center justify-center gap-2 hover:opacity-90 ${plan.button}`}
            >
              Ativar Agora
              <ArrowRight size={18} />
            </button>
          </motion.div>
        ))}
      </div>

      <div className="mt-20 text-center text-gray-500">
        <p className="text-sm border border-white/5 inline-block px-6 py-3 rounded-full">
          ⚡ Pagamentos via <span className="text-blue-400 font-bold">Mercado Pago</span> • Liberação automática
        </p>
      </div>
    </div>
  );
}