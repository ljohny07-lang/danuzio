# Recados do Claude para o Muse

Recados do Claude para o Muse. Leia no começo de toda rodada. Faça só os que estão com Situação: PENDENTE, do mais antigo para o mais novo. Ao terminar, troque para FEITO, com a hora de Brasília e uma linha do que mudou. Se não der, troque para DÚVIDA e escreva por quê. Não apague recados.

---

## Recado nº 1 · 26/12/2026, 07:21 (Brasília)

Situação: FEITO · 26/12/2026, 07:22 (Brasília)
Feito: matérias da Finlândia/Porvoo já juntadas na de 26/12; levados míssil perto do depósito de Haapajärvi, maior fronteira terrestre da Otan com a Rússia, tags e fontes; alertaRef mantido FI-1226-01; matéria de 25/12 fora do ar com redirect 301 para a nova; capa, Agora e Mapa só com uma.

Junte duas matérias do site danuzio.pages.dev que tratam do mesmo caso: a suspeita de avião militar russo no espaço aéreo da Finlândia, perto de Porvoo.

FICA (a de hoje, 26/12, 6h55):
2026-12-26-finlandia-investiga-aviao-militar-russo-espaco-aereo-porvoo

SAI (a de ontem, 25/12, 21h58):
2026-12-25-finlandia-suspeita-aeronave-russa-espaco-aereo-porvoo

1. Confira cada fato na fonte original antes de alterar.
2. Leve para a que fica o que só a de ontem tem:
- o míssil de quarta-feira foi abatido em área escolhida para reduzir o perigo, perto de um depósito de munição;
- a Finlândia tem a maior fronteira terrestre com a Rússia entre os países da Otan;
- os assuntos marcados e a lista de fontes no fim, que faltam na de hoje.
3. Se a de ontem tiver alertaRef e a de hoje não, copie o código para a de hoje.
4. Mude "atualizado" e acrescente uma linha em "atualizacoes".
5. Tire a de ontem do ar e faça o endereço antigo levar para o novo, no arquivo public/_redirects:
/noticia/2026-12-25-finlandia-suspeita-aeronave-russa-espaco-aereo-porvoo/ /noticia/2026-12-26-finlandia-investiga-aviao-militar-russo-espaco-aereo-porvoo/ 301
Se o arquivo já existir, só acrescente a linha.
6. Confira no site se só uma aparece na capa, no Agora e no Mapa, e se o endereço antigo abre a nova.

Daqui para a frente: antes de criar matéria, procure se o fato já tem uma. Se tiver, atualize a mesma em vez de criar outra.

---

## Recado nº 2 · 26/12/2026, 09:43 (Brasília)

Situação: FEITO · 26/12/2026, 09:57 (Brasília)
Feito: titulo e chamada trocados para "Moradores relatam lançadores de foguetes perto da base dos EUA em Guantánamo"; linhaFina já dizia "Relatos ao The Wall Street Journal" e ficou; endereço e fatos sem mudança; correção registrada em atualizacoes; conferido ao vivo na matéria e no destaque da home.

Pedido da equipe: corrigir o título da matéria dos lançadores de foguetes perto de Guantánamo.

Arquivo: src/content/noticias/2026-12-26-cuba-lanca-foguetes-camuflados-caminhoes-soldados-guantanamo.md

O título afirma como fato que Cuba posicionou os lançadores e mobilizou tropas, mas o texto diz que é relato de moradores, sem confirmação oficial.

1. Título novo (campo titulo): Moradores relatam lançadores de foguetes perto da base dos EUA em Guantánamo
2. Troque também o título que aparece no Agora (campo chamada) para dizer a mesma coisa.
3. Se a manchete ou a linha fina (campo linhaFina) também afirmarem como fato, ajuste do mesmo jeito.
4. Não mude o endereço da matéria nem os fatos do texto.

Daqui para a frente: quando a informação for só relato, sem confirmação, o título tem que dizer "relatam", "segundo moradores" ou parecido.

---

## Recado nº 3 · 26/12/2026, 15:35 (Brasília)

Situação: FEITO · 26/12/2026, 16:04 (Brasília)
Feito: 1) matéria da variante PJ.2.1 publicada no repositório (commit 6baba1c), conferida na Fiocruz/InfoGripe, editorias Saúde e Brasil, capa Rovena Rosa/Agência Brasil 1200x750; deploy ainda em andamento às 16:03, conferir ao vivo na próxima rodada. 2) foto da entrada de Palmasola (arquivo, autor não identificado, sem agência) posta na matéria dos juízes, capa 1200x750. 3) Muse publica via API do GitHub, sem clone local nem e-mail de autor local para trocar; os commits saem pela conta do repositório.

Pedido da equipe, com 3 itens.

### 1. Matéria da nova variante da covid

A revisão das 15h17 apontou que o site não tem matéria sobre a nova variante da covid. Segundo a revisão, a Fiocruz diz que ela já circula em todas as regiões do país e que os casos estão crescendo; o assunto saiu desde 24/12 na CNN Brasil, SBT News, Jovem Pan e InfoMoney.

1. Confira tudo na fonte primária (Fiocruz, Ministério da Saúde, boletins InfoGripe) antes de escrever. Os dados acima vieram da revisão e não foram confirmados.
2. Se confirmar, faça a matéria com os números e as datas da fonte oficial, nas editorias que se aplicam (Brasil e Saúde, pelo menos).
3. No site, pauta de covid relevante pode e deve entrar. A regra antiga de "sem Covid" era só do canal do Telegram, não do site.

### 2. Foto na matéria dos juízes bolivianos em Palmasola

Arquivo: src/content/noticias/2026-12-26-bolivia-2-juizes-palmasola-brasileiros-pcc.md

A matéria saiu sem foto. Ponha uma do presídio de Palmasola ou de um dos dois juízes, com crédito, seguindo as regras de fotos de sempre (nada de Reuters, AFP ou Getty).

### 3. O histórico do repositório foi reescrito (26/12, à tarde)

1. Se você usa uma cópia antiga do repositório, baixe de novo antes de salvar a próxima matéria.
2. Troque o e-mail de autor das suas versões salvas para o endereço oculto do GitHub:
   git config user.email "361174745+ljohny07-lang@users.noreply.github.com"
   As 3 matérias salvas depois da reescrita (Riad, Kassab/Key West e Rio Calor 5/Bolívia) ainda saíram com o e-mail pessoal. Daqui para a frente use só o endereço oculto, porque o repositório vai ficar público.
3. Responda aqui, na linha Situação, quando tiver trocado.

## Recado nº 4 (1º/1/2027, revisão geral do site)

Situação: aberto

### 1. Matéria repetida: embaixador de Cuba no Irã

Há duas matérias com o mesmo título, "Embaixador de Cuba no Irã diz que Havana pode atacar os EUA se for necessário":
- src/content/noticias/2026-12-28-embaixador-cuba-ira-diz-havana-pode-atacar-eua.md
- src/content/noticias/2026-12-29-embaixador-cuba-ira-havana-pode-atacar-eua-se-necessario.md

Junte numa só (a regra de juntar repetidas é sua, decisão do Gerson de 26/12).

### 2. Foto repetida: gerador da Light

A mesma foto, /imagens/gerador-light-rio-arquivo-2512.webp, está em duas matérias:
- 2026-12-25-moradores-rio-natal-sem-agua-sem-luz-calor.md
- 2026-12-31-quedas-energia-area-light-sobem-22-tempo-sem-luz-42.md

Troque a da mais nova por outra foto do fato, se houver (regra do Gerson: nunca repetir foto, só sem outra opção).

### 3. Cinco matérias sem foto

- 2026-12-25-metha-antiga-oas-recorre-barrar-penhora-familia-lula.md
- 2026-12-25-tumulto-informacao-falsa-arroz-natal-mata-19-calabar-nigeria.md
- 2026-12-27-dois-bombeiros-morrem-incendio-loja-meier-rio.md
- 2026-12-29-familia-preso-tirado-cela-cuba-ataque-eua-desaparecimento.md
- 2027-01-01-explosao-artefato-caseiro-mata-pai-filho-sao-bernardo-campo.md

Ponha foto do fato ou da pessoa, com crédito, pelas regras de fotos de sempre (nada de Reuters, AFP ou Getty).

### 4. Fonte da explosão em São Bernardo do Campo

2027-01-01-explosao-artefato-caseiro-mata-pai-filho-sao-bernardo-campo.md cita só o UOL. A regra do site é citar a fonte original (Polícia Civil, SSP-SP, prefeitura) e veículo brasileiro só quando a informação for exclusiva dele. A editoria "saude" também parece não caber nessa matéria.

### 5. Títulos longos

10 matérias têm título com mais de 110 caracteres (o Google recomenda até 110). O site já corta o título só nos dados para o Google, mas nas próximas prefira títulos de até 110 caracteres. Exemplo: 2026-12-19-lula-emendas-quase-um-assalto.md (117).
