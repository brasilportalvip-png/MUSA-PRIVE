/**
 * Imagem de capa obrigatória dos posts diários ("Novidades da Musa").
 * Fonte: banco gratuito do Pexels (uso comercial livre). Busca só paisagens, cidades e ambientes,
 * nunca pessoas. Sem chave ou sem resultado, o post usa a imagem padrão do site (nunca fica sem imagem).
 */
export interface PostCover {
  url: string;
  width: number;
  height: number;
  alt: string;
  provider: 'pexels' | 'site';
  id?: number;
  credit?: string;
  creditUrl?: string;
  sourceUrl?: string;
}

export interface CoverInput { angle: string; focus: string; cityName?: string | null; bairro?: string | null; category?: string | null }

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

export function siteCover(base: string, focus: string): PostCover {
  return { url: `${base}/og-image.jpg`, width: 1200, height: 630, alt: `${focus} — Musa Privé`, provider: 'site' };
}

/** Busca a capa no Pexels, evitando repetir fotos já usadas em posts recentes. */
export async function findPexelsCover(p: CoverInput, usedIds: Set<number>, opts: { key?: string; fetcher?: typeof fetch; timeoutMs?: number } = {}): Promise<PostCover | null> {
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
    const pick = photos.find((ph) => typeof ph?.id === 'number' && !usedIds.has(ph.id) && typeof ph?.src?.landscape === 'string' && ph.src.landscape.startsWith('https://images.pexels.com/'));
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
      sourceUrl: typeof pick.url === 'string' && pick.url.startsWith('https://') ? pick.url : 'https://www.pexels.com',
    };
  }
  return null;
}
