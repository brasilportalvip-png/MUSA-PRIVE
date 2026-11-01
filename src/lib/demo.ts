import type { PublicProfile } from '../components/ProfileCard';
import { CITIES } from '../../shared/cities';
import { PlanId } from '../../shared/plans';

/**
 * Perfis DEMONSTRATIVOS — usados somente com VITE_DEMO_MODE=true e banco vazio
 * (para testar o visual localmente). Nunca aparecem em produção com dados reais.
 */
function placeholder(name: string, hue: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500" viewBox="0 0 400 500">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},70%,22%)"/><stop offset="1" stop-color="#0a0a0a"/></linearGradient></defs>
<rect width="400" height="500" fill="url(#g)"/><circle cx="200" cy="190" r="70" fill="rgba(255,255,255,0.08)"/>
<rect x="105" y="280" width="190" height="160" rx="95" fill="rgba(255,255,255,0.06)"/>
<text x="200" y="215" font-family="Georgia,serif" font-size="64" fill="#d4af37" text-anchor="middle">${name[0]}</text>
<text x="200" y="470" font-family="Arial" font-size="14" fill="rgba(255,255,255,0.45)" text-anchor="middle" letter-spacing="3">PERFIL DEMONSTRATIVO</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const NAMES = ['Valentina', 'Isabella', 'Sofia', 'Laura', 'Manuela', 'Helena', 'Alice', 'Luna', 'Giovanna', 'Beatriz', 'Mariana', 'Lívia', 'Yasmin', 'Clara', 'Rafaela', 'Bianca', 'Larissa', 'Camila', 'Júlia', 'Lorena'];
const PLANS: PlanId[] = ['elite_seo', 'elite_seo', 'elite_seo', 'vip', 'vip', 'vip', 'vip', 'turbo', 'turbo', 'turbo', 'turbo', 'free', 'free', 'free', 'free', 'free', 'free', 'free', 'free', 'free'];

let cache: PublicProfile[] | null = null;
export function demoProfiles(): PublicProfile[] {
  if (cache) return cache;
  cache = NAMES.map((name, i) => {
    const city = CITIES[i % 6];
    return {
      id: `demo${i}`,
      demo: true,
      name,
      age: 21 + ((i * 7) % 15),
      location: `${city.name}, ${city.uf}`,
      city: city.name,
      uf: city.uf,
      citySlug: city.slug,
      neighborhood: city.bairros[i % city.bairros.length],
      image: placeholder(name, (i * 37) % 360),
      images: [placeholder(name, (i * 37) % 360), placeholder(name, (i * 53) % 360)],
      price: `R$ ${250 + (i % 5) * 50}/h`,
      planId: PLANS[i],
      verified: i % 3 === 0,
      online: i % 4 !== 3,
      description: 'Perfil de demonstração para testes do layout. Ative o modo real configurando o Firebase.',
      services: ['Jantar', 'Eventos'],
      phone: '',
      height: '1,68 m',
      weight: '58 kg',
    };
  });
  return cache;
}
