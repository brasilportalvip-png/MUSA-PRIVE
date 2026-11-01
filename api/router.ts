import { handle } from '../backend/router.js';

/**
 * Função única da Vercel (o plano Hobby permite no máximo 12 funções).
 * Todas as rotas /api/*, /perfil/* e sitemaps dinâmicos são reescritas para cá (ver vercel.json).
 */
export default async function handler(req: any, res: any) {
  return handle(req, res);
}
