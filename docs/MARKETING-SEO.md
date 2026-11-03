# Musa Privé: plano de marketing e SEO

Este é o guia para trazer tráfego orgânico ao site. As seções seguem a ordem de impacto.

---

## 1. O que já vem pronto no código

| Item | Onde fica |
|---|---|
| Título e meta description no padrão Yoast em todas as páginas (título até 60 caracteres, description com 120–156) | `scripts/generate-seo.ts` (o teste automático reprova se algum sair do padrão) |
| Palavra-chave foco no título, no H1, no 1º parágrafo e na URL | idem |
| 44 páginas de cidade (`/acompanhantes/sao-paulo-sp` etc.) com perfis ao vivo, bairros, FAQ e links internos | geradas em `public/acompanhantes/` |
| Páginas obrigatórias: Termos de Uso, Política de Privacidade (LGPD), Cookies, Aviso legal, Sobre, Contato, FAQ, Segurança, Mapa do site | `public/*.html` |
| Página própria para cada perfil (`/perfil/nome-cidade-ID`), com título, Open Graph e JSON-LD gerados no servidor | `backend/handlers/seo.ts` |
| `sitemap.xml` (índice), `sitemap-paginas.xml`, `sitemap-perfis.xml` (dinâmico e com imagens), `sitemap.txt`, `sitemap-completo.txt` | `public/` + API |
| `robots.txt` (bloqueia /api e os robôs de IA que copiam fotos) | `public/robots.txt` |
| Dados estruturados: Organization, WebSite, FAQPage, BreadcrumbList, ProfilePage, Service/Offer | todas as páginas |
| **IndexNow** (Bing, Yandex, Seznam, Naver): avisa os buscadores na hora em que um perfil é publicado ou renovado | automático + botão “Enviar ao Bing” no painel admin |
| `rating=adult` (o Google e o Bing exigem essa marcação em sites adultos; sem ela o site pode ser penalizado) | `<head>` |
| Core Web Vitals: imagens WebP, `fetchpriority` no banner, lazy-load, cache longo dos assets e divisão do código em partes | `vite.config.ts`, `vercel.json` |

---

## 2. Passo a passo no Google Search Console (dia 1)

1. ✅ A metatag de verificação do Google (`WgcZ29owPWh-...`) **já está instalada** no `index.html`. Depois que o site novo estiver no ar, volte ao Search Console e clique em **Verificar**. Nunca remova essa tag.
2. Em **Sitemaps**, envie os quatro endereços:
   - `https://www.musaprive.net/sitemap.xml`
   - `https://www.musaprive.net/sitemap-paginas.xml`
   - `https://www.musaprive.net/sitemap-perfis.xml`
   - `https://www.musaprive.net/sitemap.txt`
3. Em **Inspeção de URL**, peça a indexação da home, de `/acompanhantes`, `/anuncie` e das 5 maiores cidades.
4. Em **Configurações**, confira se o rastreamento usa o **robô de smartphone**. O site é mobile-first.
5. Volte toda semana em **Páginas** (indexação) e em **Desempenho** (palavras que já trazem cliques).

> O Google desativou o “ping de sitemap” em 2023. Hoje funciona assim: sitemap no Search Console, `lastmod` correto (o site já gera) e links internos.

## 3. Passo a passo no Bing Webmaster Tools (dia 1)

1. Acesse https://www.bing.com/webmasters e use **Importar do Google Search Console**. É o caminho mais rápido.
   - Outra opção é colar o código em `index.html`, na linha `msvalidate.01`.
2. Envie o `sitemap.xml`.
3. O **IndexNow** já está ativo: a chave é o arquivo `/9e790a57844d0b214fe9351cbceb16d6.txt`. Cada perfil novo ou renovado é enviado sozinho. No painel admin, o botão **“Enviar ao Bing”** reenvia todas as URLs.
4. O Bing costuma indexar mais rápido que o Google em nichos adultos. Ele traz tráfego também pelo DuckDuckGo, pelo Yahoo e pelo Ecosia.

---

## 4. Mapa de palavras-chave

| Intenção | Palavra-chave foco | Página que deve ranquear |
|---|---|---|
| Navegação / marca | musa privé, musaprive | Home |
| Busca geral | acompanhantes de luxo, acompanhantes VIP, site de acompanhantes | Home |
| Busca local (maior volume) | acompanhantes em {cidade}, acompanhantes {cidade} {bairro}, garotas de programa {cidade} | `/acompanhantes/{cidade}` |
| Cauda longa | acompanhante {bairro} {cidade}, acompanhante com local {cidade}, acompanhante para eventos {cidade} | perfis + páginas de cidade |
| Anunciantes | anunciar como acompanhante, anunciar acompanhante grátis, site para anunciar acompanhante | `/anuncie`, `/planos` |
| Confiança | acompanhante verificada, site de acompanhantes confiável, golpe pix acompanhante | `/seguranca`, FAQ |

**Regra de ouro:** uma palavra-chave foco por página. Não repita o mesmo foco em duas páginas, senão elas competem entre si (canibalização).

### Variações para textos e descrições de perfil
acompanhante de luxo · acompanhante VIP · modelo VIP · companhia para eventos · acompanhante executiva · acompanhante bilíngue · acompanhante com local · atendimento em hotel · namoradinha · massagem relaxante

Oriente as anunciantes a escrever **bairro + cidade + estilo** na descrição. Por exemplo: “Morena carinhosa em Moema, São Paulo, com local próprio”. Esse formato rende muito em cauda longa.

---

## 5. Hashtags e redes sociais (leia antes de postar)

⚠️ **Atenção:** Instagram, TikTok, Facebook e YouTube **banem contas** que divulgam acompanhantes. Hashtags explícitas como #acompanhantes ou #garotadeprograma derrubam o perfil em dias. **Google Ads e Meta Ads também proíbem** esse nicho.

O que funciona sem risco de banimento:

| Canal | Como usar | Hashtags / termos |
|---|---|---|
| **X (Twitter)** | Permite conteúdo adulto se a conta estiver marcada como “sensível”. Poste novidades por cidade com link para a página da cidade. | #MusaPrive #AcompanhantesSP #AcompanhantesRJ #VIPSaoPaulo #LuxoBH (troque pela cidade) |
| **Telegram** | Crie um canal “Musa Privé — Novidades” e poste perfis novos por cidade. Coloque o link do canal no rodapé. | — |
| **Reddit** | Comunidades adultas brasileiras permitem divulgação; leia as regras de cada uma. | — |
| **Instagram / TikTok** | Só **marca institucional**: lifestyle, luxo, frases. **Nunca** perfis nem termos explícitos. | #MusaPrive #LifestyleDeLuxo #NoiteVIP #ExperienciaPremium |
| **Google Business Profile** | ❌ Não crie. É proibido para esse nicho. | — |

Hashtag própria da marca: **#MusaPrive**. Use em tudo, porque ela cria buscas de marca, e o Google valoriza busca de marca.

---

## 6. Gatilhos de conversão já aplicados no site

- **Prova social:** contador “X musas online agora”, visitas e contatos visíveis no painel.
- **Urgência:** contagem regressiva ao vivo do prazo e alertas quando faltam menos de 3 dias.
- **Escassez / exclusividade:** vitrine Elite no topo, com moldura dourada animada.
- **Reciprocidade:** 45 dias grátis, sem cartão.
- **Segurança:** selos de verificação, dicas antigolpe e botão de denúncia. Entrada direta, sem janela de idade bloqueando o primeiro impacto.
- **Curiosidade:** pop-ups discretos de até 3 segundos (“Novas musas chegaram em {cidade}”), no máximo 6 por visita, sem bloquear a tela.
- **Facilidade:** botão “Chamar no WhatsApp” com mensagem pronta.

---

## 7. Rotina para virar referência no orgânico

**Toda semana**
- [ ] Ver no Search Console as palavras com muitas impressões e poucos cliques e reescrever o título e a description dessas páginas.
- [ ] Clicar em “Enviar ao Bing” no painel admin.
- [ ] Aprovar ou verificar perfis novos. Perfis verificados convertem mais.

**Todo mês**
- [ ] Criar 4 a 8 novas páginas de cidade em `shared/cities.ts`, priorizando cidades onde já existem anunciantes, e rodar `npm run seo`.
- [ ] Conseguir de 3 a 5 **backlinks** de diretórios adultos brasileiros e de blogs de vida noturna. Evite comprar links em massa: o Google pune.
- [ ] Revisar a velocidade em https://pagespeed.web.dev (meta: 90+ no celular).

**Não faça**
- ❌ Texto escondido ou listas de palavras-chave no rodapé (o rodapé antigo tinha isso e foi removido).
- ❌ Páginas de cidade sem conteúdo real (as geradas têm perfis ao vivo, bairros e FAQ).
- ❌ Copiar descrições de outros sites.

---

## 8. Metas sugeridas

| Prazo | Meta |
|---|---|
| 30 dias | 100% das páginas indexadas no Google e no Bing; top 10 para “musa privé” |
| 90 dias | Top 10 em 5 cidades para “acompanhantes em {cidade}” no Bing; top 20 no Google |
| 6 meses | Top 3 em pelo menos 10 cidades; tráfego orgânico maior que todos os outros canais somados |

> Ninguém consegue garantir a posição nº 1 no Google. Quem promete isso está mentindo. O que este projeto garante é seguir 100% das diretrizes técnicas do Google e do Bing, o pré-requisito para chegar lá. O resto vem com conteúdo novo (perfis), backlinks e tempo.


## Musa IA e marketing automático (v2.3)

| O quê | Quando roda | Onde aparece |
|---|---|---|
| SEO do anúncio (título, descrição, apresentação, FAQ, textos de divulgação) | ao publicar/editar o anúncio e na rotina diária | página do perfil, vitrine, painel da anunciante |
| Post estratégico do dia | rotina diária (cron) ou botão "Post do dia" no admin | `/novidades`, faixa "Novidades da Musa" na home, sitemap |
| Agenda de turnê | quando a anunciante cadastra | página da cidade da turnê, vitrine filtrada, posts |
| Disponível agora | quando a anunciante liga (2 a 12 horas) | selo na vitrine e filtro "Disponível agora" |
| Indicação | quando a anunciante indicada é verificada | 3 dias de destaque para quem indicou |

**Semana de posts:** cidade → bairro → anunciantes → cidade → turnê → categoria → guia. A cidade do dia é a que tem mais musas (Elite valem mais) e não apareceu nos posts recentes; sem anunciantes, o site percorre as 44 cidades.

**Regras do texto da IA:** nada explícito, nada que remeta a menor, sem telefone/links, sem inventar números ou depoimentos, sem falar preço de concorrentes. Tudo passa pelo mesmo filtro de moderação dos anúncios. Se a IA falhar ou responder fora das regras, o site usa o texto-modelo — nunca fica sem SEO.

**Palavras-chave:** cidade + bairro + variações ("acompanhantes sp", "GP Campinas", "garotas de programa"), categorias (trans, maduras...), intenção ("disponíveis hoje", "perto de mim"), recrutamento ("anunciar como acompanhante grátis", "mudança de cidade grátis"). Termos populares entram nas perguntas frequentes das páginas de cidade e dos posts, não nos perfis de luxo.
