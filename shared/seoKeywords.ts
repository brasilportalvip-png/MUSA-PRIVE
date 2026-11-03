/**
 * Palavras-chave da estratégia de marketing da Musa Privé.
 * Usadas pela IA (perfis e post diário), pelas páginas de cidade e pelos testes.
 * Regra de ouro: cidade + bairro + variação popular vencem o termo genérico.
 */
import { CITIES, CITY_BY_SLUG, City } from './cities.js';

/** Abreviações e apelidos que as pessoas digitam na busca ("acompanhantes sp", "gp bh"). */
export const CITY_ALIASES: Record<string, string[]> = {
  'sao-paulo-sp': ['sp', 'sampa'],
  'rio-de-janeiro-rj': ['rj'],
  'belo-horizonte-mg': ['bh'],
  'brasilia-df': ['bsb', 'df'],
  'curitiba-pr': ['cwb'],
  'porto-alegre-rs': ['poa'],
  'salvador-ba': ['ssa'],
  'goiania-go': ['gyn'],
  'florianopolis-sc': ['floripa'],
  'campinas-sp': ['cps'],
  'sao-jose-dos-campos-sp': ['sjc'],
  'sao-bernardo-do-campo-sp': ['sbc', 'abc'],
  'santo-andre-sp': ['abc'],
  'ribeirao-preto-sp': ['rp'],
  'balneario-camboriu-sc': ['bc', 'balneario'],
  'joao-pessoa-pb': ['jp'],
  'foz-do-iguacu-pr': ['foz'],
};

/** Como cada categoria do anúncio aparece na busca. */
export const CATEGORY_TERMS: Record<string, string> = {
  acompanhantes: 'acompanhantes',
  trans: 'acompanhantes trans',
  homens: 'garotos de programa',
  duplas: 'acompanhantes em dupla',
  massagem: 'massagistas',
};

/** Grupos de palavras da estratégia (documento "Estratégia de Marketing e SEO — Musa Privé"). */
export const KEYWORD_GROUPS = {
  principais: ['acompanhantes', 'garotas de programa', 'gp', 'acompanhantes de luxo', 'acompanhantes vip'],
  categorias: ['acompanhantes femininas', 'acompanhantes trans', 'acompanhantes maduras', 'acompanhantes independentes', 'acompanhantes particulares', 'garota com local'],
  intencao: ['disponíveis hoje', 'perto de mim', 'com fotos', 'com perfil completo', 'com contato direto', 'atendimento particular', 'discretas e elegantes'],
  populares: ['puta', 'prostituta', 'profissionais do sexo', 'job', 'garotas do job'],
  anunciantes: ['anunciar como acompanhante grátis', 'site para anunciar acompanhante sem pagar', 'site de acompanhante sem taxa', 'como anunciar acompanhante em outra cidade'],
} as const;

const uniq = (list: string[]) => [...new Set(list.map((s) => s.trim().toLowerCase()).filter(Boolean))];

export function cityAliases(slug: string): string[] {
  return CITY_ALIASES[slug] || [];
}

/** Variações de busca de uma cidade: nome completo, abreviações e termos principais. */
export function cityKeywords(city: City, extra: { bairro?: string; category?: string } = {}): string[] {
  const n = city.name.toLowerCase();
  const cat = extra.category ? CATEGORY_TERMS[extra.category] : '';
  const list = [
    `acompanhantes em ${n}`,
    `acompanhantes ${n}`,
    `garotas de programa ${n}`,
    `gp ${n}`,
    `acompanhantes de luxo ${n}`,
    `acompanhantes vip ${n}`,
    ...cityAliases(city.slug).flatMap((a) => [`acompanhantes ${a}`, `gp ${a}`]),
  ];
  if (extra.bairro) {
    const b = extra.bairro.toLowerCase();
    list.unshift(`acompanhantes ${b}`, `gp ${b}`, `acompanhantes em ${b} ${n}`);
  }
  if (cat && cat !== 'acompanhantes') list.unshift(`${cat} ${n}`, `${cat} em ${n}`);
  return uniq(list);
}

/** Palavras-chave de um perfil: nome + cidade + bairro + categoria + cidades da turnê. */
export function profileKeywords(p: { name?: string; citySlug?: string; city?: string; neighborhood?: string; category?: string; tour?: { citySlug: string }[] }): string[] {
  const city = (p.citySlug && CITY_BY_SLUG[p.citySlug]) || null;
  const list: string[] = [];
  if (p.name && (city || p.city)) list.push(`${p.name} acompanhante ${(city?.name || p.city || '').toLowerCase()}`);
  if (city) list.push(...cityKeywords(city, { bairro: p.neighborhood, category: p.category }));
  else if (p.city) list.push(`acompanhantes ${p.city}`, `garotas de programa ${p.city}`);
  for (const stop of p.tour || []) {
    const c = CITY_BY_SLUG[stop.citySlug];
    if (c && c.slug !== city?.slug) list.push(`acompanhantes ${c.name}`, `acompanhante em turnê ${c.name}`);
  }
  return uniq(list).slice(0, 24);
}

/** Termos de recrutamento de anunciantes (o diferencial: anunciar e mudar de cidade grátis). */
export function advertiserKeywords(city?: City): string[] {
  const base = [...KEYWORD_GROUPS.anunciantes, 'mudar de cidade grátis', 'site de acompanhantes grátis'];
  if (city) base.push(`anunciar como acompanhante em ${city.name.toLowerCase()}`, `anuncie grátis ${city.name.toLowerCase()}`);
  return uniq(base);
}

export const ALL_CITY_SLUGS = CITIES.map((c) => c.slug);
