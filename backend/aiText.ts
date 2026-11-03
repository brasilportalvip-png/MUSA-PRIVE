/**
 * "Musa IA": textos de SEO do perfil e o POST ESTRATÉGICO DIÁRIO do site.
 * Este arquivo é puro (sem banco de dados) para poder ser testado.
 *
 * Regras que valem para tudo que a IA escreve:
 *  - elegante, persuasivo e SEM conteúdo sexual explícito (o Google pune e a IA recusa);
 *  - nunca inventa fatos: só usa os dados do anúncio e os números reais do site;
 *  - nada que remeta a menor de idade, exploração, drogas, golpes (mesma moderação do formulário);
 *  - sem telefone, links ou redes sociais no texto;
 *  - palavras-chave da estratégia: cidade + bairro + variações ("gp", "garotas de programa", abreviações).
 * Se a IA falhar ou devolver algo fora das regras, entra um texto-modelo pronto (o site nunca fica sem SEO).
 */
import { CITIES, CITY_BY_SLUG, City } from '../shared/cities.js';
import { CATEGORY_TERMS, cityKeywords, profileKeywords, advertiserKeywords, cityAliases } from '../shared/seoKeywords.js';
import { TourStop, formatStop, activeStop, upcomingStops, servesCity } from '../shared/tour.js';
import { slugify, TRIAL_DAYS, normalizePlanId } from '../shared/plans.js';
import { moderate, stripContacts, clean } from './sanitize.js';

// ---------------------------------------------------------------------------
// Filtros de segurança do texto gerado
// ---------------------------------------------------------------------------
const EXPLICIT = /\b(sexo (anal|oral)|anal(?![a-zà-ü])|oral(?![a-zà-ü])|boquete|chupa\w*|buceta|xoxota|xereca|pau\b|pica\b|rola\b|goz\w*|fod\w*|trans(a|ar|ando)\b|trep\w*|penetra\w*|nua\b|nudez|pelad\w*|peitos?\b|seios?\b|bunda|vagina|p[êe]nis|orgasmo|fetiche\w*|er[óo]tic\w*)/i;
const CONTACT = /(\+?\d[\d\s().-]{7,}\d)|(https?:\/\/)|(www\.)|(@[a-z0-9_.]{3,})/i;

/** O texto pode ir para a página? (sem explícito, sem contato, passa na moderação do site) */
export function safeText(s: string): boolean {
  if (!s) return false;
  if (EXPLICIT.test(s) || CONTACT.test(s)) return false;
  try { moderate(s); } catch { return false; }
  return true;
}

function tidy(s: unknown, max: number): string {
  return stripContacts(clean(s, max * 2)).replace(/\s+/g, ' ').trim().slice(0, max).trim();
}

/** Corta no limite sem quebrar palavra. */
export function cutWords(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1);
  const i = cut.lastIndexOf(' ');
  let out = (i > max * 0.6 ? cut.slice(0, i) : s.slice(0, max)).replace(/[\s,;:–-]+$/, '');
  // não termina em palavra solta ("com", "de", "e"...)
  for (let k = 0; k < 3; k++) out = out.replace(/\s+(com|de|do|da|dos|das|e|em|no|na|a|o|as|os|para|por|um|uma|que)$/i, '').replace(/[\s,;:–-]+$/, '');
  return out;
}

/** Meta description entre 120 e 155 caracteres (padrão Yoast). */
export function fitDescription(s: string, fillers: string[]): string {
  let d = s.replace(/\s+/g, ' ').trim();
  for (const f of fillers) {
    if (d.length >= 120) break;
    d = `${d.replace(/[.!]?$/, '.')} ${f}`.trim();
  }
  d = cutWords(d, 155);
  for (const extra of ['Acompanhantes de luxo na Musa Privé.', 'Perfis com fotos reais.', 'Discrição total.', 'Veja agora.']) {
    if (d.length >= 120) break;
    if (d.length + extra.length + 1 <= 155) d = `${d.replace(/[.!]?$/, '.')} ${extra}`;
  }
  return d;
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function hashtagsFrom(list: unknown, fallback: string[]): string[] {
  const raw = Array.isArray(list) ? list : [];
  const out = raw
    .map((h) => norm(String(h || '')).replace(/[^a-z0-9]/g, ''))
    .filter((h) => h.length >= 3 && h.length <= 30 && safeText(h));
  const all = [...new Set([...out, ...fallback])];
  return all.slice(0, 8);
}

/** Hash simples e estável (detecta se o anúncio mudou desde a última geração). */
export function stableHash(v: unknown): string {
  const s = JSON.stringify(v);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

// ---------------------------------------------------------------------------
// SEO do PERFIL
// ---------------------------------------------------------------------------
export interface ProfileAi {
  headline: string;
  pitch: string[];
  highlights: string[];
  faq: { q: string; a: string }[];
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
  shareTexts: string[];
  hashtags: string[];
  source: 'ia' | 'modelo';
  model?: string;
  sourceHash: string;
  generatedAt: number;
}

export interface ProfileInput {
  name: string;
  age?: number;
  category?: string;
  city?: string;
  uf?: string;
  citySlug?: string;
  location?: string;
  neighborhood?: string;
  services?: string[];
  tags?: string[];
  description?: string;
  price?: string;
  verified?: boolean;
  planId?: string;
  tour?: TourStop[];
}

export function profileSourceHash(p: ProfileInput): string {
  return stableHash([p.name, p.age, p.category, p.citySlug, p.city, p.neighborhood, p.services, p.tags, p.description, p.price, !!p.verified, normalizePlanId(p.planId), (p.tour || []).map((s) => [s.citySlug, s.from, s.to])]);
}

function cityLabel(p: ProfileInput) {
  const city = (p.citySlug && CITY_BY_SLUG[p.citySlug]) || null;
  const name = city?.name || p.city || String(p.location || '').split(',')[0].trim() || 'sua cidade';
  const uf = city?.uf || p.uf || '';
  return { city, name, uf, full: uf ? `${name} - ${uf}` : name };
}

export function buildProfilePrompt(p: ProfileInput, nowMs: number): string {
  const c = cityLabel(p);
  const kws = profileKeywords(p).slice(0, 12);
  const stops = upcomingStops(p, nowMs).map(formatStop);
  const data = {
    nome: p.name,
    idade: p.age,
    categoria: CATEGORY_TERMS[p.category || 'acompanhantes'] || 'acompanhantes',
    cidade: c.full,
    bairro: p.neighborhood || null,
    atendimento: (p.services || []).filter((s) => !EXPLICIT.test(s)).slice(0, 12),
    estilo: (p.tags || []).slice(0, 10),
    texto_da_anunciante: String(p.description || '').slice(0, 900),
    cache: p.price || null,
    verificada: !!p.verified,
    agenda_de_turne: stops,
  };
  return `Você é o redator de SEO e copywriter da Musa Privé (musaprive.net), plataforma premium de anúncios de acompanhantes adultas (18+) no Brasil. Tom: luxo, elegância, discrição e desejo, sempre respeitoso.

Escreva os textos da página de perfil desta anunciante.

REGRAS OBRIGATÓRIAS:
1. Nada sexualmente explícito: sem atos, partes do corpo ou palavrões. Sugira charme, companhia, experiência e exclusividade.
2. Não invente nada. Use só os DADOS abaixo. Se "verificada" for false, não diga que é verificada. Não invente idade, preço, bairro, serviços ou avaliações.
3. Nunca use palavras que remetam a menor de idade (ex.: novinha, ninfeta, colegial, teen).
4. Sem telefone, link, @ ou nome de rede social.
5. Português do Brasil, frases curtas e fáceis de ler no celular.
6. Use de forma natural estas palavras-chave (sem repetir demais): ${kws.join('; ')}.
7. A primeira frase do primeiro parágrafo deve conter "acompanhante em ${c.name}".
8. Se houver agenda de turnê, mencione as cidades e datas com naturalidade.

DADOS:
${JSON.stringify(data, null, 2)}

Responda SOMENTE com este JSON:
{"headline":"frase de impacto de até 80 caracteres","pitch":["parágrafo 1 com 2 ou 3 frases","parágrafo 2 com 2 ou 3 frases"],"highlights":["3 a 5 destaques curtos, até 50 caracteres cada"],"faq":[{"q":"pergunta que um cliente faria","a":"resposta curta e verdadeira"}],"seoTitle":"até 60 caracteres com o nome e a cidade","seoDescription":"entre 130 e 155 caracteres, com a cidade e um convite ao contato","shareTexts":["3 textos de até 200 caracteres para a anunciante divulgar o perfil no X e no Telegram, sem link"],"hashtags":["5 a 8 hashtags sem #"]}`;
}

export function fallbackProfileAi(p: ProfileInput, nowMs: number): ProfileAi {
  const c = cityLabel(p);
  const cat = CATEGORY_TERMS[p.category || 'acompanhantes'] || 'acompanhantes';
  const where = p.neighborhood ? `${p.neighborhood}, ${c.full}` : c.full;
  const stop = activeStop(p, nowMs);
  const nextStops = upcomingStops(p, nowMs).filter((s) => s !== stop).slice(0, 3).map(formatStop);
  const pitch = [
    `${p.name} é acompanhante em ${c.name}${p.neighborhood ? `, com atendimento na região de ${p.neighborhood}` : ''}. Elegância, discrição e uma companhia marcante para quem valoriza bons momentos.`,
    `${stop && stop.citySlug !== p.citySlug ? `Agora em turnê por ${stop.city}. ` : ''}${nextStops.length ? `Próximas cidades: ${nextStops.join('; ')}. ` : ''}Veja as fotos reais e chame ${p.name} direto no WhatsApp, sem intermediários.`,
  ];
  const highlights = [
    p.verified ? 'Perfil verificado' : 'Fotos reais',
    'Contato direto no WhatsApp',
    p.neighborhood ? `Atende em ${p.neighborhood}` : `Atende em ${c.name}`,
    ...(p.services || []).filter((s) => !EXPLICIT.test(s)).slice(0, 2),
  ].slice(0, 5);
  const faq = [
    { q: `Como falar com ${p.name}?`, a: `Toque em "Chamar no WhatsApp" no perfil. O contato é direto com ${p.name}, sem intermediários.` },
    { q: `${p.name} atende em quais regiões de ${c.name}?`, a: p.neighborhood ? `${p.name} indica atendimento na região de ${p.neighborhood}, em ${c.full}. Confirme os detalhes pelo WhatsApp.` : `${p.name} atende em ${c.full}. Confirme os detalhes pelo WhatsApp.` },
    { q: 'É preciso pagar algo antes?', a: 'Não. Nunca faça pagamento antecipado. A Musa Privé não intermedeia encontros nem valores.' },
  ];
  const seoTitle = cutWords(`${p.name}, acompanhante em ${c.full} | Musa Privé`, 60);
  const seoDescription = fitDescription(`${p.name}${p.age ? `, ${p.age} anos,` : ''} ${cat === 'acompanhantes' ? 'acompanhante' : cat} em ${where}. Fotos reais e contato direto no WhatsApp.`, ['Discrição total.', 'Veja o perfil completo na Musa Privé.']);
  const alias = c.city ? cityAliases(c.city.slug)[0] : '';
  return {
    headline: cutWords(`${p.name}: companhia elegante em ${c.name}`, 80),
    pitch,
    highlights,
    faq,
    seoTitle,
    seoDescription,
    keywords: profileKeywords(p),
    shareTexts: [
      `Estou na Musa Privé! Perfil com fotos reais e contato direto. ${c.name}${p.neighborhood ? ` • ${p.neighborhood}` : ''}.`,
      stop ? `Em turnê por ${stop.city} até ${stop.to.slice(8, 10)}/${stop.to.slice(5, 7)}. Me chama pelo perfil na Musa Privé.` : `Atendo em ${c.full}. Discrição e elegância: veja meu perfil na Musa Privé.`,
      `Agenda aberta em ${c.name}. Me encontre na Musa Privé.`,
    ],
    hashtags: hashtagsFrom([], ['musaprive', `acompanhantes${norm(c.name).replace(/[^a-z0-9]/g, '')}`, alias ? `acompanhantes${alias}` : 'acompanhantesdeluxo', 'acompanhantesdeluxo']),
    source: 'modelo',
    sourceHash: profileSourceHash(p),
    generatedAt: nowMs,
  };
}

/** Valida o JSON da IA. Campos ruins são trocados pelo texto-modelo (nunca publica algo fora das regras). */
export function normalizeProfileAi(raw: any, p: ProfileInput, nowMs: number, model?: string): ProfileAi {
  const fb = fallbackProfileAi(p, nowMs);
  const c = cityLabel(p);
  const pick = (v: unknown, max: number, fallback: string) => {
    const t = tidy(v, max);
    return t.length >= 8 && safeText(t) ? t : fallback;
  };
  const list = (v: unknown, max: number, n: number) =>
    (Array.isArray(v) ? v : []).map((x) => tidy(x, max)).filter((t) => t.length >= 3 && safeText(t)).slice(0, n);

  let pitch = list(raw?.pitch, 650, 3).filter((t) => t.length >= 40);
  if (!pitch.length) pitch = fb.pitch;
  if (!norm(pitch.join(' ')).includes(norm(c.name))) pitch = [fb.pitch[0], ...pitch].slice(0, 3);

  const faq = (Array.isArray(raw?.faq) ? raw.faq : [])
    .map((f: any) => ({ q: tidy(f?.q, 140), a: tidy(f?.a, 320) }))
    .filter((f: any) => f.q.length >= 8 && f.a.length >= 8 && safeText(f.q) && safeText(f.a))
    .slice(0, 4);
  // A pergunta de segurança sempre fica
  const safety = fb.faq[2];
  if (!faq.some((f: any) => /antecipad/i.test(f.a))) faq.push(safety);

  let seoTitle = pick(raw?.seoTitle, 70, fb.seoTitle);
  if (seoTitle.length > 60 || !norm(seoTitle).includes(norm(p.name)) || !norm(seoTitle).includes(norm(c.name.split(' ')[0]))) seoTitle = fb.seoTitle;
  const desc = pick(raw?.seoDescription, 200, fb.seoDescription);
  const seoDescription = norm(desc).includes(norm(c.name)) ? fitDescription(desc, ['Fotos reais e contato direto no WhatsApp.', 'Discrição total na Musa Privé.']) : fb.seoDescription;

  const highlights = list(raw?.highlights, 60, 5);
  const shareTexts = list(raw?.shareTexts, 220, 3);
  return {
    headline: pick(raw?.headline, 80, fb.headline),
    pitch,
    highlights: highlights.length >= 3 ? highlights : fb.highlights,
    faq,
    seoTitle,
    seoDescription,
    keywords: fb.keywords,
    shareTexts: shareTexts.length ? shareTexts : fb.shareTexts,
    hashtags: hashtagsFrom(raw?.hashtags, fb.hashtags),
    source: 'ia',
    model,
    sourceHash: fb.sourceHash,
    generatedAt: nowMs,
  };
}

// ---------------------------------------------------------------------------
// POST ESTRATÉGICO DIÁRIO DO SITE
// ---------------------------------------------------------------------------
export type PostAngle = 'cidade' | 'bairro' | 'anunciantes' | 'turne' | 'categoria' | 'guia';

export interface SiteProfile {
  id: string;
  name: string;
  age?: number;
  slug?: string;
  image?: string;
  images?: string[];
  planId?: string;
  planType?: string;
  category?: string;
  citySlug?: string;
  city?: string;
  uf?: string;
  neighborhood?: string;
  tour?: TourStop[];
  verified?: boolean;
  ai?: { headline?: string };
}

export interface FeaturedProfile { id: string; name: string; age?: number; path: string; image: string; where: string; headline?: string }

export interface PostPlan {
  date: string;
  angle: PostAngle;
  focus: string;
  city?: City;
  bairro?: string;
  category?: string;
  topic?: string;
  keywords: string[];
  featured: FeaturedProfile[];
  touring: { name: string; path: string; stop: TourStop }[];
  stats: { active: number; inCity: number; elite: number };
}

export interface RecentPost { angle: string; citySlug?: string; bairro?: string; topic?: string; date: string }

const WEEK: PostAngle[] = ['cidade', 'bairro', 'anunciantes', 'cidade', 'turne', 'categoria', 'guia'];
export const GUIDE_TOPICS = [
  'como escolher acompanhante de luxo',
  'encontro seguro com acompanhante',
  'acompanhante para jantar e eventos',
  'acompanhante para viagem',
  'como funciona o site de acompanhantes',
];

function dayIndex(date: string) {
  return Math.round(Date.parse(`${date}T12:00:00Z`) / 86_400_000);
}

const isElite = (p: SiteProfile) => normalizePlanId(p.planId || p.planType) === 'elite_seo';

export function profilePath(p: { id: string; slug?: string }) {
  return `/perfil/${p.slug ? `${p.slug}-` : ''}${p.id}`;
}

function toFeatured(p: SiteProfile): FeaturedProfile {
  const c = (p.citySlug && CITY_BY_SLUG[p.citySlug]) || null;
  const f: FeaturedProfile = {
    id: p.id,
    name: p.name,
    path: profilePath(p),
    image: p.image || p.images?.[0] || '/og-image.jpg',
    where: [p.neighborhood, c ? `${c.name} - ${c.uf}` : p.city].filter(Boolean).join(', '),
  };
  if (p.age) f.age = p.age;
  if (p.ai?.headline) f.headline = p.ai.headline;
  return f;
}

/**
 * Escolhe o assunto do dia combinando a estratégia:
 * semana = cidade, bairro, anunciantes, cidade, turnê, categoria, guia.
 * A cidade do dia é a que tem mais musas (Elite valem mais) e não apareceu nos posts recentes.
 */
export function planDailyPost(input: { date: string; nowMs: number; profiles: SiteProfile[]; recent: RecentPost[] }): PostPlan {
  const { date, nowMs, profiles, recent } = input;
  const idx = dayIndex(date);
  const recentCities = new Set(recent.slice(0, 12).map((r) => r.citySlug).filter(Boolean) as string[]);
  const scoreOf = (slug: string) => profiles.reduce((s, p) => s + (servesCity(p, slug, nowMs) ? (isElite(p) ? 10 : 1) : 0), 0);

  const chooseCity = (offset = 0): City => {
    const scored = CITIES.map((c) => ({ c, s: scoreOf(c.slug) })).filter((x) => x.s > 0 && !recentCities.has(x.c.slug)).sort((a, b) => b.s - a.s);
    if (scored.length) return scored[offset % scored.length].c;
    const free = CITIES.filter((c) => !recentCities.has(c.slug));
    const pool = free.length ? free : CITIES;
    return pool[(idx + offset) % pool.length];
  };

  let angle: PostAngle = WEEK[((idx % 7) + 7) % 7];
  const touring = profiles
    .flatMap((p) => upcomingStops(p, nowMs).filter((s) => s.citySlug !== p.citySlug).map((stop) => ({ p, stop })))
    .sort((a, b) => a.stop.from.localeCompare(b.stop.from));
  const categories = [...new Set(profiles.map((p) => p.category).filter((c) => c && c !== 'acompanhantes'))] as string[];
  if (angle === 'turne' && !touring.length) angle = 'cidade';
  if (angle === 'categoria' && !categories.length) angle = 'bairro';

  let city: City | undefined;
  let bairro: string | undefined;
  let category: string | undefined;
  let topic: string | undefined;
  let focus = '';
  let keywords: string[] = [];

  if (angle === 'cidade') {
    city = chooseCity();
    focus = `acompanhantes em ${city.name}`;
    keywords = cityKeywords(city);
  } else if (angle === 'bairro') {
    city = chooseCity(1);
    const used = new Set(recent.filter((r) => r.citySlug === city!.slug).map((r) => r.bairro));
    const options = city.bairros.filter((b) => !used.has(b));
    bairro = (options.length ? options : city.bairros)[Math.floor(idx / 7) % (options.length || city.bairros.length)];
    focus = `acompanhantes ${bairro}`;
    keywords = cityKeywords(city, { bairro });
  } else if (angle === 'anunciantes') {
    city = chooseCity(2);
    focus = `anunciar como acompanhante em ${city.name}`;
    keywords = advertiserKeywords(city);
  } else if (angle === 'turne') {
    const first = touring[0];
    city = CITY_BY_SLUG[first.stop.citySlug];
    focus = `acompanhantes em turnê em ${city.name}`;
    keywords = [`acompanhante em turnê ${city.name.toLowerCase()}`, ...cityKeywords(city)];
  } else if (angle === 'categoria') {
    category = categories[idx % categories.length];
    const withCat = profiles.filter((p) => p.category === category);
    const top = CITIES.map((c) => ({ c, n: withCat.filter((p) => servesCity(p, c.slug, nowMs)).length })).sort((a, b) => b.n - a.n)[0];
    city = top && top.n > 0 ? top.c : chooseCity();
    focus = `${CATEGORY_TERMS[category]} em ${city.name}`;
    keywords = cityKeywords(city, { category });
  } else {
    const usedTopics = new Set(recent.map((r) => r.topic));
    topic = GUIDE_TOPICS.find((t, i) => !usedTopics.has(t) && i >= 0) || GUIDE_TOPICS[idx % GUIDE_TOPICS.length];
    focus = topic;
    keywords = [topic, 'acompanhantes de luxo', 'garotas de programa', 'site de acompanhantes'];
  }

  const inCity = city ? profiles.filter((p) => servesCity(p, city!.slug, nowMs)) : profiles;
  const featuredPool = (city && angle !== 'anunciantes' ? inCity : profiles).filter(isElite);
  return {
    date,
    angle,
    focus,
    city,
    bairro,
    category,
    topic,
    keywords: [...new Set(keywords)].slice(0, 14),
    featured: featuredPool.slice(0, 6).map(toFeatured),
    touring: (angle === 'turne' ? touring.filter((t) => t.stop.citySlug === city?.slug) : touring).slice(0, 6).map((t) => ({ name: t.p.name, path: profilePath(t.p), stop: t.stop })),
    stats: { active: profiles.length, inCity: inCity.length, elite: profiles.filter(isElite).length },
  };
}

export interface PostContent {
  title: string;
  description: string;
  h1: string;
  intro: string;
  sections: { h2: string; paragraphs: string[] }[];
  faq: { q: string; a: string }[];
  cta: string;
  hashtags: string[];
}

const DIFERENCIAIS = [
  `${TRIAL_DAYS} dias grátis para anunciar, sem cartão`,
  'mudança de cidade sempre grátis, quantas vezes quiser',
  'agenda de turnê para avisar os clientes de cada cidade',
  'contato direto no WhatsApp, sem intermediários',
  'perfis Elite em destaque no topo e no Google',
];

export function buildPostPrompt(plan: PostPlan): string {
  const where = plan.bairro ? `${plan.bairro}, ${plan.city?.name}` : plan.city?.name || 'Brasil';
  const ctx = {
    data: plan.date,
    assunto: plan.angle,
    palavra_chave_foco: plan.focus,
    local: where,
    bairros_da_cidade: plan.city?.bairros || [],
    palavras_chave: plan.keywords,
    musas_elite_em_destaque: plan.featured.map((f) => f.name),
    turnes: plan.touring.map((t) => `${t.name}: ${formatStop(t.stop)}`),
    numeros_reais_do_site: plan.stats,
    diferenciais_da_musa: DIFERENCIAIS,
  };
  const goal: Record<PostAngle, string> = {
    cidade: 'atrair clientes que buscam acompanhantes nesta cidade e convidar anunciantes da cidade',
    bairro: 'dominar a busca local deste bairro, explicando a região e convidando para ver os perfis',
    anunciantes: 'convencer acompanhantes desta cidade a anunciar grátis na Musa (o diferencial é não cobrar taxa, nem para mudar de cidade)',
    turne: 'anunciar quem está chegando em turnê e explicar a agenda de turnê grátis da Musa',
    categoria: 'atender quem busca esta categoria nesta cidade, com respeito',
    guia: 'ser o melhor guia do Brasil sobre este tema, com dicas práticas e de segurança',
  };
  return `Você é o estrategista de conteúdo e SEO da Musa Privé (musaprive.net), plataforma premium de anúncios de acompanhantes adultas (18+) no Brasil.
Escreva o POST DO DIA do blog "Novidades da Musa". Objetivo: ${goal[plan.angle]}.

REGRAS OBRIGATÓRIAS:
1. Nada sexualmente explícito, sem palavrões e sem descrever atos ou corpos. Tom elegante, confiante e persuasivo.
2. Não invente números, nomes, depoimentos ou fatos. Use só o CONTEXTO. Não fale mal de concorrentes nem cite preços de outros sites.
3. Nunca use termos que remetam a menor de idade.
4. Sem telefone, link, @ ou redes sociais (os links o site coloca sozinho).
5. A palavra-chave foco "${plan.focus}" deve aparecer no título, na primeira frase da introdução e mais 2 vezes no texto.
6. Use as outras palavras-chave com naturalidade, incluindo variações como "GP" e "garotas de programa" quando fizer sentido.
7. Entre 600 e 900 palavras. Português do Brasil, parágrafos curtos para celular.
8. Termine com uma chamada para ação (ver os perfis ou anunciar grátis).

CONTEXTO:
${JSON.stringify(ctx, null, 2)}

Responda SOMENTE com este JSON:
{"title":"até 60 caracteres, começando pela palavra-chave foco","description":"entre 130 e 155 caracteres","intro":"2 a 3 frases","sections":[{"h2":"subtítulo","paragraphs":["parágrafo","parágrafo"]}],"faq":[{"q":"pergunta real de quem busca","a":"resposta curta"}],"cta":"1 frase","hashtags":["5 a 8 sem #"]}
Use de 4 a 6 seções e de 3 a 5 perguntas.`;
}

function joinNames(list: string[]): string {
  return list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} e ${list[list.length - 1]}`;
}

function variant<T>(date: string, list: T[]): T {
  return list[((dayIndex(date) % list.length) + list.length) % list.length];
}

/** Texto-modelo rico (usado quando a IA está desligada ou falha). Varia pela data para não repetir. */
export function fallbackPost(plan: PostPlan): PostContent {
  const c = plan.city;
  const where = plan.bairro ? `${plan.bairro}, em ${c?.name}` : c ? `${c.name} - ${c.uf}` : 'todo o Brasil';
  const bairros = c ? c.bairros.slice(0, 5).join(', ') : '';
  const aliases = c ? cityAliases(c.slug) : [];
  const focusCap = plan.focus.charAt(0).toUpperCase() + plan.focus.slice(1);
  const elite = plan.featured.length
    ? `Hoje, ${plan.featured.length === 1 ? 'a musa Elite em destaque é' : 'as musas Elite em destaque são'} ${joinNames(plan.featured.map((f) => f.name))}. Elas aparecem no topo da vitrine e têm página própria no Google.`
    : 'Os perfis Elite aparecem primeiro na vitrine e ganham página própria no Google. Anunciantes desta região ainda podem ocupar esse lugar de destaque.';

  const sections: PostContent['sections'] = [];
  let title = '';
  let intro = '';
  let cta = '';

  if (plan.angle === 'anunciantes') {
    title = `${focusCap}: grátis e sem taxa`;
    intro = `Quer ${plan.focus}? Na Musa Privé você publica seu perfil em minutos, ganha ${TRIAL_DAYS} dias grátis e nunca paga para mudar de cidade.`;
    sections.push(
      { h2: `Por que anunciar como acompanhante em ${c?.name} na Musa Privé`, paragraphs: [variant(plan.date, [
        `Quem anuncia precisa de três coisas: aparecer para o cliente certo, receber contato direto e não ser surpreendida com taxas. A Musa Privé foi feita em cima dessas três regras.`,
        `Muitas anunciantes perdem tempo e dinheiro com plataformas que cobram por tudo. Na Musa Privé o básico é sempre grátis, e você só paga se quiser mais destaque.`,
        `Anunciar bem é ser encontrada no Google, receber mensagens no seu WhatsApp e ter liberdade para mudar de cidade. É exatamente isso que a Musa Privé entrega.`,
      ]), `Seu perfil ganha uma página própria otimizada para o Google e para o Bing, com seu nome e a cidade onde você atende. Assim, quem busca acompanhantes em ${c?.name} encontra você.`] },
      { h2: 'Mudança de cidade grátis e agenda de turnê', paragraphs: [`Vai atender em outra cidade? Atualize o anúncio quantas vezes quiser, sem pagar nada. Com a agenda de turnê, você informa as cidades e as datas, e o seu perfil aparece automaticamente na cidade certa no dia certo.`, `Isso é ideal para quem faz turnê por ${bairros ? `regiões como ${bairros}` : 'várias regiões'} e por outras capitais.`] },
      { h2: 'Como funciona o teste grátis', paragraphs: [`Crie sua conta, confirme o e-mail, envie fotos reais e publique. O teste vale ${TRIAL_DAYS} dias, uma vez por pessoa. Depois, os planos Turbo, VIP e Elite somam dias ao seu prazo.`, elite] },
      { h2: 'Segurança para quem anuncia', paragraphs: ['Somente maiores de 18 anos. A moderação bloqueia perfis falsos e pedidos de pagamento antecipado, e qualquer pessoa pode denunciar um anúncio suspeito.', 'Use um WhatsApp exclusivo para o trabalho e compartilhe sua localização com alguém de confiança antes de cada encontro.'] },
    );
    cta = `Crie agora seu anúncio grátis em ${c?.name} e comece a receber contatos.`;
  } else if (plan.angle === 'guia') {
    title = cutWords(`${focusCap}: guia completo`, 60);
    intro = `Este guia explica ${plan.focus} de forma simples e segura, com as dicas que fazem diferença na hora de escolher.`;
    sections.push(
      { h2: 'Comece pelos perfis completos', paragraphs: ['Prefira anúncios com várias fotos recentes, descrição clara, cidade e bairro de atendimento. Perfil completo é sinal de profissionalismo.', 'Na Musa Privé, os perfis Elite, VIP e verificados aparecem primeiro na vitrine.'] },
      { h2: 'Converse antes pelo WhatsApp', paragraphs: ['Combine horário, local e expectativas com clareza e respeito. Uma boa conversa evita mal-entendidos.', 'Desconfie de pressa e de qualquer pedido de dinheiro antecipado: isso é o golpe mais comum.'] },
      { h2: 'Discrição e respeito', paragraphs: ['Acompanhantes de luxo valorizam pontualidade, educação e sigilo. Trate a anunciante como você gostaria de ser tratado.', elite] },
      { h2: 'Escolha pela cidade e pelo bairro', paragraphs: [`Buscar por cidade economiza tempo. A Musa Privé tem páginas para ${CITIES.length} cidades, como São Paulo, Rio de Janeiro, Belo Horizonte e Curitiba, e mostra quem está disponível agora.`, 'Use também o filtro "Perto de mim" para ver primeiro as musas da sua região.'] },
      { h2: 'Combine tudo com clareza', paragraphs: ['Antes de sair de casa, confirme o endereço, o horário e o tempo de atendimento. Chegue no horário e avise se houver qualquer atraso.', 'Respeite os limites combinados. Educação e transparência fazem o encontro começar bem e garantem que a anunciante queira te atender de novo.'] },
      { h2: `Resumo: ${plan.focus}`, paragraphs: [`Em poucas palavras, ${plan.focus} passa por três passos: escolher um perfil completo, conversar com respeito pelo WhatsApp e nunca pagar nada adiantado.`, `Seguindo este guia sobre ${plan.focus}, você ganha tempo, evita golpes e aproveita a experiência com tranquilidade. A vitrine da Musa Privé é atualizada todos os dias, com perfis Elite, VIP e novas musas em ${CITIES.length} cidades.`] },
    );
    cta = 'Veja a vitrine e escolha com tranquilidade.';
  } else {
    const isBairro = plan.angle === 'bairro';
    const isTour = plan.angle === 'turne';
    const catTerm = plan.category ? CATEGORY_TERMS[plan.category] : 'acompanhantes';
    title = cutWords(`${focusCap}${isTour ? ': quem chega' : isBairro ? `, ${c?.name}` : ' com fotos reais'}`, 60);
    intro = `Procurando ${plan.focus}? A Musa Privé reúne perfis com fotos reais, descrição completa e contato direto no WhatsApp em ${where}.`;
    sections.push(
      { h2: `${catTerm.charAt(0).toUpperCase() + catTerm.slice(1)} e garotas de programa em ${isBairro ? plan.bairro : c?.name}`, paragraphs: [variant(plan.date, [
        `Quem busca ${catTerm} ou GP em ${where} quer rapidez e segurança. Por isso a vitrine mostra primeiro os perfis Elite, depois VIP, Turbo e as novas musas.`,
        `Em ${where}, a Musa Privé organiza os anúncios para você comparar com calma: idade, região, cachê e estilo de cada musa, tudo em um só lugar.`,
        `Encontrar ${catTerm} em ${where} ficou simples: abra a vitrine, filtre pela cidade e veja quem está disponível agora.`,
      ]), elite] },
      ...(isTour && plan.touring.length ? [{ h2: `Agenda de turnê em ${c?.name}`, paragraphs: [plan.touring.map((t) => `${t.name}: ${formatStop(t.stop)}`).join('. ') + '.', 'Na Musa Privé, a anunciante informa a agenda de graça e o perfil aparece na cidade certa nos dias certos.'] }] : []),
      { h2: isBairro ? `Por que procurar em ${plan.bairro}` : `Bairros mais procurados em ${c?.name}`, paragraphs: [isBairro ? `${plan.bairro} é uma das regiões mais buscadas de ${c?.name}. Procurar por bairro ajuda a encontrar alguém perto de você e facilita combinar o encontro.` : `Em ${c?.name}, os anúncios se concentram em regiões como ${bairros}. Use o filtro de bairro ou "Perto de mim" para encontrar quem está mais próximo.`, aliases.length ? `Também é comum buscar por ${aliases.map((a) => `"acompanhantes ${a}"`).join(' e ')}: todos levam para a mesma vitrine de ${c?.name}.` : `A vitrine de ${c?.name} é atualizada todos os dias, com novas musas entrando a cada semana.`] },
      { h2: 'Disponíveis hoje e contato direto', paragraphs: ['Perfis com o selo "Disponível agora" estão atendendo neste momento. Toque em "Chamar no WhatsApp" e fale direto com a anunciante, sem intermediários.', 'Salve suas favoritas no próprio aparelho e instale o app da Musa Privé para voltar com um toque.'] },
      { h2: 'Segurança em primeiro lugar', paragraphs: ['Nunca faça pagamento antecipado ("Pix de reserva"). Prefira perfis completos e converse antes pelo WhatsApp.', 'Somente maiores de 18 anos podem anunciar, e qualquer perfil suspeito pode ser denunciado com um toque.'] },
      { h2: `Anuncie grátis em ${c?.name}`, paragraphs: [`Você é acompanhante em ${c?.name}? Anuncie grátis por ${TRIAL_DAYS} dias e mude de cidade sem pagar nada, quantas vezes quiser.`] },
    );
    cta = `Veja agora ${plan.focus} na vitrine da Musa Privé.`;
  }

  const desc = fitDescription(`${focusCap}: ${plan.angle === 'anunciantes' ? `anuncie grátis por ${TRIAL_DAYS} dias e mude de cidade sem taxa.` : 'fotos reais, perfis Elite e contato direto no WhatsApp.'}`, ['Discrição total.', 'Veja a vitrine da Musa Privé.']);
  return {
    title: title.slice(0, 60),
    description: desc,
    h1: title,
    intro,
    sections,
    faq: defaultPostFaq(plan),
    cta,
    hashtags: hashtagsFrom([], defaultHashtags(plan)),
  };
}

function defaultHashtags(plan: PostPlan): string[] {
  const c = plan.city ? norm(plan.city.name).replace(/[^a-z0-9]/g, '') : 'brasil';
  return ['musaprive', `acompanhantes${c}`, `gp${c}`, 'acompanhantesdeluxo', plan.angle === 'anunciantes' ? 'anuncieagratis' : 'garotasdeprograma'];
}

/** Perguntas frequentes fixas da estratégia (incluem as variações populares de busca). */
export function defaultPostFaq(plan: PostPlan): { q: string; a: string }[] {
  const c = plan.city;
  if (plan.angle === 'anunciantes') {
    return [
      { q: `Quanto custa anunciar como acompanhante em ${c?.name}?`, a: `Nada para começar: o primeiro anúncio tem ${TRIAL_DAYS} dias grátis, uma vez por pessoa. Depois, os planos somam dias ao seu prazo.` },
      { q: 'Pago para mudar de cidade?', a: 'Não. Na Musa Privé a mudança de cidade é sempre grátis, quantas vezes você quiser.' },
      { q: 'Como aviso os clientes que vou fazer turnê?', a: 'Cadastre a agenda de turnê no seu anúncio. O perfil aparece na cidade certa nos dias informados.' },
    ];
  }
  if (plan.angle === 'guia' || !c) {
    return [
      { q: 'Como escolher uma acompanhante com segurança?', a: 'Prefira perfis completos, com fotos recentes, converse antes pelo WhatsApp e nunca faça pagamento antecipado.' },
      { q: 'A Musa Privé intermedeia encontros?', a: 'Não. A Musa Privé é uma plataforma de anúncios. O contato é direto com a anunciante.' },
      { q: 'Preciso criar conta para ver os perfis?', a: 'Não. Para ver os perfis e chamar no WhatsApp não é preciso cadastro.' },
    ];
  }
  const local = plan.bairro ? `${plan.bairro} (${c.name})` : c.name;
  return [
    { q: `Como encontrar acompanhantes em ${local}?`, a: `Abra a vitrine da Musa Privé filtrada por ${c.name}, veja os perfis com fotos reais e toque em "Chamar no WhatsApp".` },
    { q: `Procurando GP ou garota de programa em ${local}?`, a: `Na Musa Privé você encontra garotas de programa e acompanhantes de luxo em ${c.name} com fotos reais e contato direto.` },
    { q: `Onde achar puta ou garota de programa em ${c.name} com segurança?`, a: `Prefira perfis completos da Musa Privé, converse antes pelo WhatsApp e nunca faça pagamento antecipado.` },
    { q: `Tem acompanhante disponível hoje em ${c.name}?`, a: 'Os perfis com o selo "Disponível agora" estão atendendo neste momento.' },
  ];
}

/** Junta a resposta da IA com as partes fixas da estratégia e garante o padrão Yoast. */
export function normalizePost(raw: any, plan: PostPlan): PostContent {
  const fb = fallbackPost(plan);
  const ok = (s: string) => s.length >= 8 && safeText(s);
  let title = tidy(raw?.title, 80);
  if (!ok(title) || title.length > 60 || !norm(title).includes(norm(plan.focus.split(' ')[0]))) title = fb.title;
  let intro = tidy(raw?.intro, 600);
  if (!ok(intro) || !norm(intro).includes(norm(plan.focus))) intro = fb.intro;
  const sections = (Array.isArray(raw?.sections) ? raw.sections : [])
    .map((s: any) => ({ h2: tidy(s?.h2, 100), paragraphs: (Array.isArray(s?.paragraphs) ? s.paragraphs : []).map((p: any) => tidy(p, 900)).filter(ok).slice(0, 4) }))
    .filter((s: any) => ok(s.h2) && s.paragraphs.length)
    .slice(0, 7);
  const faqAi = (Array.isArray(raw?.faq) ? raw.faq : [])
    .map((f: any) => ({ q: tidy(f?.q, 160), a: tidy(f?.a, 400) }))
    .filter((f: any) => ok(f.q) && ok(f.a))
    .slice(0, 5);
  const descRaw = tidy(raw?.description, 200);
  const description = ok(descRaw) ? fitDescription(descRaw, ['Fotos reais e contato direto no WhatsApp.', 'Veja a vitrine da Musa Privé.']) : fb.description;
  const cta = ok(tidy(raw?.cta, 200)) ? tidy(raw?.cta, 200) : fb.cta;

  // As perguntas fixas da estratégia sempre entram (sem repetir a mesma pergunta)
  const faq = [...faqAi];
  for (const f of defaultPostFaq(plan)) if (!faq.some((x) => norm(x.q) === norm(f.q))) faq.push(f);

  const post: PostContent = {
    title,
    description,
    h1: title,
    intro,
    sections: sections.length >= 3 ? sections : fb.sections,
    faq: faq.slice(0, 7),
    cta,
    hashtags: hashtagsFrom(raw?.hashtags, defaultHashtags(plan)),
  };
  // Texto curto ou palavra-chave pouco usada: completa com as seções do modelo
  if (postWords(post) < 400 || keywordCount(post, plan.focus) < 3) {
    const extra = fb.sections.filter((s) => !post.sections.some((x) => norm(x.h2) === norm(s.h2)));
    post.sections = [...post.sections, ...extra].slice(0, 9);
  }
  return post;
}

export function postText(p: PostContent): string {
  return [p.intro, ...p.sections.flatMap((s) => [s.h2, ...s.paragraphs]), ...p.faq.flatMap((f) => [f.q, f.a]), p.cta].join(' ');
}
export function postWords(p: PostContent): number {
  return postText(p).split(/\s+/).filter(Boolean).length;
}
export function keywordCount(p: PostContent, focus: string): number {
  return norm(postText(p)).split(norm(focus)).length - 1;
}

/** Checagem do padrão Yoast usada pelos testes e pelo gerador. */
export function yoastPost(p: PostContent, focus: string): string[] {
  const issues: string[] = [];
  if (p.title.length > 60) issues.push(`título com ${p.title.length} caracteres`);
  if (p.description.length < 120 || p.description.length > 156) issues.push(`description com ${p.description.length} caracteres`);
  if (!norm(p.title).includes(norm(focus.split(' ')[0]))) issues.push('palavra-chave fora do título');
  if (!norm(p.intro).includes(norm(focus))) issues.push('palavra-chave fora da introdução');
  if (postWords(p) < 300) issues.push(`texto com ${postWords(p)} palavras`);
  if (keywordCount(p, focus) < 2) issues.push('palavra-chave aparece menos de 2 vezes');
  return issues;
}

export function postSlug(plan: PostPlan): string {
  return `${slugify(plan.focus).slice(0, 60)}-${plan.date}`;
}
