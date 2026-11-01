# Arquitetura de segurança: Musa Privé v2

## Princípio
O navegador **só lê** dados públicos. Toda gravação que envolve dinheiro, prazo, plano, verificação, créditos ou permissões passa pela API (`/api/*`), que roda no servidor com o Firebase Admin e valida tudo.

## Falhas graves encontradas na versão anterior (já corrigidas)

| # | Falha | Impacto | Correção |
|---|---|---|---|
| 1 | `users/{uid}` aceitava qualquer campo do próprio dono | Qualquer pessoa podia se tornar **admin** e ter **créditos infinitos** pelo console do navegador | As regras só permitem gravar `displayName`; `admin`, `credits` e `banned` são exclusivos do servidor |
| 2 | Plano ativado no navegador com `?payment=success&plan=...` | **Plano VIP de graça** só digitando a URL | Plano só muda pelo webhook do Mercado Pago, depois de consultar o pagamento na API oficial |
| 3 | O perfil aceitava `planType`, `isVip`, `expiresAt` e `verified` vindos do navegador | Era possível se autopromover para Elite e prazo eterno | Criação e edição só pela API; nas regras, a dona só altera `online` |
| 4 | Webhook sem idempotência | Mesmo pagamento aplicado várias vezes = **bônus duplicado** | `payments/{id}` gravado em transação: cada pagamento é aplicado uma vez só |
| 5 | Webhook não conferia o valor pago | Pagar R$ 1 e receber Elite | O valor e a moeda (BRL) são conferidos contra o preço oficial |
| 6 | Upload público (sem login) para o Cloudinary | Qualquer um podia hospedar arquivos à sua custa | Upload assinado, só com login, em pasta por usuária, formatos restritos e limite de tentativas |
| 7 | CORS refletindo qualquer origem + credenciais | Outros sites podiam chamar a API em nome da usuária | Lista fixa de origens permitidas + bloqueio de CSRF por `Origin` |
| 8 | `userEmail` gravado no anúncio público | E-mail das anunciantes exposto | Removido; a migração apaga o campo dos perfis antigos |
| 9 | `GEMINI_API_KEY` injetada no JavaScript público | Chave vazada | Removida do bundle (e a dependência saiu) |
| 10 | Callback OAuth do Mercado Pago sem `state` | Era possível sequestrar a conta de recebimento | `state` aleatório, validado e com validade de 15 minutos |

## Camadas de proteção

1. **Regras do Firestore** (`firestore.rules`): negam tudo por padrão.
2. **Autenticação**: token do Firebase verificado no servidor (com checagem de revogação). Publicar exige e-mail confirmado.
3. **Contra teste grátis e bônus duplicados**: o teste é bloqueado se **qualquer um** dos dados abaixo já tiver sido usado:
   - conta (uid);
   - e-mail normalizado (`a.n.a+x@gmail.com` = `ana@gmail.com`);
   - telefone normalizado;
   - ID do aparelho (localStorage + cookie);
   - impressão digital do navegador (canvas, tela, fuso, idioma...);
   - limite de 3 testes por rede (IP) a cada 30 dias.

   Tudo é gravado só como **hash SHA-256 com sal**. A verificação roda **dentro de uma transação**, então dois envios simultâneos não conseguem passar juntos. Usuárias que já estavam no site antes desta versão também têm o teste marcado como usado.
4. **Telefone único**: o mesmo WhatsApp não pode estar em anúncios de contas diferentes.
5. **1 anúncio por conta.**
6. **Limite de tentativas (rate limit)** em duas camadas (memória + Firestore) em todas as rotas sensíveis.
7. **Anti-robô**: campo isca (honeypot), tempo mínimo de preenchimento e Cloudflare Turnstile (opcional).
8. **Moderação automática**: bloqueia menção a menores, exploração/tráfico, drogas, armas, terrorismo/violência e golpes (Pix antecipado). Remove links e e-mails das descrições e retira todo HTML.
9. **Denúncias**: 2 denúncias graves (menor ou tráfico) vindas de redes diferentes **ocultam o anúncio na hora**, até revisão humana.
10. **Banimento**: bloqueia telefone, aparelho, impressão digital e conta, e derruba as sessões.
11. **Cabeçalhos HTTP**: CSP restrita, HSTS com preload, X-Frame-Options DENY, nosniff, Referrer-Policy e Permissions-Policy.
12. **Auditoria**: toda ação de admin, pagamento, criação e exclusão fica registrada em `auditlog`.
13. **Estornos e chargebacks** removem automaticamente os dias concedidos.

## Relógio oficial
Prazos e vencimentos usam **sempre o horário do servidor** (`/api/time`, fuso America/Sao_Paulo). Mudar o relógio do celular não altera nada.

## Depois de publicar
- Rode `firebase deploy --only firestore:rules,firestore:indexes,storage` (o instalador explica como). **Sem isso, as regras novas não entram em vigor.**
- No Console do Firebase, em Authentication → Configurações, ative a **proteção contra enumeração de e-mail**.
- Na Vercel, cadastre `HASH_SALT`, `CRON_SECRET` e `MP_WEBHOOK_SECRET`.
