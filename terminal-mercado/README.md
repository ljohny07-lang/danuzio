# Terminal Brasil

Terminal de mercado na linha de comando, com dados do Banco Central (python-bcb), do Yahoo Finance (yfinance) e do FRED, do Fed de St. Louis. Tela feita com o Textual.

## Abrir

```
python3 mercado.py
```

Precisa do Python 3.10 ou mais novo. Na primeira vez ele instala as bibliotecas numa pasta própria (`.venv`). No Windows, use `python mercado.py`. A janela fica melhor com 120 colunas ou mais; funciona a partir de 80x24.

Teclas: setas trocam de empresa, `Tab` ou `1` a `7` trocam de aba, `PageUp`/`PageDown` andam de 10 em 10, `p` alterna entre Brasil e Estados Unidos (com a janela alta, aparecem os dois), `r` consulta de novo, `q` sai. As cotações se atualizam a cada 2 minutos e o Banco Central a cada 30.

## De onde vem cada número

| Na tela | Fonte |
|---|---|
| Ibovespa, petróleo, ouro, bitcoin | Yahoo Finance: `^BVSP`, `BZ=F`, `GC=F`, `BTC-USD` |
| Empresas (preço, variação, 6 meses) | Yahoo Finance, códigos em `empresas.json` |
| Valor de mercado | Yahoo Finance, convertido para dólar pelo câmbio do próprio Yahoo |
| Selic meta | Banco Central, SGS 432 |
| IPCA do mês e em 12 meses | Banco Central, SGS 433 e 13522 |
| Dólar | Banco Central, PTAX de fechamento |
| Focus | Banco Central, mediana das expectativas para o ano que vem (base de 30 dias) |
| Juros do Fed | FRED, `DFEDTARL` e `DFEDTARU` |
| Inflação dos EUA (CPI e PCE, com núcleo) | FRED, `CPIAUCSL` (mês), `CPIAUCNS` e `CPILFENS` (12 meses), `PCEPI`, `PCEPILFE` |
| Emprego nos EUA | FRED, `UNRATE`, `PAYEMS`, `ICSA` |
| PIB, Tesouro e hipoteca dos EUA | FRED, `A191RL1Q225SBEA`, `DGS2`, `DGS10`, `DGS30`, `MORTGAGE30US` |

- A variação do dia compara com o fechamento anterior informado pelo Yahoo.
- Petróleo e ouro são contratos futuros, então podem diferir do preço à vista.
- O Yahoo é gratuito e não oficial: as cotações podem atrasar.
- Se uma fonte falha, a tela diz qual foi e mostra o último dado guardado em `.dados/`, com a data dele. Sem dado guardado, fica "sem dado".

## Empresas e rankings

As abas saem de `empresas.json`, que também alimenta a página `/investidor/` do site. Para incluir uma empresa, acrescente `["CÓDIGO", "Nome"]` no grupo.

"15 mais valiosas dos EUA" e "20 mais valiosas do mundo" são calculadas pelo valor de mercado, entre as empresas dessa lista. O Yahoo limita essa consulta; quando ela falha, vale o último valor guardado, com a data. O `valores.json` traz os valores de partida. Para renová-lo: `.venv/bin/python dados.py`.

Santander Brasil fica sem valor de mercado porque o Yahoo dá dois números que se contradizem. Puma também, porque ele não informa.

## Testes

```
.venv/bin/python -m pip install pytest pytest-asyncio
.venv/bin/python -m pytest testes
```
