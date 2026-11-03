/**
 * "Perto de mim": coordenadas aproximadas do CENTRO de cada cidade atendida.
 * Nunca guardamos nem mostramos endereço de anunciante: a distância é calculada
 * entre o cliente e o centro da cidade (ou da cidade da turnê) do perfil.
 */
import { CITIES } from './cities.js';

export const CITY_COORDS: Record<string, [number, number]> = {
  'sao-paulo-sp': [-23.55, -46.63],
  'rio-de-janeiro-rj': [-22.91, -43.17],
  'belo-horizonte-mg': [-19.92, -43.94],
  'brasilia-df': [-15.79, -47.88],
  'curitiba-pr': [-25.43, -49.27],
  'porto-alegre-rs': [-30.03, -51.23],
  'salvador-ba': [-12.97, -38.5],
  'recife-pe': [-8.05, -34.88],
  'fortaleza-ce': [-3.73, -38.53],
  'goiania-go': [-16.68, -49.25],
  'florianopolis-sc': [-27.59, -48.55],
  'campinas-sp': [-22.91, -47.06],
  'manaus-am': [-3.12, -60.02],
  'belem-pa': [-1.46, -48.5],
  'vitoria-es': [-20.32, -40.34],
  'natal-rn': [-5.79, -35.21],
  'joao-pessoa-pb': [-7.12, -34.86],
  'maceio-al': [-9.67, -35.74],
  'sao-luis-ma': [-2.53, -44.3],
  'teresina-pi': [-5.09, -42.8],
  'aracaju-se': [-10.91, -37.07],
  'campo-grande-ms': [-20.47, -54.62],
  'cuiaba-mt': [-15.6, -56.1],
  'santos-sp': [-23.96, -46.33],
  'guarulhos-sp': [-23.45, -46.53],
  'sao-bernardo-do-campo-sp': [-23.69, -46.56],
  'santo-andre-sp': [-23.66, -46.53],
  'osasco-sp': [-23.53, -46.79],
  'ribeirao-preto-sp': [-21.18, -47.81],
  'sorocaba-sp': [-23.5, -47.46],
  'sao-jose-dos-campos-sp': [-23.18, -45.89],
  'niteroi-rj': [-22.88, -43.1],
  'uberlandia-mg': [-18.92, -48.28],
  'joinville-sc': [-26.3, -48.85],
  'balneario-camboriu-sc': [-26.99, -48.63],
  'londrina-pr': [-23.31, -51.16],
  'maringa-pr': [-23.42, -51.94],
  'foz-do-iguacu-pr': [-25.55, -54.59],
  'caxias-do-sul-rs': [-29.17, -51.18],
  'porto-velho-ro': [-8.76, -63.9],
  'macapa-ap': [0.03, -51.07],
  'boa-vista-rr': [2.82, -60.67],
  'rio-branco-ac': [-9.97, -67.81],
  'palmas-to': [-10.18, -48.33],
};

/** Distância em km entre dois pontos (fórmula de Haversine). */
export function distanceKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Distância do cliente até o centro de uma cidade atendida (null se a cidade não tem coordenada). */
export function distanceToCity(from: [number, number], citySlug?: string | null): number | null {
  const c = citySlug ? CITY_COORDS[citySlug] : undefined;
  return c ? distanceKm(from, c) : null;
}

/** Cidades atendidas da mais próxima para a mais distante. */
export function citiesByDistance(from: [number, number]) {
  return CITIES.filter((c) => CITY_COORDS[c.slug])
    .map((c) => ({ city: c, km: distanceKm(from, CITY_COORDS[c.slug]) }))
    .sort((a, b) => a.km - b.km);
}
