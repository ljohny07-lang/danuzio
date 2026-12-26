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
