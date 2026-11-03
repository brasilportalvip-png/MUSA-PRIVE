# Musa Privé v2: acompanhantes de luxo

Site: https://www.musaprive.net

## Windows: um único arquivo
Extraia o ZIP e clique duas vezes em **`MUSA-PRIVE.cmd`**. Ele instala, roda os testes, compila, faz o **teste de usuário real** (um navegador de verdade usando o site no computador e no celular), envia para o GitHub, abre o PR e abre o site em http://localhost:3000.

Para testar também o login real, coloque `E2E_EMAIL` e `E2E_PASSWORD` de uma conta de teste no `.env`. Para testar o site que já está no ar: `npm run e2e:prod`.

## O que mudou nesta versão
- **Relógio oficial do servidor** (horário de Brasília), que aparece no topo do site e nos painéis.
- **Teste grátis de 45 dias**, uma única vez por pessoa (conta, e-mail, telefone, aparelho e rede).
- **Planos somam dias**: Turbo, VIP e Elite SEO adicionam 30 dias ao prazo que ainda resta.
- **Vencimento automático**: o anúncio sai do ar, entra em carência de 72h e depois é **excluído**, com fotos e vídeos. A anunciante também pode recusar e excluir na hora.
- **Migração**: todos os perfis que já existiam passam a ter **45 dias contados a partir da primeira execução da rotina** (painel admin → “Rodar vencimentos”, ou o cron diário).
- **Vitrine por plano**: cada plano tem **carrossel + janelas lado a lado**, na ordem Elite SEO → VIP → Turbo → Novas.
- **Pop-ups de chamada para ação**: duram no máximo 3 segundos, ficam no canto da tela e não aparecem com um modal aberto.
- **Novo logo e novo banner**, com animações (brilho, moldura dourada, transições e microinterações).
- **Painel da anunciante**: contagem regressiva ao vivo, status, visitas e contatos, renovação, botão online/offline, recusar e excluir, pagamentos e LGPD.
- **Painel admin**: estatísticas, filtros, +/- dias, troca de plano, verificar, suspender, banir, excluir, denúncias, pagamentos, auditoria, rodar vencimentos e enviar ao Bing.
- **SEO completo**: veja [`docs/MARKETING-SEO.md`](docs/MARKETING-SEO.md).
- **Segurança**: veja [`docs/SEGURANCA.md`](docs/SEGURANCA.md). Dez falhas graves foram corrigidas.

## Musa IA e estratégia de crescimento (v2.3)
- **Musa IA no anúncio:** ao publicar ou editar, a IA escreve o título e a descrição para o Google, a apresentação, os destaques, as perguntas frequentes e os textos de divulgação, com as palavras-chave da cidade, do bairro e as variações de busca ("GP", "garotas de programa", "acompanhantes sp"...). Nada explícito, nada inventado; se a IA falhar, entra um texto-modelo.
- **Post estratégico diário do site** em `/novidades`: cada dia um assunto (cidade, bairro, recrutamento de anunciantes, turnê, categoria, guia), com as musas **Elite** em destaque, FAQ, links internos e aviso automático ao Google/Bing.
- **Agenda de turnê grátis**: a anunciante informa cidades e datas; o perfil aparece em cada cidade no dia certo.
- **Disponível agora** (2, 4, 8 ou 12 horas) e filtro **Perto de mim** (GPS do aparelho, sem expor endereço).
- **Kit de divulgação**: link curto `musaprive.net/m/nome-cidade`, textos prontos para X/Telegram/WhatsApp e hashtags.
- **Indicação**: quem indica outra anunciante ganha 3 dias de destaque quando a indicada é verificada pela moderação.
- **Vitrine em cache** (`/api/vitrine`): o banco é lido 1 vez por minuto para todos os visitantes (o site aguenta crescer sem estourar a cota do Firebase).
- **Página `/alternativa-fatal-model`** para quem procura outra plataforma (sem citar preços de terceiros).
- Para ligar a IA: cadastre `GEMINI_API_KEY` na Vercel (a mesma chave dos outros sites).

## Publicar em produção (Vercel)
1. Rode o **`MUSA-PRIVE.cmd`** e, na aba do GitHub que ele abre, clique em **Merge pull request**. A Vercel publica sozinha.
2. Em Vercel → Settings → Environment Variables, cadastre as variáveis do `.env.example`.
3. Publique as regras do Firebase (uma única vez e a cada mudança):
   ```
   npm i -g firebase-tools
   firebase login
   firebase deploy --only firestore:rules,firestore:indexes,storage --project musa-prive-17622
   ```
4. No Mercado Pago, cadastre o webhook `https://www.musaprive.net/api/payments/webhook` (evento “Pagamentos”) e copie a assinatura secreta para `MP_WEBHOOK_SECRET`.
5. Entre no site com o e-mail de `ADMIN_EMAILS` (confirmado), abra **ADMIN** e clique em **Rodar vencimentos**. Isso migra os perfis existentes e inicia a contagem de 45 dias.
6. Siga o passo a passo do Search Console e do Bing em `docs/MARKETING-SEO.md`.

## Comandos
| Comando | O que faz |
|---|---|
| `npm run dev` | servidor local com recarga automática (porta 3000) |
| `npm test` | testes automáticos (planos, prazos, segurança, SEO/Yoast) |
| `npm run seo` | regenera as páginas de SEO, os sitemaps e o robots.txt |
| `npm run build` | compila para produção |
| `npm start` | roda a versão compilada |

## Estrutura
```
api/router.ts          → função única da Vercel (todas as rotas /api, /perfil, sitemaps dinâmicos)
backend/               → regras de negócio do servidor (perfis, pagamentos, cron, admin, SEO, segurança)
shared/                → planos, cidades e conteúdo usados pelo front e pelo back
src/                   → site em React
scripts/generate-seo.ts→ páginas estáticas de SEO + sitemaps + robots
public/                → imagens da marca, páginas geradas, sitemaps
firestore.rules        → regras de segurança do banco
```
