"""A tela do terminal, feita com o Textual."""
from __future__ import annotations

import threading
from datetime import date, datetime

from rich.text import Text
from textual.app import App, ComposeResult
from textual.binding import Binding
from textual.containers import Horizontal, Vertical, VerticalScroll
from textual.widget import Widget
from textual.widgets import Footer, Static

from dados import ACOES, BANCO_CENTRAL, COTACOES, FOCUS, FONTES, INDICES, Base, Dado, agora

AMBAR, ALTA, BAIXA, FRACO, AVISO = "#ffb000", "#3ddc84", "#ff5c5c", "#9a9a9a", "#ffd75f"
MESES = "jan fev mar abr mai jun jul ago set out nov dez".split()


# ---------------------------------------------------------------- formatos

def num(v: float, casas: int = 2) -> str:
    return f"{v:,.{casas}f}".replace(",", "_").replace(".", ",").replace("_", ".")


def quando(iso: str | None, curto: bool = False) -> str:
    if not iso:
        return "sem data"
    d = datetime.fromisoformat(iso)
    dia = f"{d:%d/%m}" if curto else f"{d:%d/%m/%Y}"
    return f"{dia} {d:%H:%M}" if "T" in iso else dia


def mes(iso: str) -> str:
    d = date.fromisoformat(iso)
    return f"{MESES[d.month - 1]}/{d.year}"


def variacao(v: float | None) -> Text:
    if v is None:
        return Text("n/d", FRACO)
    r = round(v, 2)
    if r == 0:
        return Text("= 0,00%", FRACO)
    return Text(f"{'▲' if r > 0 else '▼'} {num(abs(r))}%", ALTA if r > 0 else BAIXA)


def cor(v: float | None) -> str:
    return FRACO if not v else ALTA if v > 0 else BAIXA


def vazio(d: Dado) -> Text:
    return Text("consultando…", FRACO) if d.buscando else Text(f"sem dado: {d.erro}", AVISO)


def preco(v: float, unidade: str) -> str:
    return f"{num(v, 0)} pts" if unidade == "pts" else f"{unidade} {num(v)}"


# ---------------------------------------------------------------- desenhos

def mini(precos: list[float], largura: int) -> str:
    p = precos[-largura:]
    lo, hi = min(p), max(p)
    return "".join("▁▂▃▄▅▆▇█"[round((x - lo) / (hi - lo) * 7) if hi > lo else 3] for x in p)


PONTOS = ((0x01, 0x08), (0x02, 0x10), (0x04, 0x20), (0x40, 0x80))


def linha(precos: list[float], larg: int, alt: int) -> list[str]:
    """Linha contínua em braille: cada caractere vale 2x4 pontos."""
    lo, hi = min(precos), max(precos)
    grade = [[0] * larg for _ in range(alt)]
    W, H = larg * 2, alt * 4
    antes = None
    for x in range(W):
        pos = x * (len(precos) - 1) / max(W - 1, 1)
        i = min(int(pos), len(precos) - 2)
        v = precos[i] + (precos[i + 1] - precos[i]) * (pos - i)
        y = round((hi - v) / (hi - lo) * (H - 1)) if hi > lo else H // 2
        ys = range(y, y + 1) if antes is None else range(min(y, antes), max(y, antes) + 1)
        for yy in ys:
            grade[yy // 4][x // 2] |= PONTOS[yy % 4][x % 2]
        antes = y
    return ["".join(chr(0x2800 + c) if c else " " for c in l) for l in grade]


# ---------------------------------------------------------------- painéis

class Painel(Widget):
    can_focus = False

    @property
    def base(self) -> Base:
        return self.app.base

    def dado(self, chave: str) -> Dado:
        return self.base.dados[chave]


class Indice(Painel):
    def __init__(self, item: tuple):
        super().__init__()
        self.item = item
        self.border_title = item[1]
        self.border_subtitle = "Yahoo Finance"

    def render(self) -> Text:
        d = self.dado(self.item[0])
        if not d.valor:
            return vazio(d)
        t = Text(preco(d.valor["preco"], self.item[3]), "bold", no_wrap=True)
        t.append("\n").append_text(variacao(d.valor["variacao"]))
        t.append("\n").append(("⚠ " if d.erro else "") + quando(d.data, True),
                              AVISO if d.erro else FRACO)
        return t


class Lista(Painel):
    BORDER_TITLE = "AÇÕES"

    def render(self) -> Text:
        larg = self.content_size.width
        nome = 16 if larg >= 74 else 0
        fixo = 2 + 7 + nome + 10 + 11 + 14
        graf = max(larg - fixo, 0)
        t = Text(no_wrap=True, overflow="crop")
        t.append(f"  {'CÓDIGO':<7}{'NOME'[:nome]:<{nome}}{'PREÇO R$':>10}{'DIA':>10} "
                 f"{'DADO DE':>12}  {'6 MESES'[:graf]:<{graf}}", f"bold {AMBAR}")
        for i, (ticker, cod, n, _) in enumerate(ACOES):
            d, on = self.dado(ticker), i == self.app.escolhida
            l = Text(f"{'▶' if on else ' '} {cod:<7}", "bold")
            l.append(f"{n:<{nome}}" if nome else "", "not bold")
            if d.valor:
                v = variacao(d.valor["variacao"])
                l.append(f"{num(d.valor['preco']):>10}")
                l.append(" " * max(10 - len(v), 0)).append_text(v).append(" ")
                l.append(f"{('⚠' if d.erro else '') + quando(d.data, True):>12}  ",
                         AVISO if d.erro else FRACO)
                if graf > 0:
                    p = d.valor["precos"]
                    if len(p) > graf:  # amostra os 6 meses inteiros na largura que houver
                        p = [p[round(k * (len(p) - 1) / max(graf - 1, 1))] for k in range(graf)]
                    l.append(mini(p, graf), cor(p[-1] - p[0]))
            else:
                l.append("  ").append_text(vazio(d))
            l.truncate(larg, pad=True)
            if on:
                l.stylize("on #3a2c00")
            t.append("\n").append_text(l)
        return t

    def on_click(self, ev) -> None:
        i = ev.get_content_offset(self)
        if i and 1 <= i.y <= len(ACOES):
            self.app.escolher(i.y - 1)


class Grafico(Painel):
    def render(self) -> Text:
        ticker, cod, nome, un = ACOES[self.app.escolhida]
        d = self.dado(ticker)
        self.border_title = f"{cod}  {nome.upper()}"
        self.border_subtitle = f"{'Fonte: ' if self.size.width >= 70 else ''}Yahoo Finance · {quando(d.data)}" if d.valor else "Fonte: Yahoo Finance"
        if not d.valor:
            return vazio(d)
        p, dias = d.valor["precos"], d.valor["dias"]
        larg, alt = self.content_size
        t = Text(no_wrap=True, overflow="crop")
        t.append(preco(d.valor["preco"], un), "bold").append("  ").append_text(variacao(d.valor["variacao"]))
        if d.valor["anterior"]:
            t.append(f" {'sobre o fechamento anterior,' if larg >= 70 else 'ant.'} {num(d.valor['anterior'])}", FRACO)
        if d.erro:
            t.append(f"  ⚠ Yahoo: {d.erro}", AVISO)
        t.append(f"\nMín {num(min(p))}  Máx {num(max(p))}", FRACO)
        t.append(f" (fechamentos de {quando(dias[0])} até {quando(dias[-1])})" if larg >= 70 else " em 6 meses", FRACO)
        lo, hi = min(p), max(p)
        eixo = max(len(num(hi)), len(num(lo))) + 1
        gw, gh = larg - eixo - 1, alt - 3
        if gw < 10 or gh < 2:
            return t
        marcas = {round(k * (gh - 1) / 4): hi - (hi - lo) * round(k * (gh - 1) / 4) / (gh - 1) for k in range(5)}
        for y, l in enumerate(linha(p, gw, gh)):
            rot = num(marcas[y]) if y in marcas else ""
            t.append(f"\n{rot:>{eixo - 1}} ", FRACO).append("│", FRACO).append(l, AMBAR)
        # nome do mês na posição do primeiro pregão dele
        eixo_x = [" "] * gw
        for i in range(1, len(dias)):
            if dias[i][:7] != dias[i - 1][:7]:
                x = round(i * (gw - 1) / (len(dias) - 1))
                rot = MESES[int(dias[i][5:7]) - 1]
                if x + 3 <= gw and all(c == " " for c in eixo_x[max(x - 1, 0):x + 3]):
                    eixo_x[x:x + 3] = rot
        t.append("\n" + " " * (eixo + 1) + "".join(eixo_x), FRACO)
        return t


class Brasil(Static):
    def compor(self) -> Text:
        D = self.app.base.dados
        larg = max(self.content_size.width, 28)
        t = Text()

        def titulo(s: str) -> None:
            t.append(("\n" if t else "") + s + "\n", f"bold {AMBAR}")

        def par(rot: str, val: Text | str) -> None:
            v = Text(val, "bold") if isinstance(val, str) else val
            t.append(rot).append(" " * max(larg - len(rot) - len(v), 1)).append_text(v).append("\n")

        def fonte(d: Dado, s: str, data: str) -> None:
            t.append(f"{s} · {data}\n", FRACO)
            if d.erro:
                t.append(f"⚠ não respondeu ({d.erro}); este é o último dado\n", AVISO)

        titulo("JUROS")
        d = D["selic"]
        if d.valor:
            par("Selic meta", f"{num(d.valor['valor'])}% a.a.")
            fonte(d, "BCB/SGS 432", quando(d.data))
        else:
            t.append("Selic: ").append_text(vazio(d)).append("\n")

        titulo("INFLAÇÃO")
        for chave, rot, cod in (("ipca_mes", "IPCA do mês", 433), ("ipca_12m", "IPCA 12 meses", 13522)):
            d = D[chave]
            if d.valor:
                par(rot, f"{num(d.valor['valor'])}%")
                fonte(d, f"BCB/SGS {cod}", f"ref. {mes(d.data)}")
            else:
                t.append(f"{rot}: ").append_text(vazio(d)).append("\n")

        titulo("DÓLAR PTAX")
        d = D["ptax"]
        if d.valor:
            par("Venda", f"R$ {num(d.valor['venda'], 4)}")
            par("Compra", f"R$ {num(d.valor['compra'], 4)}")
            par("Venda no dia", variacao(d.valor["variacao"]))
            fonte(d, "BCB/PTAX", quando(d.data))
        else:
            t.append("PTAX: ").append_text(vazio(d)).append("\n")

        d = D["focus"]
        titulo(f"FOCUS PARA {d.valor['ano'] if d.valor else agora().year + 1}")
        if d.valor:
            t.append(f"{'Mediana':<{larg - 20}}{'há 4 sem':>10}{'agora':>10}\n", FRACO)
            for ind, rot, un in FOCUS:
                m = d.valor["medianas"][ind]
                a = m["ha4semanas"]
                nome = f"{rot} ({un})"
                t.append(f"{nome:<{larg - 20}}{num(a) if a is not None else 'n/d':>10}")
                t.append(f"{num(m['mediana']):>10}\n", "bold")
            fonte(d, "BCB/Focus", quando(d.data))
        else:
            t.append_text(vazio(d)).append("\n")
        t.rstrip()
        return t


# ---------------------------------------------------------------- aplicativo

class Terminal(App):
    TITLE = "Terminal Brasil"
    ENABLE_COMMAND_PALETTE = False
    CSS = f"""
    Screen {{ background: #000000; color: #f2f2f2; }}
    #faixa {{ height: 5; }}
    Indice {{ width: 1fr; height: 5; border: round #6b4a00; border-title-color: {AMBAR}; border-subtitle-color: {FRACO}; padding: 0 1; }}
    #corpo {{ height: 1fr; }}
    #esquerda {{ width: 1fr; }}
    Lista {{ height: {len(ACOES) + 3}; }}
    Grafico {{ height: 1fr; }}
    Lista, Grafico, #direita {{ border: round #6b4a00; border-title-color: {AMBAR}; border-subtitle-color: {FRACO}; }}
    #direita {{ width: 44; padding: 0 1; scrollbar-size-vertical: 1; }}
    .estreita #direita {{ width: 36; padding: 0; }}
    Brasil {{ height: auto; }}
    #aviso {{ height: auto; max-height: 6; padding: 0 1; }}
    Footer {{ background: #1a1200; }}
    """
    BINDINGS = [
        Binding("up,left", "mover(-1)", "Ação anterior", key_display="↑←", priority=True),
        Binding("down,right", "mover(1)", "Próxima ação", key_display="↓→", priority=True),
        Binding("r", "consultar", "Consultar de novo"),
        Binding("q", "quit", "Sair"),
    ]

    def __init__(self, base: Base | None = None):
        super().__init__()
        self.base = base or Base()
        self.escolhida = 0
        self.em_curso: set[str] = set()
        self.vagas = threading.Semaphore(4)  # sem afogar as fontes

    def compose(self) -> ComposeResult:
        with Horizontal(id="faixa"):
            for item in INDICES:
                yield Indice(item)
        with Horizontal(id="corpo"):
            with Vertical(id="esquerda"):
                yield Lista()
                yield Grafico()
            with VerticalScroll(id="direita", can_focus=False):
                yield Brasil()
        yield Static(id="aviso")
        yield Footer()

    def on_mount(self) -> None:
        self.query_one(Lista).border_subtitle = "Yahoo Finance · hora de Brasília"
        self.query_one("#direita").border_title = "BRASIL"
        self.query_one("#direita").border_subtitle = "Fonte: Banco Central"
        self.buscar(COTACOES + BANCO_CENTRAL)
        # a cada 2 minutos: cotações e o que tiver falhado no Banco Central
        self.set_interval(120, lambda: self.buscar(
            COTACOES + [k for k in BANCO_CENTRAL if self.base.dados[k].erro]))
        self.set_interval(1800, lambda: self.buscar(BANCO_CENTRAL))
        self.call_after_refresh(self.redesenhar)

    def on_resize(self, ev) -> None:
        self.screen.set_class(ev.size.width < 110, "estreita")
        self.call_after_refresh(self.redesenhar)

    def redesenhar(self) -> None:
        for w in self.query(Painel):
            w.refresh()
        b = self.query_one(Brasil)
        b.update(b.compor())
        self.query_one("#aviso", Static).update(self.aviso())

    def aviso(self) -> Text:
        """Diz qual fonte falhou, por quê, e de quando é o último dado."""
        falhas = [(k, d) for k, d in self.base.dados.items() if d.erro and not d.buscando]
        if self.em_curso:
            return Text(f"Consultando as fontes… faltam {len(self.em_curso)}", FRACO)
        if not falhas:
            horas = [d.consultado for d in self.base.dados.values() if d.consultado]
            return Text(f"Todas as fontes responderam. Consulta mais antiga na tela: {quando(min(horas))[:16]}"
                        if horas else "", FRACO)
        # agrupa por fonte e motivo; dentro, por data do último dado
        grupos: dict[tuple, dict[str, list[str]]] = {}
        for k, d in falhas:
            fonte, nome, _ = FONTES[k]
            if not d.valor:
                data = "sem dado guardado"
            elif k.startswith("ipca"):
                data = f"último: {mes(d.data)}"
            else:
                data = f"último: {quando(d.data[:10])}"
            grupos.setdefault((fonte, d.erro), {}).setdefault(data, []).append(nome)
        partes = [f"{fonte} ({erro}): " + "; ".join(
            ("todas as cotações" if len(n) == len(COTACOES) else ", ".join(n)) + f", {data}"
            for data, n in datas.items()) for (fonte, erro), datas in grupos.items()]
        return Text("\n".join("⚠ Não respondeu: " + p for p in partes), AVISO)

    # ------------------------------------------------------------ ações

    def buscar(self, chaves: list[str]) -> None:
        for k in chaves:
            if k not in self.em_curso:
                self.em_curso.add(k)
                threading.Thread(target=self._busca, args=(k,), daemon=True).start()

    def _busca(self, chave: str) -> None:
        with self.vagas:
            self.base.atualizar(chave)
        try:
            self.call_from_thread(self._chegou, chave)
        except Exception:
            pass  # a tela já fechou

    def _chegou(self, chave: str) -> None:
        self.em_curso.discard(chave)
        self.redesenhar()

    def escolher(self, i: int) -> None:
        self.escolhida = i % len(ACOES)
        self.redesenhar()

    def action_mover(self, passo: int) -> None:
        self.escolher(self.escolhida + passo)

    def action_consultar(self) -> None:
        self.buscar(COTACOES + BANCO_CENTRAL)
        self.redesenhar()
