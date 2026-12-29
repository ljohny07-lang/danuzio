# Terminal Brasil

Terminal de mercado na linha de comando, com dados do Banco Central (python-bcb) e do Yahoo Finance (yfinance). Tela feita com o Textual.

## Abrir

```
python3 mercado.py
```

Precisa do Python 3.10 ou mais novo. Na primeira vez ele instala as bibliotecas numa pasta própria (`.venv`). No Windows, use `python mercado.py`. A janela fica melhor com 120 colunas ou mais; funciona a partir de 80x24.

Teclas: setas trocam de ação, `r` consulta de novo, `q` sai. As cotações se atualizam a cada 2 minutos e o Banco Central a cada 30.

## De onde vem cada número

| Na tela | Fonte |
|---|---|
| Ibovespa, ações, petróleo, ouro, bitcoin | Yahoo Finance: `^BVSP`, `PETR4.SA`, `VALE3.SA`, `ITUB4.SA`, `BBAS3.SA`, `WEGE3.SA`, `EMBJ3.SA`, `MGLU3.SA`, `BZ=F`, `GC=F`, `BTC-USD` |
| Selic meta | Banco Central, SGS 432 |
| IPCA do mês e em 12 meses | Banco Central, SGS 433 e 13522 |
| Dólar | Banco Central, PTAX de fechamento |
| Focus | Banco Central, mediana das expectativas para o ano que vem (base de 30 dias) |

- A variação do dia compara com o fechamento anterior informado pelo Yahoo.
- Petróleo e ouro são contratos futuros, então podem diferir do preço à vista.
- O Yahoo é gratuito e não oficial: as cotações podem atrasar.
- Se uma fonte falha, a tela diz qual foi e mostra o último dado guardado em `.dados/`, com a data dele. Sem dado guardado, fica "sem dado".

## Testes

```
.venv/bin/python -m pip install pytest pytest-asyncio
.venv/bin/python -m pytest testes
```
