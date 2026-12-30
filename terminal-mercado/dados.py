"""Busca dos dados. Todo número sai de uma fonte e carrega a data dele.

Se a fonte falha, devolvemos o último dado guardado em disco (com a data
original) e o motivo da falha. Sem dado guardado, o valor fica None.
"""
from __future__ import annotations

import json
import logging
import math
import os
import re
import threading
import time
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable
from zoneinfo import ZoneInfo

BRASILIA = ZoneInfo("America/Sao_Paulo")
PASTA = Path(__file__).resolve().parent
ARQUIVO = PASTA / ".dados" / "ultimos.json"
VALORES = PASTA / "valores.json"  # valores de mercado que vêm com o programa, com a data deles
ESPERA = 10  # segundos por pedido

# (código no Yahoo, código na tela, nome, moeda/unidade)
INDICES = [
    ("^BVSP", "IBOVESPA", "Ibovespa", "pts"),
    ("BZ=F", "PETRÓLEO BRENT (futuro)", "Petróleo Brent", "US$"),
    ("GC=F", "OURO (futuro)", "Ouro", "US$"),
    ("BTC-USD", "BITCOIN", "Bitcoin", "US$"),
]
# Lista única, usada também pelo site: [{id, nome, curto, empresas: [[código, nome]]}]
GRUPOS = json.loads((PASTA / "empresas.json").read_text("utf-8"))
NOMES = {t: n for g in GRUPOS for t, n in g["empresas"]}
# Rankings por valor de mercado: (id, nome, curto, grupos de onde saem, quantas)
RANKINGS = [("eua15", "15 mais valiosas dos EUA", "Top EUA", ("eua",), 15),
            ("mundo20", "20 mais valiosas do mundo", "Top mundo", ("brasil", "eua", "europa", "asia"), 20)]
# moeda no Yahoo -> (símbolo, divisor); Londres cota em centavos de libra
MOEDAS = {"BRL": ("R$", 1), "USD": ("US$", 1), "EUR": ("€", 1), "GBp": ("£", 100), "CHF": ("CHF", 1),
          "JPY": ("¥", 1), "HKD": ("HK$", 1), "KRW": ("₩", 1), "SAR": ("SAR", 1), "DKK": ("DKK", 1), "SEK": ("SEK", 1)}
# O Yahoo dá valores que se contradizem para a mesma empresa (US$ 26 bi x US$ 36 bi): melhor não mostrar
SEM_VALOR = {"SANB11.SA", "BSBR"}
LOTE = 20  # máximo que o Yahoo aceita por pedido
FOCUS = [("IPCA", "IPCA", "%"), ("Selic", "Selic", "% a.a."),
         ("Câmbio", "Dólar", "R$"), ("PIB Total", "PIB", "%")]


@dataclass
class Dado:
    valor: dict[str, Any] | None = None
    data: str | None = None        # data do dado, na fonte (ISO)
    consultado: str | None = None  # quando a fonte respondeu (ISO)
    erro: str | None = None        # por que a última consulta falhou
    buscando: bool = field(default=True, compare=False)


def agora() -> datetime:
    return datetime.now(BRASILIA)


def numero(x: Any) -> float:
    n = float(x)
    if not math.isfinite(n):
        raise ValueError("a fonte devolveu um valor vazio")
    return n


# ---------------------------------------------------------------- fontes

def buscar_cotacao(ticker: str) -> tuple[dict, str]:
    import yfinance as yf

    logging.getLogger("yfinance").setLevel(logging.CRITICAL)  # avisos sujariam a tela
    yf.config.debug.hide_exceptions = False
    papel = yf.Ticker(ticker)
    # auto_adjust=False: preço negociado, sem desconto de dividendos.
    hist = papel.history(period="6mo", interval="1d", auto_adjust=False,
                         actions=False, timeout=ESPERA)
    if hist is None or hist.empty:
        raise ValueError("resposta sem cotações")
    fech = hist["Close"].dropna()
    fech = fech[fech > 0]
    if len(fech) < 2:
        raise ValueError("resposta sem cotações suficientes")
    dias = [d.date().isoformat() for d in fech.index]
    # Preço e variação vêm do resumo do dia do Yahoo, não das barras diárias:
    # nos futuros (petróleo, ouro) as barras pulam um fechamento à noite e a
    # conta barra a barra dá uma "variação do dia" errada.
    papel.history(period="1d", interval="5m", auto_adjust=False, actions=False, timeout=ESPERA)
    resumo = papel.get_history_metadata()
    preco = numero(resumo["regularMarketPrice"])
    anterior = resumo.get("previousClose") or resumo.get("chartPreviousClose")
    momento = resumo["regularMarketTime"]
    if not isinstance(momento, (int, float)):
        momento = momento.timestamp()
    valor = {
        "preco": preco,
        "anterior": numero(anterior) if anterior else None,
        "variacao": (preco / numero(anterior) - 1) * 100 if anterior else None,
        "dias": dias,
        "precos": [numero(p) for p in fech],
    }
    return valor, datetime.fromtimestamp(momento, BRASILIA).isoformat(timespec="minutes")


def buscar_lote(tickers: list[str]) -> dict[str, tuple[dict, str]]:
    """Preço, variação e 6 meses de várias empresas, pela sessão do yfinance."""
    from yfinance.data import YfData

    r = YfData().get("https://query1.finance.yahoo.com/v7/finance/spark", timeout=ESPERA,
                     params={"symbols": ",".join(tickers), "range": "6mo", "interval": "1d"})
    r.raise_for_status()
    saida = {}
    for item in r.json()["spark"]["result"] or []:
        try:
            saida[item["symbol"]] = _ler_empresa(item["response"][0])
        except (KeyError, IndexError, TypeError, ValueError):
            pass  # quem ficou de fora é marcado como falha, com o último dado
    return saida


def _ler_empresa(r: dict) -> tuple[dict, str]:
    m = r["meta"]
    simbolo, divisor = MOEDAS.get(m["currency"], (m["currency"], 1))
    fuso = timezone(timedelta(seconds=m["gmtoffset"]))
    barras = [(datetime.fromtimestamp(t, fuso).date().isoformat(), p / divisor)
              for t, p in zip(r["timestamp"], r["indicators"]["quote"][0]["close"]) if p]
    if len(barras) < 2:
        raise ValueError("resposta sem cotações suficientes")
    var = m.get("regularMarketChangePercent")
    valor = {"preco": numero(m["regularMarketPrice"]) / divisor, "moeda": simbolo,
             "variacao": None if var is None else numero(var),
             "dias": [d for d, _ in barras], "precos": [p for _, p in barras]}
    return valor, datetime.fromtimestamp(m["regularMarketTime"], BRASILIA).isoformat(timespec="minutes")


def buscar_valores() -> tuple[dict, str]:
    """Valor de mercado de todas as empresas, convertido para dólar."""
    from yfinance.data import YfData

    moedas = sorted({"GBP" if m == "GBp" else m for m in MOEDAS} - {"USD"})
    pedir = list(NOMES) + [f"{m}=X" for m in moedas]
    linhas = {}
    for i in range(0, len(pedir), 100):
        r = YfData().get_raw_json("https://query1.finance.yahoo.com/v7/finance/quote", timeout=ESPERA,
                                  params={"symbols": ",".join(pedir[i:i + 100])})
        linhas.update({x["symbol"]: x for x in r["quoteResponse"]["result"]})
    por_dolar = {"USD": 1.0}
    for m in moedas:
        if linhas.get(f"{m}=X", {}).get("regularMarketPrice"):
            por_dolar[m] = numero(linhas[f"{m}=X"]["regularMarketPrice"])
    usd = {}
    for t in NOMES:
        x = linhas.get(t, {})
        moeda = "GBP" if x.get("currency") == "GBp" else x.get("currency")
        if x.get("marketCap") and moeda in por_dolar and t not in SEM_VALOR:
            usd[t] = round(numero(x["marketCap"]) / por_dolar[moeda])
    if len(usd) < len(NOMES) * 0.8:
        raise ValueError("resposta sem valores de mercado")
    return usd, agora().isoformat(timespec="minutes")


def _sgs(codigo: int, dias: int) -> list[tuple[date, float]]:
    """Série do BCB/SGS até hoje. A 432 traz datas futuras, por isso o corte."""
    from bcb import sgs

    hoje = agora().date()
    df = sgs.get({"v": codigo}, start=hoje - timedelta(days=dias), end=hoje, timeout=ESPERA)
    linhas = [(i.date(), numero(v)) for i, v in df["v"].dropna().items() if i.date() <= hoje]
    if not linhas:
        raise ValueError("resposta sem dados")
    return sorted(linhas)


def buscar_sgs(codigo: int, dias: int) -> tuple[dict, str]:
    dia, v = _sgs(codigo, dias)[-1]
    return {"valor": v}, dia.isoformat()


def buscar_ptax() -> tuple[dict, str]:
    from bcb import PTAX

    hoje = agora().date()
    ep = PTAX(timeout=ESPERA).get_endpoint("CotacaoDolarPeriodo")
    df = (ep.query().parameters(dataInicial=hoje - timedelta(days=15), dataFinalCotacao=hoje)
          .collect(timeout=ESPERA))
    if df.empty:
        raise ValueError("resposta sem dados")
    df = df.sort_values("dataHoraCotacao")
    u = df.iloc[-1]
    venda = numero(u["cotacaoVenda"])
    valor = {"compra": numero(u["cotacaoCompra"]), "venda": venda, "variacao": None}
    if len(df) > 1:
        valor["variacao"] = (venda / numero(df.iloc[-2]["cotacaoVenda"]) - 1) * 100
    return valor, u["dataHoraCotacao"].to_pydatetime().isoformat(timespec="minutes")


def buscar_focus() -> tuple[dict, str]:
    """Medianas do Focus para o ano que vem (base de 30 dias)."""
    from bcb import Expectativas

    hoje = agora().date()
    ano = hoje.year + 1
    ep = Expectativas(timeout=ESPERA).get_endpoint("ExpectativasMercadoAnuais")
    medianas, datas = {}, []
    for indicador, _, _ in FOCUS:
        df = (ep.query()
              .filter(ep.Indicador == indicador, ep.DataReferencia == ano, ep.baseCalculo == 0)
              .filter(ep.Data >= (hoje - timedelta(days=45)).isoformat())
              .collect(timeout=ESPERA))
        if indicador == "PIB Total" and "IndicadorDetalhe" in df:
            df = df[df["IndicadorDetalhe"].isna() | (df["IndicadorDetalhe"] == "")]
        if df.empty:
            raise ValueError(f"resposta sem {indicador} {ano}")
        df = df.sort_values("Data")
        u = df.iloc[-1]
        antes = df[df["Data"] <= u["Data"] - timedelta(days=28)]
        medianas[indicador] = {
            "mediana": numero(u["Mediana"]),
            "ha4semanas": numero(antes.iloc[-1]["Mediana"]) if len(antes) else None,
            "data": u["Data"].date().isoformat(),
        }
        datas.append(medianas[indicador]["data"])
    return {"ano": ano, "medianas": medianas}, min(datas)


def _fred(series: list[str], dias: int) -> dict[str, list[tuple[str, float]]]:
    """Séries do FRED, o banco de dados do Fed de St. Louis (as de um pedido têm a mesma frequência)."""
    import csv
    import httpx  # vem com o python-bcb

    desde = agora().date() - timedelta(days=dias)
    r = httpx.get("https://fred.stlouisfed.org/graph/fredgraph.csv", timeout=ESPERA,
                  params={"id": ",".join(series), "cosd": desde.isoformat()})
    r.raise_for_status()
    linhas = list(csv.DictReader(r.text.splitlines()))
    # dia sem dado vem em branco (feriado, por exemplo)
    saida = {s: [(l["observation_date"], numero(l[s])) for l in linhas if l.get(s)] for s in series}
    if not all(saida.values()):
        raise ValueError("resposta sem dados")
    return saida


def _compara(serie: list[tuple[str, float]], atras: int, conta: Callable) -> dict | None:
    """Último mês contra o de "atras" meses antes; se esse mês não existe na série, não calcula."""
    dia, v = serie[-1]
    d = date.fromisoformat(dia)
    m = d.year * 12 + d.month - 1 - atras
    antes = dict(serie).get(date(m // 12, m % 12 + 1, 1).isoformat())
    return None if antes is None else {"data": dia, "v": conta(v, antes)}


def buscar_fed() -> tuple[dict, str]:
    s = _fred(["DFEDTARL", "DFEDTARU"], 15)
    return {"min": s["DFEDTARL"][-1][1], "max": s["DFEDTARU"][-1][1]}, s["DFEDTARU"][-1][0]


def buscar_mensais_eua() -> tuple[dict, str]:
    """As mesmas contas de src/lib/eua.js, do site."""
    s = _fred(["CPIAUCSL", "CPIAUCNS", "CPILFENS", "PCEPI", "PCEPILFE", "UNRATE", "PAYEMS"], 500)
    pct = lambda a, b: (a / b - 1) * 100  # noqa: E731
    dia, desemprego = s["UNRATE"][-1]
    return {
        "cpi_mes": _compara(s["CPIAUCSL"], 1, pct), "cpi_12m": _compara(s["CPIAUCNS"], 12, pct),
        "nucleo_12m": _compara(s["CPILFENS"], 12, pct), "pce_12m": _compara(s["PCEPI"], 12, pct),
        "nucleo_pce_12m": _compara(s["PCEPILFE"], 12, pct), "desemprego": {"data": dia, "v": desemprego},
        "vagas": _compara(s["PAYEMS"], 1, lambda a, b: a - b),
    }, dia


def buscar_tesouro() -> tuple[dict, str]:
    s = _fred(["DGS2", "DGS10", "DGS30"], 20)
    return {"a2": s["DGS2"][-1][1], "a10": s["DGS10"][-1][1], "a30": s["DGS30"][-1][1]}, s["DGS10"][-1][0]


def buscar_ultimo_fred(serie: str, dias: int) -> tuple[dict, str]:
    dia, v = _fred([serie], dias)[serie][-1]
    return {"v": v}, dia


def duas_vezes(buscar: Callable[[], tuple[dict, str]]) -> tuple[dict, str]:
    """A fonte oscila (o Banco Central mais que o Yahoo): uma segunda chance antes de desistir."""
    try:
        return buscar()
    except Exception:
        time.sleep(3)
        return buscar()


# chave -> (fonte, nome do dado, função)
FONTES: dict[str, tuple[str, str, Callable[[], tuple[dict, str]]]] = {
    "selic": ("Banco Central", "Selic", lambda: duas_vezes(lambda: buscar_sgs(432, 15))),
    "ipca_mes": ("Banco Central", "IPCA do mês", lambda: duas_vezes(lambda: buscar_sgs(433, 150))),
    "ipca_12m": ("Banco Central", "IPCA 12 meses", lambda: duas_vezes(lambda: buscar_sgs(13522, 150))),
    "ptax": ("Banco Central", "PTAX", lambda: duas_vezes(buscar_ptax)),
    "focus": ("Banco Central", "Focus", lambda: duas_vezes(buscar_focus)),
    "eua_fed": ("FRED", "juros do Fed", lambda: duas_vezes(buscar_fed)),
    "eua_mensais": ("FRED", "inflação e emprego dos EUA", lambda: duas_vezes(buscar_mensais_eua)),
    "eua_pedidos": ("FRED", "seguro-desemprego", lambda: duas_vezes(lambda: buscar_ultimo_fred("ICSA", 40))),
    "eua_pib": ("FRED", "PIB dos EUA", lambda: duas_vezes(lambda: buscar_ultimo_fred("A191RL1Q225SBEA", 400))),
    "eua_tesouro": ("FRED", "títulos dos EUA", lambda: duas_vezes(buscar_tesouro)),
    "eua_hipoteca": ("FRED", "hipoteca nos EUA", lambda: duas_vezes(lambda: buscar_ultimo_fred("MORTGAGE30US", 40))),
}
for _t, _cod, _, _ in INDICES:
    FONTES[_t] = ("Yahoo Finance", _cod, lambda t=_t: buscar_cotacao(t))
FONTES["valores"] = ("Yahoo Finance", "valor de mercado", buscar_valores)
COTACOES = [t for t, *_ in INDICES]
BANCO_CENTRAL = ["selic", "ipca_mes", "ipca_12m", "ptax", "focus"]
EUA = [k for k in FONTES if k.startswith("eua_")]
PAISES = BANCO_CENTRAL + EUA


def motivo(e: BaseException) -> str:
    """Erro em português curto, para caber na tela."""
    cadeia, x = "", e
    while x is not None:
        cadeia += f" {type(x).__name__} {x}"
        x = x.__cause__ or x.__context__
    c = cadeia.lower()
    if "ratelimit" in c or "429" in c or "too many" in c:
        return "limite de consultas atingido"
    codigo = re.search(r"status(?:_code)?[ =:]*([45]\d\d)|http error ([45]\d\d)", c)
    if codigo:
        return f"erro {codigo.group(1) or codigo.group(2)} no servidor da fonte"
    if "timeout" in c or "timed out" in c:
        return "tempo esgotado"
    if "resposta sem" in c or "valor vazio" in c:
        return str(e)
    if any(s in c for s in ("connect", "proxy", "resolve", "network", "dns")):
        return "sem conexão"
    texto = re.sub(r"https?://\S+", "", str(e)).strip().splitlines()
    return "resposta inválida da fonte" if any(x in c for x in ("json", "xml", "expected object")) or not texto else texto[0][:60]


# ---------------------------------------------------------------- memória

class Base:
    """Guarda o último dado bom de cada fonte, na memória e em disco."""

    def __init__(self, arquivo: Path = ARQUIVO):
        self.arquivo = arquivo
        self.trava = threading.Lock()
        self.dados = {k: Dado() for k in [*FONTES, *NOMES]}
        try:
            for k, d in json.loads(arquivo.read_text("utf-8")).items():
                if k in self.dados and d["valor"] and d["data"]:
                    self.dados[k] = Dado(d["valor"], d["data"], d["consultado"])
        except (OSError, ValueError, KeyError, TypeError, AttributeError):
            pass  # sem arquivo (ou estragado): começa vazio
        if not self.dados["valores"].valor:
            try:
                v = json.loads(VALORES.read_text("utf-8"))
                self.dados["valores"] = Dado(v["usd"], v["data"], v["data"])
            except (OSError, ValueError, KeyError):
                pass

    def empresas(self, grupo: str) -> list[str]:
        """Códigos do grupo; os rankings seguem o último valor de mercado conhecido."""
        for g in GRUPOS:
            if g["id"] == grupo:
                return [t for t, _ in g["empresas"]]
        _, _, _, origem, n = next(r for r in RANKINGS if r[0] == grupo)
        usd = self.dados["valores"].valor or {}
        todas = [t for g in GRUPOS if g["id"] in origem for t, _ in g["empresas"] if t in usd]
        return sorted(todas, key=lambda t: -usd[t])[:n]

    def atualizar_lote(self, tickers: list[str]) -> None:
        for t in tickers:
            self.dados[t].buscando = True
        try:
            novos, erro = duas_vezes(lambda: buscar_lote(tickers)), "sem cotação na resposta"
        except Exception as e:
            novos, erro = {}, motivo(e)
        hora = agora().isoformat(timespec="seconds")
        with self.trava:
            for t in tickers:
                velho = self.dados[t]
                self.dados[t] = (Dado(*novos[t], hora, None, False) if t in novos
                                 else Dado(velho.valor, velho.data, velho.consultado, erro, False))
            if novos:
                self._gravar()

    def atualizar(self, chave: str) -> None:
        self.dados[chave].buscando = True
        try:
            valor, data = FONTES[chave][2]()
            novo = Dado(valor, data, agora().isoformat(timespec="seconds"), None, False)
        except Exception as e:
            velho = self.dados[chave]
            novo = Dado(velho.valor, velho.data, velho.consultado, motivo(e), False)
        with self.trava:
            self.dados[chave] = novo
            if novo.erro is None:
                self._gravar()

    def _gravar(self) -> None:
        saida = {k: {"valor": d.valor, "data": d.data, "consultado": d.consultado}
                 for k, d in self.dados.items() if d.valor}
        try:
            self.arquivo.parent.mkdir(exist_ok=True)
            tmp = self.arquivo.with_suffix(".tmp")
            tmp.write_text(json.dumps(saida, ensure_ascii=False), "utf-8")
            os.replace(tmp, self.arquivo)
        except OSError:
            pass


if __name__ == "__main__":  # renova o valores.json que vai com o programa e com o site
    _usd, _data = buscar_valores()
    VALORES.write_text(json.dumps({"data": _data, "usd": _usd}, indent=0), "utf-8")
    print(f"{len(_usd)} de {len(NOMES)} empresas, {_data}")
