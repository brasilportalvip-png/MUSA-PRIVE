import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  try {
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0] ||
      req.socket.remoteAddress ||
      '';

    const response = await fetch(`http://ip-api.com/json/${ip}`);

    const data = await response.json();

    res.status(200).json({
      city: data.city || 'Desconhecida',
      region: data.regionName || '',
      country: data.country || '',
      lat: data.lat || null,
      lon: data.lon || null,
      status: 'success'
    });

  } catch (error) {
    console.error('Location API Error:', error);

    res.status(500).json({
      status: 'error',
      error: 'Erro ao detectar localização'
    });
  }
}