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
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any, Callable
from zoneinfo import ZoneInfo

BRASILIA = ZoneInfo("America/Sao_Paulo")
ARQUIVO = Path(__file__).resolve().parent / ".dados" / "ultimos.json"
ESPERA = 10  # segundos por pedido

# (código no Yahoo, código na tela, nome, moeda/unidade)
INDICES = [
    ("^BVSP", "IBOVESPA", "Ibovespa", "pts"),
    ("BZ=F", "PETRÓLEO BRENT (futuro)", "Petróleo Brent", "US$"),
    ("GC=F", "OURO (futuro)", "Ouro", "US$"),
    ("BTC-USD", "BITCOIN", "Bitcoin", "US$"),
]
ACOES = [
    ("PETR4.SA", "PETR4", "Petrobras", "R$"),
    ("VALE3.SA", "VALE3", "Vale", "R$"),
    ("ITUB4.SA", "ITUB4", "Itaú", "R$"),
    ("BBAS3.SA", "BBAS3", "Banco do Brasil", "R$"),
    ("WEGE3.SA", "WEGE3", "WEG", "R$"),
    ("EMBJ3.SA", "EMBJ3", "Embraer", "R$"),  # era EMBR3 até nov/2025
    ("MGLU3.SA", "MGLU3", "Magazine Luiza", "R$"),
]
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


def duas_vezes(buscar: Callable[[], tuple[dict, str]]) -> tuple[dict, str]:
    """O servidor do Banco Central oscila: uma segunda chance antes de desistir."""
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
}
for _t, _cod, _, _ in INDICES + ACOES:
    FONTES[_t] = ("Yahoo Finance", _cod, lambda t=_t: buscar_cotacao(t))
COTACOES = [t for t, *_ in INDICES + ACOES]
BANCO_CENTRAL = ["selic", "ipca_mes", "ipca_12m", "ptax", "focus"]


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
        self.dados = {k: Dado() for k in FONTES}
        try:
            for k, d in json.loads(arquivo.read_text("utf-8")).items():
                if k in self.dados and d["valor"] and d["data"]:
                    self.dados[k] = Dado(d["valor"], d["data"], d["consultado"])
        except (OSError, ValueError, KeyError, TypeError, AttributeError):
            pass  # sem arquivo (ou estragado): começa vazio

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
