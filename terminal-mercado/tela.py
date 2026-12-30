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

from dados import COTACOES, FOCUS, FONTES, GRUPOS, INDICES, LOTE, NOMES, PAISES, RANKINGS, Base, Dado, agora

AMBAR, ALTA, BAIXA, FRACO, AVISO = "#ffb000", "#3ddc84", "#ff5c5c", "#9a9a9a", "#ffd75f"
# abas: brasil, exterior, rankings, eua, europa, asia -> (id, nome, nome curto)
_G = [(g["id"], g["nome"], g["curto"]) for g in GRUPOS]
ABAS = _G[:2] + [(i, n, c) for i, n, c, _, _ in RANKINGS] + _G[2:]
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


def codigo(ticker: str) -> str:
    return ticker.split(".")[0]


def grande(usd: float | None) -> str:
    if not usd:
        return "n/d"
    return f"US$ {num(usd / 1e12)} tri" if usd >= 1e12 else f"US$ {num(usd / 1e9, 1)} bi"


def preco(v: float, unidade: str) -> str:
    return f"{num(v, 0)} pts" if unidade == "pts" else f"{unidade} {num(v, 0 if v >= 10000 and unidade != 'US$' else 2)}"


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


class Abas(Painel):
    def render(self) -> Text:
        curto = self.size.width < 150
        t = Text(no_wrap=True, overflow="crop")
        for i, (id_, nome, nome_curto) in enumerate(ABAS):
            estilo = f"bold black on {AMBAR}" if id_ == self.app.aba else FRACO
            t.append(f" {i + 1} {nome_curto if curto else nome} ", estilo)
        return t

    def on_click(self, ev) -> None:
        x = 0
        for i, (_, nome, nome_curto) in enumerate(ABAS):
            x += len(f" {i + 1} {nome_curto if self.size.width < 150 else nome} ")
            if ev.x < x:
                return self.app.action_aba(i)


class Lista(Painel):
    inicio = 0  # primeira linha visível

    def render(self) -> Text:
        larg, alt = self.content_size
        lista = self.app.lista()
        cabem = max(alt - 1, 1)
        escolhida = self.app.posicao()
        self.inicio = max(min(self.inicio, escolhida, max(len(lista) - cabem, 0)), escolhida - cabem + 1)
        estreita = larg < 60  # sem espaço para tudo: fica o nome, sem código e sem hora
        cod = 0 if estreita else 7
        nome = 24 if larg >= 100 else 16 if larg >= 74 else 12 if estreita else 0
        lp, ld = (12, 6) if estreita else (14, 12)
        cap = 16 if larg >= 88 else 0
        fixo = 2 + cod + nome + lp + 11 + cap + ld + 2
        graf = max(larg - fixo, 0)
        usd = self.dado("valores").valor or {}
        t = Text(no_wrap=True, overflow="crop")
        t.append(f"  {'CÓDIGO'[:cod]:<{cod}}{'NOME'[:nome]:<{nome}}{'PREÇO':>{lp}}{'DIA':>10}{'' if estreita else ' '}"
                 f"{'VALOR'[:cap]:>{cap}}{'DATA' if estreita else 'DADO DE':>{ld}}  {'6 MESES'[:graf]:<{graf}}", f"bold {AMBAR}")
        t.truncate(larg)
        if not lista:
            t.append("\n").append_text(Text("  Falta o valor de mercado para montar este ranking: ", AVISO))
            t.append_text(vazio(self.dado("valores")))
        for i in range(self.inicio, min(self.inicio + cabem, len(lista))):
            ticker = lista[i]
            d, on = self.dado(ticker), i == escolhida
            l = Text(f"{'▶' if on else ' '} {codigo(ticker)[:cod]:<{cod}}", "bold")
            l.append(f"{NOMES[ticker][:nome - 1]:<{nome}}" if nome else "", "not bold")
            if d.valor:
                v = variacao(d.valor["variacao"])
                l.append(f"{preco(d.valor['preco'], d.valor['moeda']):>{lp}}")
                l.append(" " * max(10 - len(v), 0)).append_text(v).append("" if estreita else " ")
                l.append(f"{grande(usd.get(ticker)):>{cap}}" if cap else "", "not bold")
                l.append(f"{('⚠' if d.erro else '') + quando(d.data[:10] if estreita else d.data, True):>{ld}}  ",
                         AVISO if d.erro else FRACO)
                if graf > 0:
                    p = d.valor["precos"]
                    if len(p) > graf:  # amostra o período inteiro na largura que houver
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
        if i and i.y >= 1 and self.inicio + i.y - 1 < len(self.app.lista()):
            self.app.escolher(self.inicio + i.y - 1)


class Grafico(Painel):
    def titulos(self) -> None:
        ticker = self.app.escolhida
        if not ticker:
            self.border_title = self.border_subtitle = ""
            return
        d = self.dado(ticker)
        self.border_title = f"{codigo(ticker)}  {NOMES[ticker].upper()}"
        self.border_subtitle = "Fonte: Yahoo Finance" + (f" · {quando(d.data)}" if d.valor else "")

    def render(self) -> Text:
        ticker = self.app.escolhida
        if not ticker:
            return Text("")
        d, un = self.dado(ticker), (self.dado(ticker).valor or {}).get("moeda", "")
        if not d.valor:
            return vazio(d)
        p, dias = d.valor["precos"], d.valor["dias"]
        larg, alt = self.content_size
        t = Text(no_wrap=True, overflow="crop")
        t.append(preco(d.valor["preco"], un), "bold").append("  ").append_text(variacao(d.valor["variacao"]))
        t.append(" no dia", FRACO)
        cap = self.dado("valores")
        if larg >= 70 and cap.valor and ticker in cap.valor:
            t.append(f"   vale {grande(cap.valor[ticker])} na Bolsa (Yahoo, {quando(cap.data[:10])})", FRACO)
        if d.erro:
            t.append(f"  ⚠ Yahoo: {d.erro}", AVISO)
        t.append(f"\nMín {num(min(p))}  Máx {num(max(p))}", FRACO)
        t.append(f" (fechamentos de {quando(dias[0])} até {quando(dias[-1])})" if larg >= 70 else "", FRACO)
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


def trimestre(data: str) -> str:
    return f"{(int(data[5:7]) + 2) // 3}º tri. de {data[:4]}"


class Pais(Static):
    """Coluna da direita: um país por vez, ou os dois quando a janela é alta."""

    @staticmethod
    def ajudas(larg: int):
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

        return t, titulo, par, fonte


class Brasil(Pais):
    nome, origem = "BRASIL", "Banco Central"

    def compor(self) -> Text:
        D = self.app.base.dados
        larg = max(self.content_size.width, 28)
        t, titulo, par, fonte = self.ajudas(larg)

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


class EstadosUnidos(Pais):
    nome, origem = "ESTADOS UNIDOS", "FRED"

    def compor(self) -> Text:
        D = self.app.base.dados
        larg = max(self.content_size.width, 28)
        t, titulo, par, fonte = self.ajudas(larg)

        def item(chave: str, faz, orgao: str, data=quando) -> None:
            d = D[chave]
            if d.valor:
                faz(d.valor)
                fonte(d, orgao, data(d.data))
            else:
                t.append(FONTES[chave][1] + ": ").append_text(vazio(d)).append("\n")

        titulo("JUROS DO FED")
        item("eua_fed", lambda v: par("Meta", f"{num(v['min'])}% a {num(v['max'])}%"), "Fed")
        d = D["eua_mensais"]
        v = d.valor
        pct = lambda x: f"{num(x, 1)}%"  # noqa: E731
        vagas = lambda x: f"{'+' if x > 0 else ''}{num(x, 0)} mil"  # noqa: E731
        for nome, orgao, linhas in (
            ("INFLAÇÃO", "BLS e BEA", (("cpi_mes", "CPI do mês", pct), ("cpi_12m", "CPI 12 meses", pct),
                                       ("nucleo_12m", "Núcleo do CPI 12 meses", pct), ("pce_12m", "PCE 12 meses", pct),
                                       ("nucleo_pce_12m", "Núcleo do PCE 12 meses", pct))),
            ("EMPREGO", "BLS", (("desemprego", "Desemprego", pct), ("vagas", "Vagas no mês", vagas)))):
            titulo(nome)
            if not v:
                t.append_text(vazio(d)).append("\n")
                continue
            for chave, rot, f in linhas:
                par(rot, f(v[chave]["v"]) if v[chave] else "n/d")
            refs = dict.fromkeys(mes(v[c]["data"]) for c, _, _ in linhas if v[c])
            fonte(d, orgao, "ref. " + " e ".join(refs))
        item("eua_pedidos", lambda v: par("Seguro-desemprego", f"{num(v['v'] / 1000, 0)} mil"), "Trabalho",
             lambda x: f"semana até {quando(x)}")
        titulo("PIB")
        item("eua_pib", lambda v: par("Ritmo anual no trimestre", pct(v["v"])), "BEA",
             trimestre)
        titulo("JUROS DE MERCADO")
        item("eua_tesouro", lambda v: [par(f"Tesouro {n} anos", f"{num(v[f'a{n}'])}% a.a.") for n in (2, 10, 30)], "Fed")
        item("eua_hipoteca", lambda v: par("Hipoteca 30 anos", f"{num(v['v'])}% a.a."), "Freddie Mac")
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
    Abas {{ height: 1; }}
    Lista {{ height: 1fr; min-height: 9; }}
    Grafico {{ height: 1fr; }}
    Lista, Grafico, #direita {{ border: round #6b4a00; border-title-color: {AMBAR}; border-subtitle-color: {FRACO}; }}
    #direita {{ width: 44; padding: 0 1; scrollbar-size-vertical: 1; }}
    .estreita #direita {{ width: 36; padding: 0; }}
    Pais {{ height: auto; }}
    #divisa {{ height: 2; color: {AMBAR}; text-style: bold; }}
    #aviso {{ height: auto; max-height: 6; padding: 0 1; }}
    Footer {{ background: #1a1200; }}
    """
    BINDINGS = [
        Binding("up,left", "mover(-1)", "Ação anterior", key_display="↑←", priority=True),
        Binding("down,right", "mover(1)", "Próxima ação", key_display="↓→", priority=True),
        Binding("tab", "trocar_aba(1)", "Próxima aba", key_display="Tab", priority=True),
        Binding("shift+tab", "trocar_aba(-1)", show=False, priority=True),
        Binding("pagedown", "mover(10)", show=False, priority=True),
        Binding("pageup", "mover(-10)", show=False, priority=True),
        *[Binding(str(i + 1), f"aba({i})", show=False) for i in range(len(ABAS))],
        Binding("p", "trocar_pais", "Brasil/EUA"),
        Binding("r", "consultar", "Consultar de novo"),
        Binding("q", "quit", "Sair"),
    ]

    def __init__(self, base: Base | None = None):
        super().__init__()
        self.base = base or Base()
        self.aba = ABAS[0][0]
        self.pais = 0  # 0 Brasil, 1 Estados Unidos
        self.escolhida = self.lista()[0]  # código, para não trocar de empresa se o ranking mudar
        self.em_curso: set[str] = set()
        self.vagas = threading.Semaphore(4)  # sem afogar as fontes

    def compose(self) -> ComposeResult:
        with Horizontal(id="faixa"):
            for item in INDICES:
                yield Indice(item)
        yield Abas()
        with Horizontal(id="corpo"):
            with Vertical(id="esquerda"):
                yield Lista()
                yield Grafico()
            with VerticalScroll(id="direita", can_focus=False):
                yield Brasil()
                yield Static("\n─── ESTADOS UNIDOS", id="divisa")
                yield EstadosUnidos()
        yield Static(id="aviso")
        yield Footer()

    def on_mount(self) -> None:
        self.query_one(Lista).border_subtitle = "Yahoo Finance · hora de Brasília"
        self.action_consultar()
        # a cada 2 minutos: índices, empresas da aba aberta e o que falhou no Banco Central e no FRED
        self.set_interval(120, lambda: self.buscar(
            COTACOES + [k for k in PAISES if self.base.dados[k].erro], self.lista()))
        # o valor de mercado tem limite de consultas no Yahoo, por isso vai devagar
        self.set_interval(1800, lambda: self.buscar([*PAISES, "valores"]))
        self.call_after_refresh(self.redesenhar)

    def on_resize(self, ev) -> None:
        self.screen.set_class(ev.size.width < 110, "estreita")
        self.call_after_refresh(self.redesenhar)

    def redesenhar(self) -> None:
        nome = next(n for i, n, _ in ABAS if i == self.aba)
        self.query_one(Lista).border_title = f"{nome.upper()} ({self.posicao() + 1 if self.escolhida else 0} de {len(self.lista())})"
        self.query_one(Grafico).titulos()
        for w in self.query(Painel):
            w.refresh()
        for w in self.query(Pais):
            w.update(w.compor())
        self.mostrar_paises()
        self.query_one("#aviso", Static).update(self.aviso())

    def mostrar_paises(self) -> None:
        """Os dois países quando cabem na altura; se não, um por vez, trocados com a tecla p."""
        caixa = self.query_one("#direita")
        paises = list(self.query(Pais))
        linhas = sum(str(w.compor()).count("\n") + 1 for w in paises) + 2
        juntos = caixa.content_size.height >= linhas
        for i, w in enumerate(paises):
            w.display = juntos or i == self.pais
        self.query_one("#divisa").display = juntos
        outro = paises[1 - self.pais].nome
        caixa.border_title = "BRASIL" if juntos else f"{paises[self.pais].nome} (p: {outro})"
        caixa.border_subtitle = "Fontes: Banco Central e FRED" if juntos else f"Fonte: {paises[self.pais].origem}"

    def action_trocar_pais(self) -> None:
        self.pais = 1 - self.pais
        self.query_one("#direita").scroll_home(animate=False)
        self.redesenhar()

    def aviso(self) -> Text:
        """Diz qual fonte falhou, por quê, e de quando é o último dado."""
        if self.em_curso:
            return Text("Consultando as fontes…", FRACO)
        chaves = [*COTACOES, *PAISES, "valores", *self.lista()]  # só o que está na tela
        na_tela = [(k, self.base.dados[k]) for k in chaves]
        falhas = [(k, d) for k, d in na_tela if d.erro]
        if not falhas:
            horas = [d.consultado for _, d in na_tela if d.consultado]
            return Text(f"Todas as fontes responderam. Consulta mais antiga na tela: {quando(min(horas))[:16]}"
                        if horas else "", FRACO)
        # agrupa por fonte e motivo; dentro, por data do último dado
        grupos: dict[tuple, dict[str, list[str]]] = {}
        for k, d in falhas:
            fonte, nome = FONTES[k][:2] if k in FONTES else ("Yahoo Finance", codigo(k))
            if not d.valor:
                data = "sem dado guardado"
            elif k.startswith("ipca") or k == "eua_mensais":
                data = f"último: {mes(d.data)}"
            elif k == "eua_pib":
                data = f"último: {trimestre(d.data)}"
            else:
                data = f"último: {quando(d.data[:10])}"
            grupos.setdefault((fonte, d.erro), {}).setdefault(data, []).append(nome)
        partes = [f"{fonte} ({erro}): " + "; ".join(
            (", ".join(n) if len(n) <= 5 else ", ".join(n[:4]) + f" e mais {len(n) - 4}") + f", {data}"
            for data, n in datas.items()) for (fonte, erro), datas in grupos.items()]
        return Text("\n".join("⚠ Não respondeu: " + p for p in partes), AVISO)

    # ------------------------------------------------------------ ações

    def lista(self) -> list[str]:
        return self.base.empresas(self.aba)

    def posicao(self) -> int:
        lista = self.lista()
        return lista.index(self.escolhida) if self.escolhida in lista else 0

    def buscar(self, chaves: list[str], empresas: list[str] = ()) -> None:
        livres = [t for t in empresas if t not in self.em_curso]
        pedidos = [[k] for k in chaves if k not in self.em_curso]
        pedidos += [livres[i:i + LOTE] for i in range(0, len(livres), LOTE)]
        for p in pedidos:
            self.em_curso.update(p)
            threading.Thread(target=self._busca, args=(p,), daemon=True).start()

    def _busca(self, pedido: list[str]) -> None:
        with self.vagas:
            if pedido[0] in FONTES:
                self.base.atualizar(pedido[0])
            else:
                self.base.atualizar_lote(pedido)
        try:
            self.call_from_thread(self._chegou, pedido)
        except Exception:
            pass  # a tela já fechou

    def _chegou(self, pedido: list[str]) -> None:
        self.em_curso.difference_update(pedido)
        if pedido == ["valores"]:  # o ranking pode ter mudado de integrantes
            self.buscar([], [t for t in self.lista() if not self.base.dados[t].consultado])
        self.redesenhar()

    def escolher(self, i: int) -> None:
        lista = self.lista()
        if lista:
            self.escolhida = lista[i]
        self.redesenhar()

    def action_mover(self, passo: int) -> None:
        n = len(self.lista())
        i = self.posicao() + passo
        # de um em um dá a volta; de dez em dez para na ponta
        self.escolher(i % n if n and abs(passo) == 1 else max(0, min(i, n - 1)))

    def action_aba(self, i: int) -> None:
        self.aba = ABAS[i % len(ABAS)][0]
        lista = self.lista()
        self.escolhida = lista[0] if lista else ""
        self.query_one(Lista).inicio = 0
        self.buscar([], lista)
        self.redesenhar()

    def action_trocar_aba(self, passo: int) -> None:
        self.action_aba([a[0] for a in ABAS].index(self.aba) + passo)

    def action_consultar(self) -> None:
        self.buscar([*COTACOES, *PAISES, "valores"], self.lista())
        self.redesenhar()
