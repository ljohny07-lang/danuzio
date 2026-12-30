# Portal Danuzio Neto (Astro)

Site estático e grátis: notícias em arquivos Markdown (`src/content/noticias`), faixa **DN BREAKING NEWS**, página **/agora**, matérias, busca (Pagefind), PWA, RSS, sitemap, Open Graph e dados NewsArticle.

## Rodar no computador
```
npm install
npm run dev      # abre em http://localhost:4321
npm run build    # gera a pasta dist com a busca
```

## Publicar (passo a passo)
1. Criar conta no GitHub e um repositório privado `portal-danuzio`. Subir esta pasta.
2. Criar conta no Cloudflare. Em Workers & Pages, criar um projeto Pages chamado `danuzioneto` do tipo "Direct Upload".
3. No Cloudflare, criar um API Token com permissão "Cloudflare Pages: Edit" e copiar o Account ID.
4. No GitHub, em Settings › Secrets and variables › Actions:
   - Secrets: `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`.
   - Variables (opcionais): `SITE_URL`, `CF_ANALYTICS_TOKEN` (Web Analytics), `ONESIGNAL_APP_ID`.
5. Cada commit em `main` publica o site em 1 a 2 minutos (`.github/workflows/deploy.yml`).
6. Edição pelo celular: entrar em app.pagescms.org com o GitHub e abrir o repositório (`.pages.yml` já configurado).
7. Notificações: criar app Web no OneSignal (grátis até 10 mil inscritos) e pôr o App ID na variável `ONESIGNAL_APP_ID`. Baixar o `OneSignalSDKWorker.js` que o OneSignal fornece e pôr em `public/`.

## Cotações
A faixa "Mercado" lê `/api/cotacoes` (`functions/api/cotacoes.js`, roda grátis no Cloudflare Pages).
Os dados vêm do Yahoo Finance (grátis, sem chave, não oficial) com cache de 5 minutos; dólar e bitcoin têm reserva na AwesomeAPI.
Se o Yahoo bloquear, troque por Twelve Data ou brapi.dev (grátis com chave). Ativos e símbolos em `src/lib/cotacoes.ts`.
Para ver valores de exemplo sem internet: `PUBLIC_COTACOES_EXEMPLO=1 npm run build`.

## Painel do investidor
A página `/investidor/` (link em Economia, no bloco Mercado da capa e nas páginas `/cotacao/`) junta tudo do mercado. Cada painel mostra fonte e data; se uma fonte falha, aparece o último dado guardado, com a data dele.

- Dólar, Ibovespa, Nasdaq e bitcoin: `/api/cotacoes`, os mesmos números do bloco Mercado da capa.
- Empresas: `/api/empresas?grupo=...` (Yahoo Finance). A lista é `terminal-mercado/empresas.json`: empresa nova ali entra no painel e, se a bolsa permitir, ganha página `/cotacao/<código>/` com gráfico ao vivo (`src/lib/cotacoes.ts`; ação nova da Nasdaq precisa entrar na lista `NASDAQ`). O TradingView não libera gráfico grátis de Londres, Tóquio, Hong Kong, Seul e Arábia Saudita: essas ficam só no painel.
- Brasil: Selic, IPCA, PTAX e Focus, lidos do Banco Central pelo navegador do leitor (`src/lib/banco-central.js`), porque ele não respondeu às consultas feitas pelo Cloudflare.
- Estados Unidos: juros do Fed, inflação, emprego, PIB, Tesouro e hipoteca, do FRED (`src/lib/eua.js`), consultados a cada publicação do site porque o FRED não respondeu às consultas feitas pelo Cloudflare.

**Modo monitor** (botão no topo da página ou `/investidor/?monitor=1`): a mesma página em preto e âmbar, inteira numa tela, com setas para trocar a ação e 1 a 7 para trocar a aba. É só CSS (`.inv.monitor`) sobre os mesmos dados; aparece a partir de 1000 px de largura.

Versão para o computador, na linha de comando: `terminal-mercado/`.

## Nova notícia
Copiar `modelo-noticia.md` para `src/content/noticias/<slug>.md`. O link fica `/noticia/<slug>/`.
Toda notícia entra no /agora, em Hoje, Últimas e nas editorias. `breaking: true` põe a notícia também na faixa DN BREAKING NEWS: só para fato grande e recente (decisão do STF, ação militar, morte de figura pública, crise), não para notícia comum. `destaque: true` vira manchete da capa.

## Antes de lançar
- Apagar as notícias com `exemplo: true`.
- Trocar o ícone provisório "D" (`public/icone.svg` e `icone-*.png`) pelo ícone oficial. O logo do topo já é o oficial (`public/logo-danuzio-branco.png`).
- Fotos de exemplo em `public/imagens/exemplo` são da Wikimedia Commons; apagar junto com as notícias de exemplo.
- Revisar `src/pages/metodologia.astro` e os links em `src/lib/site.ts`.

Fluxo Telegram → site → link no post: `docs/fluxo-telegram.md`.


## Negrito no texto

No corpo da matéria, ponha em **negrito** (entre dois asteriscos de cada lado) os trechos-chave: número principal, pena, decisão, fala mais forte. No máximo 1 por parágrafo e uns 3 por matéria, no padrão dos grandes portais. Nunca o parágrafo inteiro.

## Busca do Google
- Mapa do site: `/sitemap-index.xml`. Mapa de notícias (Google Notícias, últimos 2 dias): `/news-sitemap.xml`. Os dois estão no `robots.txt`.
- Cada matéria tem a marcação NewsArticle (título, datas, foto, autor e editora) e as tags de prévia (Open Graph).
- Verificação do Search Console: no Search Console, escolha "Prefixo do URL", método "Tag HTML" e copie só o código do `content`. Salve em GitHub > Settings > Secrets and variables > Actions > Variables com o nome `GOOGLE_SITE_VERIFICATION` e publique de novo. Depois envie os dois mapas em "Sitemaps".

## Modo editor e manchete
- O modo editor só liga pelo endereço do editor (combinado com a equipe, não fica escrito aqui). No site aparecem "✎ Editar" nas chamadas e, em cada matéria, "Editar matéria" e "Pôr na capa". Leitores não veem. O botão "Sair do modo editor" desliga. Salvar no painel exige a conta do GitHub com acesso ao repositório.
- Manchete da capa: a matéria em que "Manchete da capa" foi ligada por último fica 3 horas no topo; depois, ou sem nenhuma marcada, a manchete é a matéria mais nova.

## Alertas no celular (só urgência real)

- Quem instala o app (página `/app`) recebe o convite "Receber alertas urgentes?" na 1ª abertura; quem toca em "Agora não" não é perguntado de novo. Também dá para ligar ou desligar na página `/app`.
- Funciona no Android (Chrome) e no iPhone a partir do iOS 16.4, com o app na tela de início.
- Para mandar um alerta: no painel, ligue **"🚨 Enviar alerta no celular?"** na matéria e salve. O alerta sai depois do deploy, uma vez só por matéria (editar depois não reenvia) e só para matérias das últimas 24 horas.
- Tudo grátis: as inscrições ficam no KV `danuzio-alertas` do Cloudflare (sem nome nem e-mail), criado pelo próprio deploy com o token que já existe. Se o token não tiver permissão de KV, o site sai normal e os alertas ficam desligados (aviso amarelo no log do deploy).
- Teste sem avisar leitores: abrir `/app?teste-alerta` e ligar os alertas marca a inscrição como teste; um commit com `[teste-alerta]` na mensagem manda um aviso só para essas inscrições.
