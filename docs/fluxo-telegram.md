# Fluxo: post no Telegram → matéria no site → link no post

Objetivo: toda notícia que sair no Telegram do Danuzio ganha uma matéria no site e o link direto dela no post.
Teste primeiro num canal privado de teste da equipe. O canal do Danuzio só entra depois do teste aprovado.

## Peças

- **Bot novo do portal** (criado no @BotFather). Não usar o bot do @noticiasgers, porque cada bot só pode ter um webhook e o Make já usa o outro.
- **Um cenário no Make** ("Portal DN"), com roteador. Ele ocupa 1 dos 2 cenários ativos do plano grátis.
- **GitHub**: repositório do site e um token "fine-grained" só desse repositório, com permissão Contents: leitura e escrita.
- **Cloudflare Pages**: recebe o site pronto pelo GitHub Actions em 1 a 2 minutos.

## Cenário "Portal DN" no Make

Gatilho: Telegram Bot › Watch Updates (bot do portal).

**Rota 1: post novo no canal (channel_post)**

1. Filtro: só posts do canal cadastrado (chat id do canal de teste; depois, do canal do Danuzio).
2. Monta o slug com a data e as primeiras palavras do texto (ex.: `2026-12-19-camara-aprova-projeto`).
3. Opcional: módulo de IA formata headline, chapéu e chamada no padrão do Danuzio. Sem IA, usa a 1ª linha do post como headline e o resto como texto.
4. GitHub › Create a file em `src/content/noticias/<slug>.md`, no formato do `modelo-noticia.md`, com `telegram:` apontando para o post.
5. Sleep de 120 s (tempo do GitHub Actions publicar).
6. Telegram › Edit Message Text (ou Edit Caption, se o post tiver foto) acrescentando no fim:
   `🔗 Leia no site: https://danuzioneto.pages.dev/noticia/<slug>/`
   O bot precisa ser admin do canal com "Editar mensagens de outros". Se o Telegram não deixar editar, o plano B é o bot responder ao post com o link.

**Rota 2: aprovação antes de publicar (fluxo do briefing)**

1. A automação manda a prévia ao Telegram privado da equipe com os botões Publicar e Descartar.
2. Publicar (callback_query) → mesmo passo 4 da Rota 1 → o bot devolve o texto pronto já com o link do site, para o Danuzio colar no canal. Assim o post já nasce com o link e não precisa editar depois.
3. Descartar → registra e não publica.

**Foto**: no 1º teste, sem foto (o site mostra o bloco tipográfico). Na etapa seguinte, a foto vai para o Cloudflare R2 em WebP e o link entra no campo `imagem:`.

## Teste (só no Telegram da equipe)

1. Criar o canal privado "DN Teste" e pôr o bot do portal como admin.
2. Postar 3 notícias de teste no canal.
3. Conferir: arquivo criado no GitHub, matéria no ar em até 2 min, link aparecendo no post.
4. Com tudo certo, o Danuzio põe o bot como admin no canal dele e o filtro do passo 1 passa a aceitar o canal dele.

## O que precisa do sim da equipe antes

- Criar o bot do portal e o cenário no Make.
- Gerar e colar os tokens (bot, GitHub, Cloudflare) direto no Make e no GitHub. Nunca mandar token no chat.
- Desligar outro cenário se os 2 ativos já estiverem em uso.
