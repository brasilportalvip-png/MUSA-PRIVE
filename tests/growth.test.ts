import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CITIES, CITY_BY_SLUG } from '../shared/cities';
import { cityKeywords, profileKeywords, advertiserKeywords } from '../shared/seoKeywords';
import { normalizeTour, activeStop, servesCity, isAvailableNow, isBoosted, todayBR, currentCitySlug } from '../shared/tour';
import { CITY_COORDS, distanceKm, citiesByDistance } from '../shared/geo';
import {
  safeText, fallbackProfileAi, normalizeProfileAi, planDailyPost, fallbackPost, normalizePost, yoastPost,
  postSlug, defaultPostFaq, PostPlan, fitDescription, cutWords, profileSourceHash,
} from '../backend/aiText';
import { parseJsonLoose, generateJson, setAiStub } from '../backend/ai';

const NOW = Date.parse('2026-11-03T15:00:00Z'); // 12h em Brasília
const day = (n: number) => new Date(NOW + n * 86_400_000).toISOString().slice(0, 10);

const luana: any = {
  id: 'luana123', name: 'Luana', age: 25, category: 'acompanhantes', city: 'Campinas', uf: 'SP', citySlug: 'campinas-sp',
  neighborhood: 'Cambuí', services: ['Jantar', 'Eventos'], description: 'Elegante e carinhosa.', verified: false, planId: 'elite_seo',
  tour: [{ citySlug: 'santos-sp', city: 'Santos', uf: 'SP', from: day(-1), to: day(2) }],
};

// ------------------------------------------------------------------ palavras-chave
test('palavras-chave: cidade, abreviação, bairro e turnê', () => {
  const sp = CITY_BY_SLUG['sao-paulo-sp'];
  const k = cityKeywords(sp, { bairro: 'Moema' });
  for (const w of ['acompanhantes moema', 'gp são paulo', 'acompanhantes sp', 'garotas de programa são paulo']) assert.ok(k.includes(w), w);
  const p = profileKeywords(luana);
  assert.ok(p.includes('acompanhantes cps'));
  assert.ok(p.some((x) => x.includes('turnê santos')));
  assert.ok(advertiserKeywords(sp).includes('anunciar como acompanhante em são paulo'));
});

// ------------------------------------------------------------------ turnê e disponível agora
test('turnê: valida cidades e datas, descarta parada encerrada ou longa demais', () => {
  const t = normalizeTour([
    { citySlug: 'santos-sp', from: day(1), to: day(3) },
    { citySlug: 'cidade-inexistente', from: day(1), to: day(2) },
    { citySlug: 'curitiba-pr', from: day(-10), to: day(-2) }, // já acabou
    { citySlug: 'recife-pe', from: day(5), to: day(4) }, // datas invertidas
    { citySlug: 'natal-rn', from: day(1), to: day(90) }, // mais de 60 dias
    { citySlug: 'rio-de-janeiro-rj', from: day(-1), to: day(1) },
  ], NOW);
  assert.deepEqual(t.map((s) => s.citySlug), ['rio-de-janeiro-rj', 'santos-sp']);
  assert.equal(t[0].city, 'Rio de Janeiro');
  assert.equal(normalizeTour('lixo', NOW).length, 0);
  assert.ok(normalizeTour(Array.from({ length: 10 }, () => ({ citySlug: 'santos-sp', from: day(0), to: day(1) })), NOW).length <= 6);
});

test('turnê: perfil aparece na cidade da turnê só nos dias certos', () => {
  assert.equal(activeStop(luana, NOW)?.citySlug, 'santos-sp');
  assert.ok(servesCity(luana, 'santos-sp', NOW));
  assert.ok(servesCity(luana, 'campinas-sp', NOW));
  assert.ok(!servesCity(luana, 'santos-sp', NOW + 10 * 86_400_000));
  assert.equal(currentCitySlug(luana, NOW), 'santos-sp');
});

test('data de hoje no fuso de Brasília', () => {
  assert.equal(todayBR(Date.parse('2026-11-03T02:00:00Z')), '2026-11-02');
  assert.equal(todayBR(Date.parse('2026-11-03T04:00:00Z')), '2026-11-03');
});

test('disponível agora e destaque expiram sozinhos', () => {
  assert.ok(isAvailableNow({ availableUntil: NOW + 3600_000 }, NOW));
  assert.ok(!isAvailableNow({ availableUntil: NOW - 1 }, NOW));
  assert.ok(!isAvailableNow({ availableUntil: NOW + 3600_000, online: false }, NOW));
  assert.ok(isBoosted({ boostUntil: { seconds: (NOW + 1000) / 1000 } }, NOW));
});

// ------------------------------------------------------------------ perto de mim
test('perto de mim: todas as cidades têm coordenada e a distância faz sentido', () => {
  for (const c of CITIES) assert.ok(CITY_COORDS[c.slug], c.slug);
  const km = distanceKm(CITY_COORDS['sao-paulo-sp'], CITY_COORDS['rio-de-janeiro-rj']);
  assert.ok(km > 330 && km < 380, String(km));
  assert.equal(citiesByDistance([-22.9, -47.05])[0].city.slug, 'campinas-sp');
});

// ------------------------------------------------------------------ segurança do texto
test('IA: bloqueia texto explícito, menores e contatos', () => {
  assert.ok(safeText('Uma análise elegante da noite em Campinas.'));
  assert.ok(safeText('Companhia sofisticada para jantares e eventos.'));
  for (const bad of ['adoro sexo anal', 'sou novinha', 'me chama 11 99999-8888', 'veja www.site.com', 'meu @instagram_real', 'pix antecipado']) {
    assert.ok(!safeText(bad), bad);
  }
});

test('IA: texto ruim da IA é trocado pelo texto-modelo (nunca publica fora das regras)', () => {
  const ai = normalizeProfileAi({
    headline: 'Corpo perfeito, bunda incrível',
    pitch: ['Luana é acompanhante em Campinas, sofisticada e discreta, perfeita para jantares e eventos especiais.', 'Sou novinha e safada'],
    seoTitle: 'Um título enorme que passa muito de sessenta caracteres e não serve para o Google',
    seoDescription: 'curta',
    faq: [{ q: 'Faz oral?', a: 'Sim' }, { q: 'Atende em Campinas?', a: 'Sim, atende em Campinas e região.' }],
    hashtags: ['#AcompanhantesCampinas', 'novinha'],
  }, luana, NOW, 'stub');
  assert.ok(!/bunda/i.test(ai.headline));
  assert.equal(ai.pitch.length, 1);
  assert.ok(ai.seoTitle.length <= 60 && ai.seoTitle.includes('Luana') && ai.seoTitle.includes('Campinas'));
  assert.ok(ai.seoDescription.length >= 120 && ai.seoDescription.length <= 155, String(ai.seoDescription.length));
  assert.ok(!ai.faq.some((f) => /oral/i.test(f.q)));
  assert.ok(ai.faq.some((f) => /antecipad/i.test(f.a)), 'pergunta de segurança sempre presente');
  assert.ok(ai.hashtags.includes('acompanhantescampinas'));
  assert.ok(!ai.hashtags.includes('novinha'));
  assert.equal(ai.source, 'ia');
});

test('IA: texto-modelo de todas as cidades respeita o padrão Yoast do perfil', () => {
  for (const c of CITIES) {
    const p = { ...luana, name: 'Maria Fernanda', city: c.name, uf: c.uf, citySlug: c.slug, neighborhood: c.bairros[0], tour: [] };
    const ai = fallbackProfileAi(p, NOW);
    assert.ok(ai.seoTitle.length <= 60, `${c.slug}: ${ai.seoTitle}`);
    assert.ok(ai.seoDescription.length >= 120 && ai.seoDescription.length <= 155, `${c.slug}: ${ai.seoDescription.length}`);
    assert.ok(ai.pitch[0].includes(`acompanhante em ${c.name}`));
    assert.ok(ai.shareTexts.every(safeText));
  }
});

test('IA: só refaz o SEO quando o anúncio muda', () => {
  const a = profileSourceHash(luana);
  assert.equal(a, profileSourceHash({ ...luana }));
  assert.notEqual(a, profileSourceHash({ ...luana, description: 'Outro texto' }));
  assert.notEqual(a, profileSourceHash({ ...luana, tour: [] }));
});

test('descrição sempre entre 120 e 155 caracteres e sem palavra solta no fim', () => {
  const d = fitDescription('Curta.', ['Fotos reais e contato direto no WhatsApp.', 'Discrição total.']);
  assert.ok(d.length >= 120 && d.length <= 155, String(d.length));
  assert.ok(!/\s(com|de|e|em)$/i.test(cutWords('uma frase que termina com', 24)));
});

// ------------------------------------------------------------------ post estratégico diário
const profiles: any[] = [
  luana,
  { id: 'bia12345', name: 'Bia', citySlug: 'sao-paulo-sp', city: 'São Paulo', uf: 'SP', planId: 'vip', category: 'acompanhantes', tour: [] },
  { id: 'kim12345', name: 'Kim', citySlug: 'sao-paulo-sp', city: 'São Paulo', uf: 'SP', planId: 'elite_seo', category: 'trans', tour: [] },
];

test('post diário: a semana combina cidade, bairro, anunciantes, turnê, categoria e guia', () => {
  const recent: any[] = [];
  const angles = new Set<string>();
  for (let i = 0; i < 14; i++) {
    const plan = planDailyPost({ date: day(i), nowMs: NOW + i * 86_400_000, profiles, recent });
    angles.add(plan.angle);
    assert.ok(plan.featured.every((f) => ['Luana', 'Kim'].includes(f.name)), 'só Elite em destaque');
    recent.unshift({ angle: plan.angle, citySlug: plan.city?.slug, bairro: plan.bairro, topic: plan.topic, date: plan.date });
  }
  for (const a of ['cidade', 'bairro', 'anunciantes', 'categoria', 'guia']) assert.ok(angles.has(a), a);
});

test('post diário: cidade não se repete em dias seguidos (site vazio roda as 44 cidades)', () => {
  const recent: any[] = [];
  const seen: string[] = [];
  for (let i = 0; i < 10; i++) {
    const plan = planDailyPost({ date: day(i), nowMs: NOW, profiles: [], recent });
    if (plan.city) {
      assert.ok(!seen.slice(0, 6).includes(plan.city.slug), `${plan.city.slug} repetiu`);
      seen.unshift(plan.city.slug);
    }
    recent.unshift({ angle: plan.angle, citySlug: plan.city?.slug, bairro: plan.bairro, topic: plan.topic, date: plan.date });
  }
});

test('post diário: turnê vira assunto quando alguém está chegando', () => {
  const touring = [{ ...luana, tour: [{ citySlug: 'recife-pe', city: 'Recife', uf: 'PE', from: day(1), to: day(4) }] }];
  // procura um dia de turnê na semana
  for (let i = 0; i < 7; i++) {
    const plan = planDailyPost({ date: day(i), nowMs: NOW, profiles: touring, recent: [] });
    if (plan.angle === 'turne') {
      assert.equal(plan.city?.slug, 'recife-pe');
      assert.equal(plan.touring[0].name, 'Luana');
      return;
    }
  }
  assert.fail('nenhum dia de turnê na semana');
});

function planFor(angle: PostPlan['angle'], c = CITIES[0]): PostPlan {
  const focus = angle === 'cidade' ? `acompanhantes em ${c.name}` : angle === 'bairro' ? `acompanhantes ${c.bairros[0]}` : angle === 'anunciantes' ? `anunciar como acompanhante em ${c.name}` : angle === 'turne' ? `acompanhantes em turnê em ${c.name}` : angle === 'categoria' ? `acompanhantes trans em ${c.name}` : 'encontro seguro com acompanhante';
  return { date: '2026-11-03', angle, focus, city: angle === 'guia' ? undefined : c, bairro: angle === 'bairro' ? c.bairros[0] : undefined, category: angle === 'categoria' ? 'trans' : undefined, keywords: [], featured: [], touring: [], stats: { active: 0, inCity: 0, elite: 0 } };
}

test('post diário: texto-modelo passa no Yoast em todas as cidades e assuntos', () => {
  for (const c of CITIES) {
    for (const angle of ['cidade', 'bairro', 'anunciantes', 'turne', 'categoria'] as const) {
      const plan = planFor(angle, c);
      assert.deepEqual(yoastPost(normalizePost({}, plan), plan.focus), [], `${c.slug} ${angle}`);
    }
  }
  for (const topic of ['como escolher acompanhante de luxo', 'encontro seguro com acompanhante', 'acompanhante para viagem']) {
    const plan = { ...planFor('guia'), focus: topic, topic };
    assert.deepEqual(yoastPost(normalizePost({}, plan), plan.focus), [], topic);
  }
});

test('post diário: resposta explícita da IA é descartada e as perguntas da estratégia sempre entram', () => {
  const plan = planFor('cidade', CITY_BY_SLUG['campinas-sp']);
  const post = normalizePost({
    title: 'Acompanhantes em Campinas: guia da noite',
    intro: 'Procurando acompanhantes em Campinas? Veja as musas com fotos reais.',
    description: 'Acompanhantes em Campinas com fotos reais.',
    sections: [
      { h2: 'Sexo anal em Campinas', paragraphs: ['texto proibido'] },
      { h2: 'Bairros nobres', paragraphs: ['Cambuí e Taquaral concentram acompanhantes em Campinas com atendimento elegante.'] },
    ],
    faq: [{ q: 'Tem novinha?', a: 'Sim' }],
  }, plan);
  assert.ok(!post.sections.some((s) => /anal/i.test(s.h2)));
  assert.ok(!post.faq.some((f) => /novinha/i.test(f.q)));
  for (const f of defaultPostFaq(plan)) assert.ok(post.faq.some((x) => x.q === f.q), f.q);
  assert.ok(post.faq.some((f) => /GP ou garota de programa/.test(f.q)));
  assert.deepEqual(yoastPost(post, plan.focus), []);
  assert.equal(postSlug(plan), 'acompanhantes-em-sao-paulo-2026-11-03'.replace('sao-paulo', 'campinas'));
});

test('post diário: anunciantes sempre ouvem o diferencial (grátis e mudança de cidade sem taxa)', () => {
  const post = fallbackPost(planFor('anunciantes', CITY_BY_SLUG['curitiba-pr']));
  const all = JSON.stringify(post);
  assert.match(all, /mudança de cidade/i);
  assert.match(all, /45 dias grátis/);
  assert.doesNotMatch(all, /Fatal Model/i); // nunca fala de concorrente no post
});

// ------------------------------------------------------------------ cliente da IA
test('IA: lê JSON mesmo com ```json e usa o stub nos testes', async () => {
  assert.deepEqual(parseJsonLoose('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJsonLoose('texto antes {"b":2} depois'), { b: 2 });
  setAiStub(() => ({ ok: true }));
  const r = await generateJson('x');
  assert.deepEqual(r, { data: { ok: true }, model: 'stub' });
  setAiStub(null);
});

test('banco de dados: campos vazios (undefined) são removidos antes de gravar', async () => {
  const { stripUndefined } = await import('../backend/sanitize');
  const out: any = stripUndefined({ a: 1, b: undefined, c: [{ x: undefined, y: 2 }, undefined], d: { e: undefined, f: null } });
  assert.deepEqual(out, { a: 1, c: [{ y: 2 }], d: { f: null } });
  const plan = planDailyPost({ date: '2026-11-03', nowMs: NOW, profiles: [{ id: 'x1234567', name: 'Ana', citySlug: 'campinas-sp', planId: 'elite_seo' } as any], recent: [] });
  for (const f of plan.featured) assert.ok(!Object.values(f).includes(undefined as any), 'destaque sem campo vazio');
});
