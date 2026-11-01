import { useState } from 'react';
import { ChevronDown, ShieldCheck } from 'lucide-react';
import { HOME_FAQ, SAFETY_TIPS } from '../../shared/content';
import { CITIES } from '../../shared/cities';

/**
 * Bloco editorial da página inicial — texto rico para SEO (padrão Yoast:
 * palavra-chave no H1/primeiro parágrafo, subtítulos, frases curtas, links internos).
 */
export default function SeoContent() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="px-4 md:px-8 py-16 border-t border-white/5" aria-labelledby="sobre-musa">
      <div className="max-w-5xl mx-auto grid lg:grid-cols-[1.4fr_1fr] gap-12">
        <article className="seo-prose">
          <h2 id="sobre-musa">Acompanhantes de luxo com segurança e discrição</h2>
          <p>
            A <strong>Musa Privé</strong> é o site de <strong>acompanhantes de luxo</strong> criado para quem valoriza
            beleza, elegância e privacidade. Aqui você encontra acompanhantes VIP de todo o Brasil, com fotos reais,
            descrição completa e contato direto pelo WhatsApp. Ou seja, nada de intermediários.
          </p>
          <p>
            Em primeiro lugar, cada perfil passa por moderação. Além disso, somente maiores de 18 anos podem anunciar,
            e qualquer visitante pode denunciar um anúncio suspeito com um clique. Por isso, a experiência é mais
            tranquila do que em classificados comuns.
          </p>

          <h3>Acompanhantes VIP, garotas de programa e modelos</h3>
          <p>
            Seja qual for o termo que você usa para buscar — acompanhantes VIP, garotas de programa, modelos ou
            companhia para eventos —, aqui tudo fica organizado por cidade e por plano. Assim, você compara fotos,
            valores e estilo em poucos segundos e fala direto com quem escolheu.
          </p>

          <h3>Como encontrar a acompanhante ideal</h3>
          <p>
            Primeiro, escolha a sua cidade no buscador. Em seguida, use os filtros de bairro, idade e valor. Por fim,
            abra o perfil e chame no WhatsApp. Os perfis <strong>Elite SEO</strong> e <strong>VIP</strong> aparecem no
            topo, enquanto as recém-chegadas ficam em "Novas Musas".
          </p>

          <h3>Acompanhantes nas principais cidades</h3>
          <p>
            Temos páginas próprias para as maiores capitais e regiões do país. Por exemplo:{' '}
            {CITIES.slice(0, 10).map((c, i) => (
              <span key={c.slug}>
                <a href={`/acompanhantes/${c.slug}`}>acompanhantes em {c.name}</a>
                {i < 9 ? ', ' : '. '}
              </span>
            ))}
            Veja a <a href="/acompanhantes">lista completa de cidades</a>.
          </p>

          <h3>Para anunciantes: 45 dias grátis</h3>
          <p>
            Você é acompanhante ou modelo e quer mais clientes? Então crie seu anúncio em poucos minutos e ganhe
            45 dias grátis, sem cartão. Depois, se quiser mais visibilidade, conheça os <a href="/planos">planos Turbo, VIP e Elite SEO</a>.
            Os dias contratados são sempre somados ao seu prazo atual. Saiba mais em <a href="/anuncie">como anunciar</a>.
          </p>

          <h3>Segurança em primeiro lugar</h3>
          <ul>
            {SAFETY_TIPS.map((t) => <li key={t}>{t}</li>)}
          </ul>
          <p>
            Leia também o nosso <a href="/seguranca">guia de segurança</a>, os <a href="/termos-de-uso">Termos de Uso</a> e
            a <a href="/politica-de-privacidade">Política de Privacidade</a>.
          </p>
        </article>

        <aside aria-labelledby="faq-home">
          <h2 id="faq-home" className="text-2xl font-serif mb-5 flex items-center gap-2"><ShieldCheck className="text-musa-gold" /> Perguntas frequentes</h2>
          <div className="space-y-3">
            {HOME_FAQ.map((f, i) => (
              <div key={f.q} className="glass rounded-2xl overflow-hidden">
                <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="w-full flex items-center justify-between gap-3 p-4 text-left text-sm font-bold">
                  {f.q}
                  <ChevronDown size={16} className={`shrink-0 text-musa-gold transition-transform ${open === i ? 'rotate-180' : ''}`} />
                </button>
                <div className={`grid transition-all duration-300 ${open === i ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                  <p className="overflow-hidden px-4 text-sm text-gray-400 leading-relaxed"><span className="block pb-4">{f.a}</span></p>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}
