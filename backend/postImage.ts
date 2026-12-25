/**
 * Imagem de capa obrigatória dos posts diários ("Novidades da Musa").
 * Fontes gratuitas (uso comercial livre): Pixabay (PIXABAY_API_KEY; a foto é baixada e guardada no
 * Firebase Storage do site, como o Pixabay pede) ou Pexels (PEXELS_API_KEY). Busca só paisagens,
 * cidades e ambientes, nunca pessoas. Sem chave ou sem resultado, usa a imagem padrão do site.
 */
export interface PostCover {
  url: string;
  width: number;
  height: number;
  alt: string;
  provider: 'pexels' | 'pixabay' | 'site';
  id?: number;
  credit?: string;
  creditUrl?: string;
  sourceUrl?: string;
  /** A descrição completa da foto confirmou: é da cidade do post, ou uma cena sem lugar nenhum. */
  lugar?: 'cidade' | 'neutro';
}

/** Fotos com pessoas nunca entram (nem rosto, nem corpo): o post fala de acompanhantes e a foto seria de alguém real. */
const PEOPLE = /\b(mulher|mulheres|homem|homens|pessoa|pessoas|gente|garota|garotas|menina|meninas|menino|moça|moca|rapaz|modelo|modelos|retrato|rosto|face|casal|noiva|noivo|beleza|sensual|sexy|lingerie|biquini|biquíni|corpo|mão|mãos|perna|pernas|cabelo|loira|morena|ruiva|jovem|adulto|criança|crianca|bebê|bebe|família|familia|amigos|woman|women|man|men|girl|girls|boy|boys|lady|person|people|human|model|portrait|face|couple|bride|beauty|body|hand|hands|legs|hair|blonde|brunette|child|kid|baby|family|friends|selfie|dancer|dança|danca)\b/i;

/** A foto tem pessoas, pelas palavras que descrevem a foto? */
export function hasPeople(text: string): boolean {
  return PEOPLE.test(String(text || '').normalize('NFC'));
}

const plain = (t: string) => ` ${String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;

/** Nomes de cidade que também são outra coisa (palmeira, vitória, recife de coral...): exigem Brasil ou o estado na descrição. */
const AMBIGUOUS = new Set(['salvador', 'recife', 'fortaleza', 'belem', 'vitoria', 'natal', 'sao luis', 'campo grande', 'santos', 'santo andre', 'boa vista', 'palmas', 'rio branco']);
/** Lugares de fora do Brasil: se aparecem na descrição, a foto não é da cidade do post. */
const ABROAD = / (portugal|lisboa|espanha|spain|italia|italy|roma|rome|vaticano|franca|france|paris|alemanha|germany|inglaterra|england|londres|london|eua|usa|estados unidos|america do norte|canada|mexico|argentina|chile|colombia|peru|uruguai|paraguai|australia|sydney|japao|japan|china|russia|india|africa|cabo verde|angola|mocambique|malta|grecia|turquia|dubai|israel|palestina|el salvador|filipinas|nova zelandia) /;
const LANDMARKS: Record<string, RegExp> = {
  'rio-de-janeiro-rj': / (cristo redentor|pao de acucar|copacabana|ipanema|corcovado) /,
};
/** Palavras de cena sem lugar. Se a descrição tiver qualquer outra palavra, a foto pode ser de um lugar específico e não entra. */
const NEUTRAL = new Set(('a ao as com da das de do dos e em na no o os um uma and at by in of on the with ' +
  'cidade cidades urbano urbana paisagem paisagens city urban cityscape skyline horizonte noite noturno noturna vista night view luz luzes light lights iluminacao iluminado iluminada bokeh neon ' +
  'rua ruas avenida street road estrada transito trafego traffic predio predios edificio edificios building buildings arranha ceu ceus skyscraper skyscrapers arquitetura architecture moderno moderna modern centro downtown ' +
  'por sol nascer entardecer anoitecer crepusculo sunset sunrise dusk ceu sky nuvens clouds lua cheia moon estrelas stars chuva rain reflexo reflexos reflection ' +
  'hotel hoteis hotels lobby hall entrada corredor corredores recepcao reception quarto quartos suite room bedroom cama bed luxo luxuoso luxuosa luxury interior interiores interior design decoracao mobilia moveis sofa lampada lampadas lustre piso pisos escada escadas porta portas janela janelas varanda piscina pool spa resort ' +
  'champanhe champagne espumante vinho wine taca tacas copo copos glass bebida bebidas drink drinks bar restaurante restaurant mesa jantar dinner vela velas candle candles rosa rosas rose roses flor flores flowers celebracao celebration festa party brinde ' +
  'foto fotos photo photos photography fotografia fundo background papel parede wallpaper').split(/\s+/));

/** Vista de fora: num post de cidade, seria outra cidade no lugar dela. Só entra em post sem cidade. */
const OUTDOOR = / (cidades?|city|urban[ao]?|cityscape|paisage(m|ns)|skyline|horizonte|ruas?|avenida|street|road|estrada|predios?|edificios?|buildings?|arranha|skyscrapers?|centro|downtown|transito|trafego|traffic|vista|view) /;

/**
 * A foto combina com o post? Só pela descrição (etiquetas e endereço da foto):
 * 'cidade' = mostra a cidade do post; 'neutro' = cena sem lugar nenhum; null = pode ser de outro lugar, não usar.
 */
export function coverPlace(description: string, city?: { name: string; slug: string; state: string } | null): 'cidade' | 'neutro' | null {
  const d = plain(description);
  if (city && !ABROAD.test(d)) {
    const name = plain(city.name).trim();
    const inBrazil = / (brasil|brazil) /.test(d) || (plain(city.state) !== plain(city.name) && d.includes(plain(city.state)));
    if (d.includes(` ${name} `) && (!AMBIGUOUS.has(name) || inBrazil)) return 'cidade';
    if (LANDMARKS[city.slug]?.test(d)) return 'cidade';
  }
  if (city && OUTDOOR.test(d)) return null;
  const words = d.trim().split(' ').filter((w) => w && !/^\d+$/.test(w));
  return words.length && words.every((w) => NEUTRAL.has(w)) ? 'neutro' : null;
}

/** Só a parte do endereço que descreve a foto. */
const slugOf = (u?: string) => (String(u || '').match(/^https:\/\/(?:www\.)?(?:pixabay|pexels)\.com\/(?:[a-z-]+\/)?(?:photos?|foto)\/([^/?#]+)/i)?.[1] || '').replace(/-/g, ' ');

/** Capa já gravada serve para o post? (as antigas não têm a marca `lugar`: confere pela descrição guardada) */
export function coverFits(c: PostCover, focus: string, city?: { name: string; slug: string; state: string } | null): boolean {
  if (c.provider === 'site' || c.lugar) return true;
  const alt = String(c.alt || '');
  const scene = alt.startsWith(focus) ? alt.slice(focus.length) : alt.split(' — ').slice(1).join(' ');
  return coverPlace(`${scene} ${slugOf(c.creditUrl)} ${slugOf(c.sourceUrl)}`, city) != null;
}

/** Pixabay: categoria de cada busca (lugares e prédios; nunca "pessoas"). */
function pixabayCategory(q: string): string {
  return /hotel|champagne/i.test(q) ? 'buildings' : 'places';
}

export interface CoverInput { angle: string; focus: string; city?: { name: string; slug: string; state: string } | null; cityName?: string | null; bairro?: string | null; category?: string | null }

/** Buscas por assunto, da mais específica para a mais geral (sem pessoas). */
export function coverQueries(p: CoverInput): string[] {
  const city = (p.cityName || '').trim();
  const generic = ['cidade noite luzes', 'hotel de luxo noite', 'skyline noite'];
  switch (p.angle) {
    case 'cidade':
    case 'bairro':
    case 'turne':
      return city ? [`${city} noite`, `${city} cidade`, `${city}`, ...generic] : generic;
    case 'categoria':
      return [...(city ? [`${city} noite`] : []), 'champagne luxo', 'hotel de luxo noite', ...generic];
    case 'anunciantes':
      return ['hotel de luxo', 'champagne luxo', 'cidade noite luzes'];
    default:
      return [...(city ? [`${city} noite`] : []), ...generic];
  }
}

/** Capa própria do site: a arte com o nome da cidade do post ou, sem cidade, a imagem padrão. */
export function siteCover(base: string, focus: string, city?: { name: string; slug: string } | null): PostCover {
  if (city) return { url: `${base}/capas/${city.slug}.jpg`, width: 1200, height: 627, alt: `${focus} — ${city.name}, Musa Privé`, provider: 'site' };
  return { url: `${base}/og-image.jpg`, width: 1200, height: 630, alt: `${focus} — Musa Privé`, provider: 'site' };
}

/** Busca a capa no Pexels, evitando repetir fotos já usadas em posts recentes. */
export async function findPexelsCover(p: CoverInput, usedIds: Set<number | string>, opts: { key?: string; fetcher?: typeof fetch; timeoutMs?: number } = {}): Promise<PostCover | null> {
  const key = (opts.key ?? process.env.PEXELS_API_KEY ?? '').trim();
  if (!key) return null;
  const fetcher = opts.fetcher || fetch;
  for (const q of coverQueries(p)) {
    let data: any;
    try {
      const res = await fetcher(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&orientation=landscape&per_page=30&locale=pt-BR`, {
        headers: { Authorization: key },
        signal: AbortSignal.timeout(opts.timeoutMs ?? 8000),
      });
      if (!res.ok) continue;
      data = await res.json();
    } catch {
      continue;
    }
    const photos: any[] = Array.isArray(data?.photos) ? data.photos : [];
    const pick = photos.find((ph) => typeof ph?.id === 'number' && !usedIds.has(ph.id) && typeof ph?.src?.landscape === 'string' && ph.src.landscape.startsWith('https://images.pexels.com/') && !hasPeople(`${ph.alt || ''} ${ph.url || ''}`) && !!coverPlace(`${ph.alt || ''} ${slugOf(ph.url)}`, p.city));
    if (!pick) continue;
    const scene = String(pick.alt || '').trim().slice(0, 90);
    return {
      url: pick.src.landscape,
      width: 1200,
      height: 627,
      alt: `${p.focus}${scene ? ` — ${scene}` : ''}`.slice(0, 160),
      provider: 'pexels',
      id: pick.id,
      credit: String(pick.photographer || 'Pexels').slice(0, 80),
      creditUrl: typeof pick.photographer_url === 'string' && pick.photographer_url.startsWith('https://') ? pick.photographer_url : 'https://www.pexels.com',
      lugar: coverPlace(`${pick.alt || ''} ${slugOf(pick.url)}`, p.city)!,
      sourceUrl: typeof pick.url === 'string' && pick.url.startsWith('https://') ? pick.url : 'https://www.pexels.com',
    };
  }
  return null;
}

/** Guarda a imagem baixada e devolve o link público (Firebase Storage do site). */
export type StoreImage = (data: Buffer, contentType: string, name: string) => Promise<string>;

const MAX_DOWNLOAD = 6 * 1024 * 1024;

/** Busca a capa no Pixabay (busca segura), baixa a foto e guarda no Storage do site. */
export async function findPixabayCover(p: CoverInput, usedIds: Set<number | string>, opts: { key?: string; fetcher?: typeof fetch; store: StoreImage; timeoutMs?: number; notes?: string[] }): Promise<PostCover | null> {
  const key = (opts.key ?? process.env.PIXABAY_API_KEY ?? '').trim();
  const note = (m: string) => { if (opts.notes && opts.notes.length < 6 && !opts.notes.includes(m)) opts.notes.push(m); };
  if (!key) { note('PIXABAY_API_KEY não está na Vercel (ou falta o Redeploy)'); return null; }
  const fetcher = opts.fetcher || fetch;
  for (const q of coverQueries(p)) {
    let data: any;
    try {
      const res = await fetcher(`https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(q)}&image_type=photo&orientation=horizontal&safesearch=true&per_page=50&lang=pt&category=${pixabayCategory(q)}`, {
        signal: AbortSignal.timeout(opts.timeoutMs ?? 8000),
      });
      if (!res.ok) { note(`Pixabay recusou a busca (HTTP ${res.status}${res.status === 400 ? ': chave inválida?' : ''})`); continue; }
      data = await res.json();
    } catch (e: any) {
      note(`Pixabay não respondeu (${e?.name || 'erro'})`);
      continue;
    }
    const hits: any[] = Array.isArray(data?.hits) ? data.hits : [];
    for (const hit of hits) {
      if (typeof hit?.id !== 'number' || usedIds.has(`pixabay:${hit.id}`)) continue;
      if (typeof hit.largeImageURL !== 'string' || !hit.largeImageURL.startsWith('https://pixabay.com/')) continue;
      if (hasPeople(`${hit.tags || ''} ${hit.pageURL || ''}`)) continue; // nunca foto de pessoa
      const lugar = coverPlace(`${hit.tags || ''} ${slugOf(hit.pageURL)}`, p.city);
      if (!lugar) continue; // pode ser de outro lugar
      try {
        let img = await fetcher(hit.largeImageURL, { signal: AbortSignal.timeout(opts.timeoutMs ?? 15000) });
        let usedSmall = false; let smallWidth = 640;
        if (img.status === 429 && typeof hit.webformatURL === 'string' && /^https:\/\/(cdn\.)?pixabay\.com\//.test(hit.webformatURL)) {
          // Limite de downloads da imagem grande: usa a versão de 640 px
          img = await fetcher(hit.webformatURL.replace('_640.', '_960.'), { signal: AbortSignal.timeout(opts.timeoutMs ?? 15000) }).catch(() => img);
          smallWidth = 960;
          if (!img.ok) { img = await fetcher(hit.webformatURL, { signal: AbortSignal.timeout(opts.timeoutMs ?? 15000) }).catch(() => img); smallWidth = Number(hit.webformatWidth) || 640; }
          usedSmall = img.ok;
        }
        const type = (img.headers.get('content-type') || '').split(';')[0];
        if (!img.ok || !/^image\/(jpeg|png|webp)$/.test(type)) { note(`download da foto falhou (HTTP ${img.status}${img.status === 429 ? ': limite do Pixabay, tenta de novo amanhã' : ''})`); if (img.status === 429) return null; continue; }
        const buf = Buffer.from(await img.arrayBuffer());
        if (!buf.length || buf.length > MAX_DOWNLOAD) continue;
        const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
        let url: string;
        try { url = await opts.store(buf, type, `pixabay-${hit.id}.${ext}`); } catch (e: any) { note(`não consegui guardar no Firebase Storage: ${String(e?.message || e).slice(0, 140)}`); return null; }
        const w0 = Number(hit.imageWidth) || 1280; const h0 = Number(hit.imageHeight) || 853;
        const width = Math.min(usedSmall ? smallWidth : 1280, w0); const height = Math.round((h0 * width) / w0);
        const scene = String(hit.tags || '').split(',').slice(0, 3).map((t: string) => t.trim()).filter(Boolean).join(', ');
        return {
          url, width, height,
          alt: `${p.focus}${scene ? ` — ${scene}` : ''}`.slice(0, 160),
          provider: 'pixabay', id: hit.id, lugar,
          credit: String(hit.user || 'Pixabay').slice(0, 80),
          creditUrl: typeof hit.pageURL === 'string' && hit.pageURL.startsWith('https://pixabay.com/') ? hit.pageURL : 'https://pixabay.com',
          sourceUrl: 'https://pixabay.com',
        };
      } catch (e: any) {
        note(`download da foto falhou (${e?.name || 'erro'})`);
        continue;
      }
    }
  }
  note('nenhuma foto encontrada no Pixabay para este assunto');
  return null;
}
