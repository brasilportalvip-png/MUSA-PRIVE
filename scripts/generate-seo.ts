/**
 * Gera as páginas estáticas de SEO em /public (servidas com URL limpa, ex.: /termos-de-uso):
 *  - páginas institucionais e obrigatórias (termos, privacidade, cookies, aviso legal...)
 *  - uma landing page por cidade (/acompanhantes/<cidade-uf>)
 *  - sitemap.xml (índice), sitemap-paginas.xml, sitemap.txt, robots.txt, manifest, 404
 * Também injeta no index.html os links de cidades e o JSON-LD (FAQ + Organization + WebSite).
 *
 * Regras seguidas (padrão Yoast SEO): título ≤ 60 caracteres, meta description 120–156,
 * palavra-chave foco no título, no H1, no primeiro parágrafo e na URL; subtítulos,
 * links internos e externos, texto com mais de 300 palavras nas páginas principais.
 *
 * Uso: npm run seo   (roda automaticamente antes de cada build)
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CITIES, City } from '../shared/cities';
import { HOME_FAQ, SAFETY_TIPS } from '../shared/content';
import { PLANS, PLAN_ORDER, TRIAL_DAYS } from '../shared/plans';
import { SITE_URL, SITE_NAME, STATIC_PAGES, CITY_PAGES } from '../shared/site';
import { cityAliases } from '../shared/seoKeywords';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public');
const firebaseCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase-applet-config.json'), 'utf8'));
const TODAY = new Date().toISOString().slice(0, 10);
const UPDATED_BR = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: 'long', year: 'numeric' });

export interface PageDef {
  path: string;
  title: string;
  description: string;
  h1: string;
  focus: string;
  body: string;
  breadcrumb?: { name: string; path: string }[];
  jsonLd?: object[];
  noindex?: boolean;
  scripts?: string[];
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ld = (o: object) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const faqLd = (items: { q: string; a: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});

const CSS = `
:root{--gold:#d4af37;--red:#e0102f;--bg:#070707;--card:#141012;--muted:#b9b1b4}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:#fff;font-family:Outfit,Arial,Helvetica,sans-serif;line-height:1.75;
background-image:radial-gradient(1000px 500px at 85% -10%,rgba(224,16,47,.14),transparent 60%),radial-gradient(800px 500px at -10% 30%,rgba(212,175,55,.08),transparent 60%)}
a{color:var(--gold)}a:hover{color:#fff1b8}
header.top{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:10px 20px;background:rgba(7,7,7,.8);backdrop-filter:blur(12px);border-bottom:1px solid rgba(212,175,55,.18)}
header.top img{height:48px;width:auto;display:block}
header.top nav{display:flex;gap:18px;flex-wrap:wrap}header.top nav a{color:#ddd;text-decoration:none;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
.btn{display:inline-block;padding:14px 26px;border-radius:999px;background:linear-gradient(135deg,#e0102f,#ff1493);color:#fff!important;text-decoration:none;font-weight:900;letter-spacing:.08em;text-transform:uppercase;font-size:13px;box-shadow:0 10px 40px -10px rgba(224,16,47,.7)}
.btn.gold{background:linear-gradient(135deg,#a8790f,#f5d77a,#d4af37,#fff1b8);color:#000!important}
main{max-width:1040px;margin:0 auto;padding:28px 20px 60px}
.crumbs{font-size:12px;color:#888;margin-bottom:8px}.crumbs a{color:#aaa;text-decoration:none}
h1{font-family:'Playfair Display',Georgia,serif;font-size:clamp(30px,5vw,48px);line-height:1.1;margin:.2em 0 .4em}
h1 em{font-style:italic;background:linear-gradient(110deg,#b8860b,#ffe9a3,#d4af37,#fff4c4);-webkit-background-clip:text;background-clip:text;color:transparent}
h2{font-family:'Playfair Display',Georgia,serif;font-size:26px;margin:1.8em 0 .5em}h3{color:#f5d77a;font-size:18px;margin:1.4em 0 .4em}
p,li{color:var(--muted)}strong{color:#fff}
.lead{font-size:18px;color:#ddd}
.hero{border:1px solid rgba(212,175,55,.25);border-radius:28px;overflow:hidden;margin:10px 0 24px}.hero img{width:100%;height:auto;display:block}
.box{background:linear-gradient(180deg,rgba(30,22,25,.75),rgba(12,10,11,.85));border:1px solid rgba(212,175,55,.16);border-radius:22px;padding:22px;margin:18px 0}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px}
.cities{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;padding:0;list-style:none}
.cities a{display:block;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);text-decoration:none;color:#eee}
.cities a:hover{border-color:var(--gold)}
.card{position:relative;display:block;aspect-ratio:4/5;border-radius:18px;overflow:hidden;background:#1a1416;border:1px solid rgba(255,255,255,.1)}
.card img{width:100%;height:100%;object-fit:cover}.card .i{position:absolute;inset:auto 0 0 0;padding:12px;background:linear-gradient(transparent,rgba(0,0,0,.9))}
.card strong{display:block;color:#fff}.card small{color:#ccc}
.b{display:inline-block;font-size:10px;font-weight:900;text-transform:uppercase;letter-spacing:.1em;padding:2px 8px;border-radius:99px;margin-bottom:4px}
.b.gold{background:var(--gold);color:#000}.b.pink{background:#ff1493}.b.orange{background:#ea580c}
.empty{grid-column:1/-1;padding:20px;text-align:center}
.plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}.plans .box{margin:0}
.price{font-size:34px;font-weight:900;color:#fff}
details{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:14px 18px;margin:10px 0}
summary{cursor:pointer;font-weight:700;color:#fff}
footer{border-top:1px solid rgba(212,175,55,.15);padding:30px 20px;text-align:center;font-size:13px;color:#888}
footer a{color:#aaa;margin:0 8px;text-decoration:none}
@media(max-width:700px){header.top nav{display:none}}
`;

function layout(p: PageDef): string {
  const url = `${SITE_URL}${p.path === '/' ? '/' : p.path}`;
  const crumbs = [{ name: 'Início', path: '/' }, ...(p.breadcrumb || [])];
  const crumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [...crumbs, { name: p.h1.replace(/<[^>]+>/g, ''), path: p.path }].map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: SITE_URL + (c.path === '/' ? '/' : c.path) })),
  };
  const webPage = { '@context': 'https://schema.org', '@type': 'WebPage', name: p.title, description: p.description, url, inLanguage: 'pt-BR', dateModified: TODAY, isPartOf: { '@id': `${SITE_URL}/#site` } };
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="${p.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1'}">
<meta name="rating" content="adult">
<meta name="theme-color" content="#070707">
<meta property="og:type" content="website"><meta property="og:site_name" content="${SITE_NAME}"><meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(p.title)}"><meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${SITE_URL}/og-image.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="alternate" hreflang="pt-BR" href="${url}">
<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;700;900&family=Playfair+Display:ital,wght@0,700;1,700&display=swap" rel="stylesheet">
<style>${CSS.replace(/\n/g, '')}</style>
${ld(webPage)}
${ld(crumbLd)}
${(p.jsonLd || []).map(ld).join('\n')}
</head>
<body>
<header class="top">
<a href="/" aria-label="${SITE_NAME} — início"><img src="/brand/logo-sm.webp" alt="${SITE_NAME}" width="257" height="96"></a>
<nav aria-label="Menu"><a href="/">Início</a><a href="/acompanhantes">Cidades</a><a href="/novidades">Novidades</a><a href="/planos">Planos</a><a href="/anuncie">Anunciar</a><a href="/seguranca">Segurança</a></nav>
<a class="btn" href="/?anunciar=1">Anunciar grátis</a>
</header>
<main>
<div class="crumbs">${crumbs.map((c) => `<a href="${c.path}">${esc(c.name)}</a>`).join(' › ')} › ${p.h1.replace(/<[^>]+>/g, '')}</div>
<h1>${p.h1}</h1>
${p.body}
</main>
<footer>
<p><a href="/sobre">Sobre</a><a href="/como-funciona">Como funciona</a><a href="/perguntas-frequentes">FAQ</a><a href="/contato">Contato</a><a href="/termos-de-uso">Termos de Uso</a><a href="/politica-de-privacidade">Privacidade</a><a href="/politica-de-cookies">Cookies</a><a href="/aviso-legal">Aviso legal</a><a href="/mapa-do-site">Mapa do site</a></p>
<p>© ${new Date().getFullYear()} ${SITE_NAME} — conteúdo exclusivo para maiores de 18 anos. Denúncias de exploração de menores: <a href="https://new.safernet.org.br/denuncie" rel="noopener" target="_blank">SaferNet</a> ou Disque 100.</p>
</footer>
${(p.scripts || []).map((s) => `<script src="${s}" defer></script>`).join('\n')}
</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// Conteúdo
// ---------------------------------------------------------------------------
const cityLinks = (list: City[]) => `<ul class="cities">${list.map((c) => `<li><a href="/acompanhantes/${c.slug}">Acompanhantes em ${c.name} <small style="color:#888">· ${c.uf}</small></a></li>`).join('')}</ul>`;

const plansHtml = `<div class="plans">${PLAN_ORDER.map((id) => {
  const p = PLANS[id];
  return `<div class="box"><h3 style="margin-top:0">${p.name}</h3><p class="price">R$ ${p.price.toFixed(2).replace('.', ',')}<small style="font-size:13px;color:#999"> / ${p.days} dias</small></p><ul>${p.benefits.map((b) => `<li>${esc(b)}</li>`).join('')}</ul></div>`;
}).join('')}</div>`;

const PAGES_BASE: PageDef[] = [
  {
    path: '/alternativa-fatal-model',
    title: 'Alternativa à Fatal Model e Skokka: Anuncie Grátis',
    description: 'Procurando uma alternativa à Fatal Model e à Skokka? Na Musa Privé você anuncia grátis por 45 dias e muda de cidade sem pagar taxa, quantas vezes quiser.',
    h1: 'Alternativa à Fatal Model: <em>anuncie grátis</em>',
    focus: 'alternativa à fatal model',
    body: `<p class="lead">Procurando uma <strong>alternativa à Fatal Model</strong>, à Skokka, ao Photo Acompanhantes ou ao Garota com Local? A Musa Privé foi criada para quem quer anunciar com mais liberdade: <strong>${TRIAL_DAYS} dias grátis</strong>, contato direto no WhatsApp e <strong>mudança de cidade sempre grátis</strong>.</p>
<h2>O que você ganha anunciando na Musa Privé</h2>
<ul>
<li><strong>Começo grátis:</strong> ${TRIAL_DAYS} dias sem cartão de crédito, uma vez por pessoa.</li>
<li><strong>Mudar de cidade não custa nada:</strong> atualize a cidade quantas vezes quiser, sem taxa.</li>
<li><strong>Agenda de turnê:</strong> informe as cidades e as datas e seu perfil aparece em cada uma no dia certo.</li>
<li><strong>Página própria no Google:</strong> a Musa IA escreve o título, a descrição e as perguntas frequentes do seu perfil.</li>
<li><strong>Destaque nos posts diários:</strong> as musas Elite aparecem todos os dias nas novidades do site.</li>
<li><strong>Contato direto:</strong> o cliente chama no seu WhatsApp; a Musa Privé não intermedeia encontros nem valores.</li>
</ul>
<h2>Por que procurar uma alternativa à Fatal Model</h2>
<p>Cada plataforma tem suas regras e seus preços, e vale comparar antes de decidir. Na Musa Privé as regras são simples e públicas: o básico é grátis e você só paga se quiser mais destaque, com os dias somados ao seu prazo. Veja os <a href="/planos">planos</a> e o <a href="/anuncie">passo a passo para anunciar</a>.</p>
<p>Você pode, inclusive, manter seu anúncio em outros sites e usar a Musa Privé como mais uma vitrine. Quanto mais lugares mostram seu perfil, mais clientes encontram você.</p>
<h2>Como migrar em poucos minutos</h2>
<ol><li>Crie sua conta e confirme o e-mail.</li><li>Envie suas fotos reais e escreva sobre o seu atendimento.</li><li>Escolha a cidade e, se fizer turnê, cadastre a agenda.</li><li>Publique: a Musa IA cuida do SEO e o perfil é enviado ao Google e ao Bing.</li></ol>
<h2>Perguntas frequentes</h2>
<details><summary>A Musa Privé é ligada à Fatal Model ou à Skokka?</summary><p>Não. Fatal Model, Skokka, Photo Acompanhantes e Garota com Local são marcas de seus respectivos donos. A Musa Privé é uma plataforma independente.</p></details>
<details><summary>Quanto custa mudar de cidade na Musa Privé?</summary><p>Nada. A mudança de cidade é sempre grátis, quantas vezes você quiser.</p></details>
<details><summary>Preciso sair das outras plataformas?</summary><p>Não. Você pode anunciar em vários sites ao mesmo tempo.</p></details>
<p>Pronta para testar uma <strong>alternativa à Fatal Model</strong> sem custo? <a class="btn" href="/?anunciar=1">Criar meu anúncio grátis</a></p>`,
    jsonLd: [faqLd([
      { q: 'A Musa Privé é ligada à Fatal Model ou à Skokka?', a: 'Não. Fatal Model, Skokka, Photo Acompanhantes e Garota com Local são marcas de seus respectivos donos. A Musa Privé é uma plataforma independente.' },
      { q: 'Quanto custa mudar de cidade na Musa Privé?', a: 'Nada. A mudança de cidade é sempre grátis, quantas vezes você quiser.' },
      { q: 'Preciso sair das outras plataformas?', a: 'Não. Você pode anunciar em vários sites ao mesmo tempo.' },
    ])],
  },
  {
    path: '/acompanhantes',
    title: 'Acompanhantes por Cidade no Brasil | Musa Privé',
    description: 'Encontre acompanhantes de luxo por cidade: São Paulo, Rio, BH, Brasília, Curitiba e mais. Perfis verificados, fotos reais e contato direto no WhatsApp.',
    h1: 'Acompanhantes por <em>cidade</em>',
    focus: 'acompanhantes por cidade',
    body: `<p class="lead">Escolha a sua cidade e veja as <strong>acompanhantes por cidade</strong> disponíveis agora na Musa Privé. Cada página reúne perfis verificados, organizados por plano: Elite SEO no topo, depois VIP, Turbo e as novas musas.</p>
<p>Além disso, todos os anúncios exibem fotos reais, idade, bairro e o botão de WhatsApp. Ou seja, você fala direto com a anunciante, sem intermediários e sem cadastro.</p>
<h2>Todas as cidades atendidas</h2>
${cityLinks(CITIES)}
<h2>Como escolher com segurança</h2>
<ul>${SAFETY_TIPS.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
<p>Não encontrou sua cidade? Então volte à <a href="/">página inicial</a> e use a busca por nome ou bairro. Novas regiões entram toda semana, conforme novas anunciantes se cadastram.</p>
<p><a class="btn gold" href="/">Ver todas as musas</a></p>`,
  },
  {
    path: '/anuncie',
    title: 'Anunciar como Acompanhante Grátis por 45 Dias | Musa Privé',
    description: 'Anuncie como acompanhante grátis por 45 dias, sem cartão. Fotos, vídeos e WhatsApp direto. Depois, planos a partir de R$ 39 com dias somados ao prazo.',
    h1: 'Anunciar como acompanhante <em>grátis</em>',
    focus: 'anunciar como acompanhante',
    body: `<div class="hero"><picture><source srcset="/brand/emblema-600.webp" type="image/webp"><img src="/brand/emblema.jpg" alt="Anunciar como acompanhante na Musa Privé" width="1200" height="800" loading="eager"></picture></div>
<p class="lead">Quer <strong>anunciar como acompanhante</strong> em um site bonito, seguro e que realmente traz clientes? Na Musa Privé você publica seu perfil em poucos minutos e ganha <strong>${TRIAL_DAYS} dias grátis</strong>, sem cartão de crédito.</p>
<h2>Por que anunciar na Musa Privé</h2>
<ul>
<li><strong>Contato direto:</strong> o cliente chama no seu WhatsApp. Nós não intermediamos encontros nem valores.</li>
<li><strong>Página própria no Google e no Bing:</strong> cada perfil ganha uma URL otimizada e é enviado aos buscadores automaticamente.</li>
<li><strong>Vitrine por plano:</strong> carrossel animado e grade de destaque para cada nível de plano.</li>
<li><strong>Painel completo:</strong> contagem regressiva do prazo, visitas, cliques no WhatsApp e renovação com um toque.</li>
<li><strong>Segurança:</strong> moderação diária, bloqueio de perfis falsos e denúncia com um clique.</li>
<li><strong>Mudança de cidade grátis:</strong> troque de cidade quantas vezes quiser, sem pagar taxa nenhuma.</li>
<li><strong>Agenda de turnê:</strong> informe as cidades e datas e seu perfil aparece em cada cidade no dia certo.</li>
<li><strong>Musa IA:</strong> a inteligência artificial escreve o título, a descrição e as perguntas do seu perfil para o Google.</li>
<li><strong>Disponível agora:</strong> ligue o selo por algumas horas e apareça primeiro para quem procura na hora.</li>
<li><strong>Kit de divulgação e indicação:</strong> link curto, textos prontos para o X e o Telegram e destaque grátis ao indicar outra anunciante verificada.</li>
</ul>
<h2>Como funciona o teste grátis</h2>
<p>Primeiro, crie sua conta e confirme o e-mail. Em seguida, preencha seus dados, envie fotos reais e publique. O teste vale ${TRIAL_DAYS} dias e pode ser usado <strong>uma única vez por pessoa</strong> — conferimos conta, telefone e aparelho para evitar abusos.</p>
<p>Quando o prazo termina, o anúncio sai do ar e fica guardado, com as fotos. Para voltar, basta escolher um plano. Por isso, recomendamos renovar alguns dias antes: os dias contratados são <strong>somados</strong> ao tempo que ainda resta.</p>
<h2>Planos para turbinar seu anúncio</h2>
${plansHtml}
<h2>Regras importantes</h2>
<p>Somente maiores de 18 anos. É proibido anunciar em nome de terceiros, usar fotos de outra pessoa, pedir pagamento antecipado ou publicar qualquer conteúdo que envolva menores, exploração, drogas ou violência. Leia os <a href="/termos-de-uso">Termos de Uso</a> completos.</p>
<p><a class="btn" href="/?anunciar=1">Criar meu anúncio grátis</a></p>`,
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'Service', name: 'Anúncio de acompanhante na Musa Privé', provider: { '@id': `${SITE_URL}/#org` }, areaServed: 'BR', offers: PLAN_ORDER.map((id) => ({ '@type': 'Offer', name: PLANS[id].name, price: PLANS[id].price.toFixed(2), priceCurrency: 'BRL' })) }],
  },
  {
    path: '/planos',
    title: 'Planos para Anunciantes: Turbo, VIP e Elite SEO | Musa Privé',
    description: 'Compare os planos para anunciantes da Musa Privé: Free por 45 dias, Turbo, VIP e Elite SEO. Pagamento por Pix ou cartão e dias somados ao seu prazo.',
    h1: 'Planos para <em>anunciantes</em>',
    focus: 'planos para anunciantes',
    body: `<p class="lead">Conheça os <strong>planos para anunciantes</strong> da Musa Privé. O primeiro anúncio de cada pessoa começa com ${TRIAL_DAYS} dias grátis (uma única vez); depois, você escolhe quanto destaque quer ter.</p>
${plansHtml}
<h2>Como os dias são contados</h2>
<p>O prazo é controlado pelo relógio oficial do servidor, no horário de Brasília. Ao contratar um plano antes do vencimento, os dias entram <strong>por cima</strong> do que ainda resta. Por exemplo: se faltam 10 dias e você contrata o VIP, passa a ter 40 dias.</p>
<h2>Pagamento e liberação</h2>
<p>O pagamento é feito pelo Mercado Pago, com Pix ou cartão. Assim que o pagamento é aprovado, o sistema libera os dias automaticamente — sem precisar enviar comprovante. Cada pagamento é processado uma única vez, o que impede créditos duplicados.</p>
<h2>O que acontece se eu não renovar?</h2>
<p>O anúncio sai do ar no vencimento e fica guardado, com fotos e vídeos, até ser renovado. Assim a vitrine mostra só quem está ativo, e ninguém perde o cadastro.</p>
<p><a class="btn gold" href="/?planos=1">Escolher meu plano</a> &nbsp; <a href="/anuncie">Saiba mais sobre como anunciar</a></p>`,
  },
  {
    path: '/como-funciona',
    title: 'Como Funciona o Site de Acompanhantes | Musa Privé',
    description: 'Veja como funciona o site de acompanhantes Musa Privé: busca por cidade, vitrine por planos, contato direto no WhatsApp e anúncios grátis por 45 dias.',
    h1: 'Como funciona o <em>site de acompanhantes</em>',
    focus: 'como funciona o site de acompanhantes',
    body: `<p class="lead">Entenda <strong>como funciona o site de acompanhantes</strong> Musa Privé, tanto para quem procura companhia quanto para quem anuncia.</p>
<h2>Para quem procura</h2>
<p>Primeiro, escolha a cidade. Em seguida, navegue pelas vitrines: <strong>Elite SEO</strong>, <strong>VIP</strong>, <strong>Turbo</strong> e <strong>Novas Musas</strong>. Cada vitrine tem um carrossel animado e, logo abaixo, todos os perfis lado a lado. Por fim, abra o perfil e toque em "Chamar no WhatsApp".</p>
<p>Você não precisa criar conta para ver perfis. Além disso, pode salvar favoritas no próprio aparelho, sem cadastro.</p>
<h2>Para quem anuncia</h2>
<p>Crie sua conta, confirme o e-mail e publique seu anúncio com fotos e vídeos. O primeiro anúncio tem ${TRIAL_DAYS} dias grátis. No painel você acompanha o tempo restante com contagem regressiva ao vivo, as visitas e os cliques no WhatsApp.</p>
<h2>Moderação e segurança</h2>
<p>Todos os anúncios passam por regras automáticas e revisão humana. Perfis denunciados por suspeita grave são ocultados até a análise. Saiba mais no nosso <a href="/seguranca">guia de segurança</a>.</p>
<p><a class="btn" href="/">Explorar as musas</a></p>`,
  },
  {
    path: '/seguranca',
    title: 'Segurança e Dicas para Encontros Seguros | Musa Privé',
    description: 'Dicas de segurança para encontros com acompanhantes: evite golpes do Pix antecipado, prefira perfis verificados e saiba como denunciar na Musa Privé.',
    h1: 'Segurança e <em>encontros seguros</em>',
    focus: 'encontros seguros',
    body: `<p class="lead">Na Musa Privé, <strong>encontros seguros</strong> são prioridade. Por isso, reunimos aqui as regras da plataforma e as melhores práticas para clientes e anunciantes.</p>
<h2>Dicas para clientes</h2>
<ul>${SAFETY_TIPS.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
<h2>Dicas para anunciantes</h2>
<ul><li>Use um número de WhatsApp exclusivo para o trabalho.</li><li>Compartilhe sua localização com uma pessoa de confiança antes de cada encontro.</li><li>Não envie documentos ou endereço residencial por mensagem.</li><li>Ative a verificação em duas etapas no WhatsApp.</li></ul>
<h2>Como protegemos a plataforma</h2>
<p>Usamos conexão criptografada (HTTPS), regras de acesso no banco de dados, limite de tentativas contra robôs, verificação de duplicidade por conta, telefone e aparelho, e moderação de conteúdo. Além disso, denúncias de suspeita de menor de idade ou exploração ocultam o anúncio até revisão humana.</p>
<h2>Como denunciar</h2>
<p>Em qualquer perfil, toque em <strong>Denunciar</strong>. Em casos envolvendo menores, denuncie também à <a href="https://new.safernet.org.br/denuncie" target="_blank" rel="noopener">SaferNet Brasil</a> ou ao Disque 100. Veja também os <a href="/termos-de-uso">Termos de Uso</a> e as <a href="/perguntas-frequentes">perguntas frequentes</a>.</p>`,
  },
  {
    path: '/perguntas-frequentes',
    title: 'Perguntas Frequentes sobre a Musa Privé | FAQ',
    description: 'Tire suas dúvidas: como contatar acompanhantes, quanto custa anunciar, como funciona o teste grátis de 45 dias, planos, pagamentos e privacidade de dados.',
    h1: 'Perguntas <em>frequentes</em>',
    focus: 'perguntas frequentes',
    body: `<p class="lead">Reunimos as <strong>perguntas frequentes</strong> de clientes e anunciantes da Musa Privé. Não achou sua resposta? Fale com a gente na página de <a href="/contato">contato</a>.</p>
${HOME_FAQ.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('\n')}
<details><summary>Posso ter mais de um anúncio?</summary><p>Cada conta pode ter um anúncio ativo. Isso mantém a vitrine organizada e evita perfis duplicados.</p></details>
<details><summary>Os dias de um plano se acumulam?</summary><p>Sim. Ao contratar antes do vencimento, os dias do plano são somados ao prazo restante.</p></details>
<details><summary>Como sei que um perfil é verdadeiro?</summary><p>Prefira perfis com selo "Verificada" e denuncie qualquer suspeita. A moderação analisa as denúncias diariamente.</p></details>`,
    jsonLd: [faqLd([...HOME_FAQ, { q: 'Posso ter mais de um anúncio?', a: 'Cada conta pode ter um anúncio ativo. Isso mantém a vitrine organizada e evita perfis duplicados.' }, { q: 'Os dias de um plano se acumulam?', a: 'Sim. Ao contratar antes do vencimento, os dias do plano são somados ao prazo restante.' }])],
  },
  {
    path: '/sobre',
    title: 'Sobre a Musa Privé: Plataforma Premium de Anúncios',
    description: 'Conheça a Musa Privé, plataforma premium de anúncios de acompanhantes de luxo no Brasil, com foco em segurança, discrição e perfis verificados.',
    h1: 'Sobre a <em>Musa Privé</em>',
    focus: 'Musa Privé',
    body: `<p class="lead">A <strong>Musa Privé</strong> é uma plataforma premium de classificados para acompanhantes adultas, criada para unir beleza, tecnologia e segurança.</p>
<p>Nosso papel é exclusivamente de <strong>divulgação</strong>. Não agenciamos, não intermediamos encontros e não recebemos qualquer valor combinado entre clientes e anunciantes. A receita da plataforma vem apenas dos planos de destaque.</p>
<h2>Nossos compromissos</h2>
<ul><li>Somente pessoas maiores de 18 anos, anunciando por vontade própria.</li><li>Tolerância zero a exploração, tráfico ou envolvimento de menores.</li><li>Respeito à privacidade de todos, de acordo com a LGPD.</li><li>Transparência nos preços e nos prazos.</li></ul>
<p>Saiba mais em <a href="/como-funciona">como funciona</a> e <a href="/seguranca">segurança</a>.</p>`,
  },
  {
    path: '/contato',
    title: 'Contato e Suporte | Musa Privé',
    description: 'Fale com o suporte da Musa Privé: dúvidas sobre anúncios, planos, pagamentos, exclusão de dados (LGPD) e denúncias. Atendimento pelo WhatsApp oficial.',
    h1: 'Contato e <em>suporte</em>',
    focus: 'contato',
    body: `<p class="lead">Precisa de ajuda? Entre em <strong>contato</strong> com o suporte da Musa Privé pelo nosso canal oficial no WhatsApp.</p>
<p><a class="btn" href="https://chat.whatsapp.com/FBcMKSuPmLU3bbMWyp19xp" target="_blank" rel="noopener">Falar com o suporte</a></p>
<h2>Assuntos mais comuns</h2>
<ul><li><strong>Pagamentos:</strong> a liberação é automática após a aprovação do Mercado Pago.</li><li><strong>Exclusão de dados (LGPD):</strong> você pode excluir sua conta no próprio painel, em "Minha conta".</li><li><strong>Denúncias:</strong> use o botão "Denunciar" no perfil. Casos graves: SaferNet ou Disque 100.</li></ul>
<p>Antes de escrever, confira as <a href="/perguntas-frequentes">perguntas frequentes</a>.</p>`,
  },
  {
    path: '/termos-de-uso',
    title: 'Termos de Uso | Musa Privé',
    description: 'Termos de Uso da Musa Privé: regras para clientes e anunciantes, idade mínima de 18 anos, teste grátis de 45 dias, planos e conteúdo proibido.',
    h1: 'Termos de <em>Uso</em>',
    focus: 'termos de uso',
    body: `<p>Estes <strong>Termos de Uso</strong> regulam o acesso ao site musaprive.net ("Musa Privé"). Ao usar o site, você declara ter lido e aceito estas regras.</p>
<p><em>Última atualização: ${UPDATED_BR}.</em></p>
<h2>1. Natureza do serviço</h2><p>A Musa Privé é uma plataforma de anúncios classificados. Não agencia, não intermedeia, não organiza encontros e não recebe valores combinados entre usuários. Cada anunciante é a única responsável pelo conteúdo que publica e pelos serviços que oferece.</p>
<h2>2. Idade mínima</h2><p>O acesso e a publicação de anúncios são permitidos somente a maiores de 18 anos. Qualquer indício de envolvimento de menores leva à remoção imediata, banimento e comunicação às autoridades.</p>
<h2>3. Cadastro e conta</h2><p>A anunciante deve informar dados verdadeiros, manter a senha em sigilo e confirmar o e-mail. Cada conta pode manter um anúncio ativo.</p>
<h2>4. Teste grátis de ${TRIAL_DAYS} dias</h2><p>O primeiro anúncio tem ${TRIAL_DAYS} dias gratuitos, concedidos uma única vez por pessoa. Para impedir abusos, verificamos conta, e-mail, telefone, aparelho e rede. Tentativas de burlar o limite resultam em bloqueio.</p>
<h2>5. Planos, prazos e exclusão</h2><p>Os planos pagos acrescentam dias ao prazo do anúncio, contados pelo horário oficial do servidor (Brasília). Ao fim do prazo, o anúncio sai do ar e fica guardado até a contratação de um plano. A anunciante pode excluir o anúncio e suas mídias a qualquer momento pelo painel. Pagamentos estornados ou contestados removem os dias concedidos.</p>
<h2>6. Conteúdo proibido</h2><ul><li>Qualquer referência a menores de idade.</li><li>Exploração, coerção, tráfico de pessoas ou anúncios em nome de terceiros.</li><li>Drogas ilícitas, armas, violência ou apologia ao crime.</li><li>Fotos de outra pessoa ou montagens enganosas.</li><li>Pedidos de pagamento antecipado ou qualquer tipo de golpe.</li><li>Links, spam ou contatos fora dos campos próprios.</li></ul>
<h2>7. Moderação</h2><p>Podemos editar, ocultar, suspender ou excluir anúncios que violem estes termos, sem aviso prévio e sem reembolso em casos de violação.</p>
<h2>8. Responsabilidades</h2><p>Os usuários são responsáveis por suas interações. Recomendamos seguir o nosso <a href="/seguranca">guia de segurança</a>.</p>
<h2>9. Privacidade</h2><p>O tratamento de dados segue a <a href="/politica-de-privacidade">Política de Privacidade</a> e a <a href="https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm" target="_blank" rel="noopener">Lei Geral de Proteção de Dados (Lei 13.709/2018)</a>.</p>
<h2>10. Alterações e foro</h2><p>Estes termos podem ser atualizados a qualquer momento. Fica eleito o foro do domicílio do consumidor, nos termos da legislação brasileira.</p>`,
  },
  {
    path: '/politica-de-privacidade',
    title: 'Política de Privacidade (LGPD) | Musa Privé',
    description: 'Política de Privacidade da Musa Privé conforme a LGPD: quais dados coletamos, por quê, por quanto tempo, com quem compartilhamos e seus direitos.',
    h1: 'Política de <em>Privacidade</em>',
    focus: 'política de privacidade',
    body: `<p>Esta <strong>Política de Privacidade</strong> explica como a Musa Privé trata dados pessoais, em conformidade com a Lei Geral de Proteção de Dados (LGPD).</p>
<p><em>Última atualização: ${UPDATED_BR}.</em></p>
<h2>1. Dados que coletamos</h2><ul><li><strong>Visitantes:</strong> dados técnicos de navegação (IP aproximado, tipo de aparelho) e preferências salvas no próprio navegador (ex.: favoritas).</li><li><strong>Anunciantes:</strong> nome, e-mail, dados do anúncio (nome artístico, idade, cidade, WhatsApp, fotos e vídeos) e histórico de pagamentos.</li><li><strong>Segurança:</strong> identificadores de aparelho e rede, armazenados apenas em forma de hash criptográfico com sal.</li></ul>
<h2>2. Finalidades</h2><p>Exibir anúncios, controlar prazos e planos, prevenir fraudes (como uso repetido do teste grátis), cumprir obrigações legais e melhorar o site.</p>
<h2>3. Bases legais</h2><p>Execução de contrato, legítimo interesse (segurança e prevenção a fraudes), cumprimento de obrigação legal e consentimento, quando aplicável.</p>
<h2>4. Compartilhamento</h2><p>Usamos provedores essenciais: Google Firebase (contas e banco de dados), Cloudinary (fotos e vídeos), Mercado Pago (pagamentos) e Vercel (hospedagem). Não vendemos dados pessoais.</p>
<h2>5. Retenção</h2><p>Anúncios vencidos ficam fora do ar e guardados até a renovação ou até a anunciante pedir a exclusão pelo painel, quando são excluídos com suas mídias. Registros de pagamento e de segurança são mantidos pelo prazo legal. Hashes do teste grátis são mantidos para impedir abusos.</p>
<h2>6. Seus direitos</h2><p>Você pode acessar, corrigir e excluir seus dados. A exclusão completa da conta está disponível no painel, em "Minha conta". Para outros pedidos, use a página de <a href="/contato">contato</a>.</p>
<h2>7. Segurança</h2><p>Aplicamos criptografia em trânsito (HTTPS), regras de acesso por usuário, limite de tentativas e registro de auditoria das ações administrativas.</p>
<h2>8. Cookies</h2><p>Veja a <a href="/politica-de-cookies">Política de Cookies</a>.</p>`,
  },
  {
    path: '/politica-de-cookies',
    title: 'Política de Cookies | Musa Privé',
    description: 'Política de Cookies da Musa Privé: quais cookies e armazenamento local usamos (sessão, segurança, preferências), para que servem e como desativá-los.',
    h1: 'Política de <em>Cookies</em>',
    focus: 'política de cookies',
    body: `<p>Esta <strong>Política de Cookies</strong> descreve as tecnologias de armazenamento usadas pela Musa Privé.</p>
<h2>Cookies essenciais</h2><ul><li><strong>Sessão de login</strong> (Firebase Authentication): mantém você conectada.</li><li><strong>mp_did</strong>: identificador aleatório do aparelho, usado para segurança e para impedir o uso repetido do teste grátis.</li></ul>
<h2>Preferências (armazenamento local)</h2><ul><li><strong>mp_favs</strong>: suas favoritas, salvas apenas no seu aparelho.</li></ul>
<h2>Como desativar</h2><p>Você pode apagar cookies nas configurações do navegador. Porém, sem os cookies essenciais, o login e a publicação de anúncios não funcionam.</p>
<p>Mais detalhes na <a href="/politica-de-privacidade">Política de Privacidade</a>.</p>`,
  },
  {
    path: '/aviso-legal',
    title: 'Aviso Legal | Musa Privé',
    description: 'Aviso legal da Musa Privé: plataforma de anúncios para maiores de 18 anos, sem agenciamento ou intermediação. Conteúdo de responsabilidade das anunciantes.',
    h1: 'Aviso <em>legal</em>',
    focus: 'aviso legal',
    body: `<p>Este <strong>aviso legal</strong> esclarece a natureza do site Musa Privé.</p>
<p>O site é destinado exclusivamente a maiores de 18 anos e funciona como plataforma de anúncios classificados. A Musa Privé não agencia, não intermedeia, não organiza encontros e não participa de valores combinados entre usuários.</p>
<p>O conteúdo de cada anúncio é de responsabilidade exclusiva da anunciante, que declara ser maior de idade e anunciar por vontade própria. Qualquer violação pode ser denunciada no próprio perfil.</p>
<p>Leia também os <a href="/termos-de-uso">Termos de Uso</a> e a <a href="/politica-de-privacidade">Política de Privacidade</a>.</p>`,
  },
];


// Parágrafos finais que reforçam a palavra-chave e o tamanho mínimo do texto (padrão Yoast)
const EXTRA: Record<string, string> = {
  '/acompanhantes': `<h2>Por que buscar acompanhantes por cidade</h2><p>Buscar <strong>acompanhantes por cidade</strong> economiza tempo e aumenta a segurança, porque você vê apenas quem atende na sua região. Cada página mostra os perfis ativos agora, com bairros, valores e estilo. Assim, a escolha fica rápida e tranquila.</p>`,
  '/anuncie': `<h2>Dúvidas comuns de quem vai anunciar como acompanhante</h2><p>Antes de <strong>anunciar como acompanhante</strong>, tenha em mãos fotos recentes, seu WhatsApp de trabalho e uma descrição sincera. Perfis completos recebem mais contatos. Além disso, fotos tiradas com boa luz e sem filtros exagerados passam mais confiança. Em resumo: quanto mais verdadeiro o anúncio, mais clientes de qualidade ele atrai.</p>`,
  '/planos': `<h2>Qual dos planos para anunciantes escolher?</h2><p>Se você está começando, use o teste grátis e observe as visitas no painel. Depois, compare os <strong>planos para anunciantes</strong>: o Turbo dá o primeiro empurrão, o VIP traz confiança e o Elite SEO coloca você no topo e no Google. Por isso, muitas anunciantes começam no Turbo e sobem para o Elite quando a agenda enche.</p>`,
  '/como-funciona': `<h2>Resumo: como funciona o site de acompanhantes</h2><p>Em poucas palavras, <strong>como funciona o site de acompanhantes</strong> Musa Privé: o cliente encontra, conversa direto e combina tudo com a anunciante. A plataforma cuida da vitrine, da segurança e da moderação. Ou seja, cada um faz a sua parte, com transparência e discrição.</p>`,
  '/seguranca': `<h2>Encontros seguros começam pela escolha certa</h2><p>Para ter <strong>encontros seguros</strong>, escolha perfis completos, converse antes pelo WhatsApp e desconfie de qualquer pressa ou pedido de dinheiro adiantado. Além disso, combine local e horário com clareza. Se algo parecer estranho, denuncie: a sua denúncia protege toda a comunidade.</p>`,
  '/perguntas-frequentes': `<h2>Ainda tem dúvidas?</h2><p>Atualizamos estas <strong>perguntas frequentes</strong> sempre que surge uma dúvida nova de clientes ou anunciantes. Se a sua pergunta não está aqui, fale com o suporte pela página de <a href="/contato">contato</a>. Responderemos o mais rápido possível.</p>`,
  '/sobre': `<h2>Nossa história</h2><p>A <strong>Musa Privé</strong> nasceu da vontade de oferecer um espaço bonito, organizado e seguro para anúncios adultos no Brasil. Em vez de classificados confusos, criamos vitrines por plano, páginas por cidade e um painel simples para as anunciantes. Além disso, investimos em tecnologia contra golpes, perfis falsos e abusos.</p><h2>O que nos diferencia</h2><p>Na Musa Privé, o visual premium caminha junto com regras claras: prazos transparentes, pagamento seguro e moderação ativa. Por isso, tanto clientes quanto anunciantes encontram aqui um ambiente de confiança.</p>`,
  '/contato': `<h2>Horário e prazos de resposta</h2><p>O <strong>contato</strong> pelo WhatsApp é respondido todos os dias, normalmente em poucas horas. Pedidos sobre dados pessoais (LGPD) são tratados em até 15 dias, conforme a lei. Denúncias graves têm prioridade máxima e são analisadas no mesmo dia.</p><h2>Antes de entrar em contato</h2><p>Para agilizar, informe o nome do anúncio, a cidade e, se for sobre pagamento, a data e o valor. Assim, conseguimos localizar tudo rapidamente e resolver na primeira mensagem. Obrigado por fazer parte da Musa Privé.</p>`,
  '/termos-de-uso': `<h2>11. Aceite dos termos de uso</h2><p>Ao criar conta, publicar ou navegar no site, você confirma que leu e concorda com estes <strong>termos de uso</strong>. Se não concordar com alguma regra, não utilize a plataforma.</p>`,
  '/politica-de-privacidade': `<h2>9. Encarregado de dados (DPO)</h2><p>Dúvidas sobre esta <strong>política de privacidade</strong> ou sobre o tratamento dos seus dados podem ser enviadas pelo canal de <a href="/contato">contato</a>, indicando "LGPD" no assunto. Responderemos em até 15 dias.</p><h2>10. Transferência internacional</h2><p>Alguns provedores, como Google e Cloudinary, podem armazenar dados fora do Brasil. Nesses casos, exigimos garantias adequadas de proteção, conforme os artigos 33 a 36 da LGPD.</p><h2>11. Atualizações desta política</h2><p>Esta política pode mudar para refletir novas funções ou exigências legais. A data no início da página indica a versão em vigor.</p>`,
  '/politica-de-cookies': `<h2>Cookies de terceiros</h2><p>Não usamos cookies de publicidade nem rastreadores de redes sociais. Os únicos serviços externos que podem gravar dados técnicos são o Google Firebase (login) e o Cloudflare Turnstile (proteção anti-robô), sempre para segurança e funcionamento do site.</p><h2>Atualizações da política de cookies</h2><p>Esta <strong>política de cookies</strong> é revisada sempre que um novo recurso passa a usar armazenamento no navegador. Assim, você sabe exatamente o que fica salvo no seu aparelho.</p>`,
  '/aviso-legal': `<h2>Limitação de responsabilidade</h2><p>Este <strong>aviso legal</strong> também esclarece que a Musa Privé não garante a veracidade absoluta de cada informação publicada pelas anunciantes, embora aplique moderação ativa. Os usuários devem agir com prudência e seguir as dicas da página de <a href="/seguranca">segurança</a>.</p><h2>Propriedade intelectual</h2><p>A marca, o logotipo e o layout da Musa Privé são protegidos. As fotos pertencem às respectivas anunciantes e não podem ser copiadas ou reutilizadas sem autorização.</p>`,
};

const PAGES: PageDef[] = PAGES_BASE.map((p) => (EXTRA[p.path] ? { ...p, body: p.body + EXTRA[p.path] } : p));

// Landing pages de cidade
function cityPage(c: City): PageDef {
  const near = CITIES.filter((x) => x.uf === c.uf && x.slug !== c.slug).slice(0, 6);
  const others = near.length ? near : CITIES.filter((x) => x.slug !== c.slug).slice(0, 6);
  const bairros = c.bairros.join(', ');
  const faq = [
    { q: `Como encontrar acompanhantes em ${c.name}?`, a: `Veja a lista de perfis desta página ou abra a vitrine da Musa Privé filtrada por ${c.name}. Depois, toque em "Chamar no WhatsApp" no perfil escolhido.` },
    { q: `Quais bairros de ${c.name} têm mais anúncios?`, a: `Os anúncios em ${c.name} se concentram em bairros como ${c.bairros.slice(0, 4).join(', ')}. Use o filtro de bairro na busca para refinar.` },
    { q: `É seguro procurar garotas de programa em ${c.name} pela Musa Privé?`, a: `Sim. Os anúncios de ${c.name} passam por moderação, só maiores de 18 anos podem anunciar e qualquer perfil suspeito pode ser denunciado. Nunca faça pagamento antecipado.` },
    { q: `Como anunciar em ${c.name}?`, a: `Crie sua conta, publique o anúncio informando ${c.name} como cidade e ganhe ${TRIAL_DAYS} dias grátis.` },
    { q: `Procurando GP ou garota de programa em ${c.name}?`, a: `Na Musa Privé você encontra garotas de programa, GP e acompanhantes de luxo em ${c.name} com fotos reais e contato direto no WhatsApp.` },
    { q: `Pago para mudar meu anúncio para ${c.name}?`, a: `Não. Na Musa Privé a mudança de cidade é sempre grátis, e a agenda de turnê mostra seu perfil em ${c.name} nos dias em que você estiver aqui.` },
  ];
  const aliases = cityAliases(c.slug);
  return {
    path: `/acompanhantes/${c.slug}`,
    title: `Acompanhantes em ${c.name} - ${c.uf} | Musa Privé`.slice(0, 60),
    description: `Acompanhantes em ${c.name} com fotos reais e contato direto no WhatsApp. Perfis verificados em ${c.bairros.slice(0, 2).join(' e ')}. Veja quem está online agora.`.slice(0, 156),
    h1: `Acompanhantes em <em>${c.name}</em>`,
    focus: `acompanhantes em ${c.name}`,
    breadcrumb: [{ name: 'Cidades', path: '/acompanhantes' }],
    scripts: ['/seo/city.js'],
    jsonLd: [faqLd(faq)],
    body: `<p class="lead">Procurando <strong>acompanhantes em ${c.name}</strong>? Aqui você encontra perfis de ${c.name} - ${c.uf} com fotos reais, descrição completa e contato direto pelo WhatsApp. Os perfis Elite SEO aparecem primeiro, seguidos de VIP, Turbo e novas musas.</p>
<h2>Musas disponíveis em ${c.name}</h2>
<div id="perfis-cidade" class="grid" data-city="${c.slug}" data-project="${firebaseCfg.projectId}" data-key="${firebaseCfg.apiKey}"><p class="empty">Carregando perfis de ${c.name}...</p></div>
<p style="text-align:center;margin-top:18px"><a class="btn gold" href="/?cidade=${c.slug}#vitrine">Ver vitrine completa de ${c.name}</a></p>
<h2>Acompanhantes, garotas de programa e modelos VIP em ${c.name}</h2>
<p>Quem busca <strong>garotas de programa em ${c.name}</strong> ou acompanhantes VIP em ${c.state} encontra aqui uma vitrine organizada e segura. Cada anúncio mostra idade, região de atendimento, cachê e estilo. Assim, você compara as opções com calma e escolhe com confiança. Além disso, os perfis com selo de verificação passaram por checagem da moderação.</p>
<h2>Bairros mais procurados em ${c.name}</h2>
<p>Em ${c.name}, os anúncios costumam se concentrar em regiões como ${bairros}. Por isso, use o filtro de bairro na busca para encontrar alguém perto de você. Além disso, muitos perfis indicam se atendem em local próprio, hotel ou eventos.</p>
<h2>GP, garotas de programa e acompanhantes de luxo em ${c.name}</h2>
<p>Não importa como você procura: ${[...aliases.map((a) => `"acompanhantes ${a}"`), `"GP ${c.name}"`, `"garotas de programa ${c.name}"`, `"acompanhantes de luxo ${c.name}"`, `"profissionais do sexo em ${c.name}"`].join(', ')} ou até "puta em ${c.name}" levam você à mesma vitrine organizada e segura. Use o filtro <strong>Disponível agora</strong> para ver quem está atendendo neste momento e o filtro <strong>Perto de mim</strong> para ver primeiro quem está mais próximo.</p>
<p>Musas de outras cidades também chegam em turnê: pela agenda de turnê, o perfil aparece aqui em ${c.name} nos dias em que ela estiver na cidade. Acompanhe as <a href="/novidades">novidades da Musa</a> para saber quem está chegando.</p>
<h2>Como escolher com segurança em ${c.name}</h2>
<ul>${SAFETY_TIPS.slice(0, 4).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
<p>Consulte também o nosso <a href="/seguranca">guia de segurança</a> completo.</p>
<h2>Anuncie em ${c.name}</h2>
<p>É acompanhante em ${c.name} ou região? Então crie seu perfil em minutos e ganhe <strong>${TRIAL_DAYS} dias grátis</strong>. Mudar de cidade é <strong>sempre grátis</strong>, e a Musa IA escreve o texto de SEO do seu perfil sozinha. Depois, se quiser aparecer no topo desta página e nos posts diários, conheça os <a href="/planos">planos Turbo, VIP e Elite SEO</a>.</p>
<p><a class="btn" href="/?anunciar=1">Anunciar em ${c.name}</a></p>
<h2>Perguntas frequentes sobre ${c.name}</h2>
${faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}
<h2>Outras cidades ${near.length ? `em ${c.state}` : 'atendidas'}</h2>
${cityLinks(others)}
<p>Veja todas as cidades na página de <a href="/acompanhantes">acompanhantes por cidade</a>. Informações gerais sobre ${c.name}: <a href="https://pt.wikipedia.org/wiki/${encodeURIComponent(c.name.replace(/ /g, '_'))}" target="_blank" rel="noopener">Wikipédia</a>.</p>`,
  };
}

const sitemapHtml: PageDef = {
  path: '/mapa-do-site',
  title: 'Mapa do Site | Musa Privé',
  description: 'Mapa do site da Musa Privé com todas as páginas: cidades atendidas, planos, como anunciar, segurança, perguntas frequentes, termos e políticas.',
  h1: 'Mapa do <em>site</em>',
  focus: 'mapa do site',
  body: `<p>Este <strong>mapa do site</strong> lista todas as páginas públicas da Musa Privé.</p>
<h2>Páginas principais</h2><ul>${[...PAGES].map((p) => `<li><a href="${p.path}">${p.h1.replace(/<[^>]+>/g, '')}</a></li>`).join('')}</ul>
<h2>Cidades</h2>${cityLinks(CITIES)}
<p>Versões para buscadores: <a href="/sitemap.xml">sitemap.xml</a> · <a href="/sitemap.txt">sitemap.txt</a>.</p>`,
};

// ---------------------------------------------------------------------------
// Validação Yoast
// ---------------------------------------------------------------------------
export function yoastCheck(p: PageDef): string[] {
  const issues: string[] = [];
  const text = p.body.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const firstP = (p.body.match(/<p[^>]*>([\s\S]*?)<\/p>/) || [])[1]?.replace(/<[^>]+>/g, '') || '';
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (p.title.length > 60) issues.push(`título com ${p.title.length} caracteres (máx. 60)`);
  if (p.description.length < 120 || p.description.length > 156) issues.push(`meta description com ${p.description.length} caracteres (ideal 120–156)`);
  if (!norm(p.title).includes(norm(p.focus).split(' ')[0])) issues.push('palavra-chave fora do título');
  if (!norm(firstP).includes(norm(p.focus))) issues.push('palavra-chave fora do primeiro parágrafo');
  if (!/href="\//.test(p.body)) issues.push('sem links internos');
  const words = text.split(' ').length;
  const minWords = p.path.startsWith('/acompanhantes/') || ['/', '/anuncie', '/planos', '/acompanhantes', '/termos-de-uso', '/politica-de-privacidade'].includes(p.path) ? 300 : 150;
  if (words < minWords) issues.push(`texto com ${words} palavras (mínimo ${minWords})`);
  const occurrences = norm(text).split(norm(p.focus)).length - 1;
  if (p.focus && occurrences < 2) issues.push('palavra-chave aparece menos de 2 vezes no texto');
  return issues;
}

// ---------------------------------------------------------------------------
// Escrita dos arquivos
// ---------------------------------------------------------------------------
function write(rel: string, content: string) {
  const f = path.join(PUB, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
}

export function generate() {
  const all = [...PAGES, sitemapHtml, ...CITIES.map(cityPage)];
  let warnings = 0;
  for (const p of all) {
    const issues = yoastCheck(p);
    if (issues.length && p.path !== '/mapa-do-site') {
      warnings++;
      console.warn(`[yoast] ${p.path}: ${issues.join('; ')}`);
    }
    // Páginas de cidade: o modelo fica em /seo/cidades e o servidor publica em /acompanhantes/{cidade}
    // já com os perfis da cidade no HTML (o Google vê as musas sem precisar rodar JavaScript).
    const rel = p.path.startsWith('/acompanhantes/') ? `seo/cidades/${p.path.slice('/acompanhantes/'.length)}` : p.path.replace(/^\//, '');
    write(`${rel}.html`, layout(p));
  }

  // 404
  write('404.html', layout({ path: '/404', title: 'Página não encontrada | Musa Privé', description: 'A página que você procura não existe ou foi removida. Volte ao início da Musa Privé e veja as acompanhantes disponíveis agora.', h1: 'Página não <em>encontrada</em>', focus: '', noindex: true, body: '<p>O endereço pode ter mudado ou o anúncio expirou.</p><p><a class="btn gold" href="/">Voltar ao início</a> &nbsp; <a href="/acompanhantes">Ver cidades</a></p>' }));

  // Sitemaps
  const urls = [...STATIC_PAGES, ...CITY_PAGES];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.map((u) => `  <url><loc>${SITE_URL}${u.path === '/' ? '/' : u.path}</loc><lastmod>${TODAY}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority.toFixed(1)}</priority>${u.path === '/' ? `<image:image><image:loc>${SITE_URL}/brand/hero.jpg</image:loc><image:title>Musa Privé — acompanhantes de luxo</image:title></image:image>` : ''}</url>`).join('\n')}\n</urlset>\n`;
  write('sitemap-paginas.xml', xml);
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <sitemap><loc>${SITE_URL}/sitemap-paginas.xml</loc><lastmod>${TODAY}</lastmod></sitemap>\n  <sitemap><loc>${SITE_URL}/sitemap-perfis.xml</loc><lastmod>${TODAY}</lastmod></sitemap>\n</sitemapindex>\n`);
  write('sitemap.txt', urls.map((u) => `${SITE_URL}${u.path === '/' ? '/' : u.path}`).join('\n') + '\n');
  write('robots.txt', `# Musa Privé — robots.txt
User-agent: *
Allow: /
# O Google precisa ler a vitrine para ver as fotos da página inicial
Allow: /api/vitrine
Disallow: /api/
Disallow: /seo/cidades/
Disallow: /*?painel=
Disallow: /*?pagamento=
Disallow: /*?admin=

# Bloqueia robôs de IA e raspadores agressivos (protege as fotos das anunciantes)
User-agent: GPTBot
Disallow: /
User-agent: CCBot
Disallow: /
User-agent: Bytespider
Disallow: /
User-agent: PetalBot
Disallow: /

Sitemap: ${SITE_URL}/sitemap.xml
Sitemap: ${SITE_URL}/sitemap-paginas.xml
Sitemap: ${SITE_URL}/sitemap-perfis.xml
Sitemap: ${SITE_URL}/sitemap.txt
`);
  write('manifest.webmanifest', JSON.stringify({
    name: 'Musa Privé — Acompanhantes de Luxo', short_name: 'Musa Privé', lang: 'pt-BR', start_url: '/', display: 'standalone',
    background_color: '#070707', theme_color: '#070707',
    icons: [{ src: '/favicon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/favicon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
  }, null, 2));
  write('humans.txt', `/* EQUIPE */\nSite: Musa Privé\nURL: ${SITE_URL}\nIdioma: Português (Brasil)\nAtualizado: ${TODAY}\n`);
  write('.well-known/security.txt', `Contact: https://chat.whatsapp.com/FBcMKSuPmLU3bbMWyp19xp\nExpires: ${new Date(Date.now() + 365 * 86400000).toISOString()}\nPreferred-Languages: pt, en\nCanonical: ${SITE_URL}/.well-known/security.txt\n`);

  // index.html: links de cidades + JSON-LD (Organization, WebSite, FAQ)
  const idxPath = path.join(ROOT, 'index.html');
  let idx = fs.readFileSync(idxPath, 'utf8');
  const links = CITIES.map((c) => `<a href="/acompanhantes/${c.slug}">Acompanhantes em ${c.name}</a>`).join(' · ');
  idx = idx.replace(/<p><!--CITY_LINKS-->[\s\S]*?<\/p>/, `<p><!--CITY_LINKS-->${links}<!--/CITY_LINKS--></p>`);
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: SITE_NAME, url: `${SITE_URL}/`, logo: `${SITE_URL}/brand/logo.png`, image: `${SITE_URL}/og-image.jpg` },
      { '@type': 'WebSite', '@id': `${SITE_URL}/#site`, url: `${SITE_URL}/`, name: SITE_NAME, inLanguage: 'pt-BR', publisher: { '@id': `${SITE_URL}/#org` } },
      { '@type': 'FAQPage', mainEntity: HOME_FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    ],
  };
  idx = idx.replace(/<!--JSONLD_START-->[\s\S]*?<!--JSONLD_END-->/, `<!--JSONLD_START-->\n    ${ld(graph)}\n    <!--JSONLD_END-->`);
  fs.writeFileSync(idxPath, idx);

  console.log(`[seo] ${all.length} páginas, sitemaps, robots.txt e manifest gerados (${warnings} avisos Yoast).`);
  return { pages: all, warnings };
}

export const ALL_PAGE_DEFS = () => [...PAGES, ...CITIES.map(cityPage)];

if (process.argv[1] && /generate-seo/.test(process.argv[1])) generate();
