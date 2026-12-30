"""Rode com: .venv/bin/python -m pip install pytest pytest-asyncio && .venv/bin/python -m pytest testes"""
import sys
from datetime import timedelta
from pathlib import Path

import pandas as pd
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import dados
import tela


def falha():
    raise TimeoutError("timed out")


def cotacao(v=10.0):
    return {"preco": v, "moeda": "R$", "variacao": 1.0, "dias": ["2026-01-02", "2026-02-03"], "precos": [9.0, v]}, "2026-02-03T18:05-03:00"


def test_falha_mantem_ultimo_dado_com_a_data_original(tmp_path, monkeypatch):
    arq = tmp_path / "x" / "u.json"
    monkeypatch.setitem(dados.FONTES, "^BVSP", ("Yahoo", "IBOVESPA", cotacao))
    dados.Base(arq).atualizar("^BVSP")
    monkeypatch.setitem(dados.FONTES, "^BVSP", ("Yahoo", "IBOVESPA", falha))
    b = dados.Base(arq)  # simula fechar e abrir
    b.atualizar("^BVSP")
    d = b.dados["^BVSP"]
    assert (d.valor["preco"], d.data, d.erro) == (10.0, "2026-02-03T18:05-03:00", "tempo esgotado")


def test_sem_dado_guardado_nao_inventa(tmp_path, monkeypatch):
    monkeypatch.setitem(dados.FONTES, "selic", ("BCB", "Selic", falha))
    b = dados.Base(tmp_path / "u.json")
    b.atualizar("selic")
    assert b.dados["selic"].valor is None and b.dados["selic"].erro


def test_arquivo_estragado_nao_derruba(tmp_path):
    arq = tmp_path / "u.json"
    arq.write_text("{quebrado")
    assert dados.Base(arq).dados["selic"].valor is None


def test_selic_descarta_datas_futuras(monkeypatch):
    from bcb import sgs
    hoje = pd.Timestamp(dados.agora().date())
    df = pd.DataFrame({"v": [13.75, 99.0]}, index=[hoje, hoje + timedelta(days=9)])
    monkeypatch.setattr(sgs, "get", lambda *a, **k: df)
    assert dados.buscar_sgs(432, 15) == ({"valor": 13.75}, hoje.date().isoformat())


def test_valor_vazio_e_erro():
    with pytest.raises(ValueError):
        dados.numero(float("nan"))


def test_motivo_curto_e_sem_endereco():
    assert dados.motivo(Exception("OData https://x.bcb.gov.br/a server error (status 503)")) == "erro 503 no servidor da fonte"
    assert "http" not in dados.motivo(Exception("falhou em https://x.bcb.gov.br/a/b"))


def lote_sem_vale(tickers):
    return {t: cotacao() for t in tickers if t != "VALE3.SA"}


def test_lote_marca_so_quem_faltou_e_guarda_o_ultimo(tmp_path, monkeypatch):
    b = dados.Base(tmp_path / "u.json")
    monkeypatch.setattr(dados, "buscar_lote", lambda ts: {t: cotacao(7.0) for t in ts})
    b.atualizar_lote(["PETR4.SA", "VALE3.SA"])
    monkeypatch.setattr(dados, "buscar_lote", lote_sem_vale)
    b.atualizar_lote(["PETR4.SA", "VALE3.SA"])
    assert b.dados["PETR4.SA"].valor["preco"] == 10.0 and not b.dados["PETR4.SA"].erro
    assert b.dados["VALE3.SA"].valor["preco"] == 7.0 and b.dados["VALE3.SA"].erro


def test_ranking_segue_o_valor_de_mercado(tmp_path):
    b = dados.Base(tmp_path / "u.json")
    assert len(b.empresas("eua15")) == 15 and len(b.empresas("mundo20")) == 20
    b.dados["valores"].valor = {"AAPL": 1, "KO": 9, "TSM": 5, "PBR": 99}
    assert b.empresas("eua15") == ["KO", "AAPL"]
    assert b.empresas("mundo20") == ["KO", "TSM", "AAPL"]  # recibo repetido (PBR) não entra


def test_libra_vem_em_centavos():
    r = {"meta": {"currency": "GBp", "gmtoffset": 0, "regularMarketPrice": 3887.5, "regularMarketTime": 1798562115,
                  "regularMarketChangePercent": 1.0}, "timestamp": [1798475715, 1798562115],
         "indicators": {"quote": [{"close": [3800.0, 3887.5]}]}}
    v, _ = dados._ler_empresa(r)
    assert (v["moeda"], v["preco"], v["precos"]) == ("£", 38.875, [38.0, 38.875])


def test_eua_so_compara_com_o_mes_certo():
    pct = lambda a, b: (a / b - 1) * 100  # noqa: E731
    serie = [("2025-11-01", 100.0), ("2026-09-01", 104.0), ("2026-11-01", 105.0)]
    assert dados._compara(serie, 12, pct) == {"data": "2026-11-01", "v": pytest.approx(5.0)}
    assert dados._compara(serie, 1, pct) is None  # outubro não existe: não inventa


def test_lista_sem_codigo_repetido():
    codigos = [t for g in dados.GRUPOS for t, _ in g["empresas"]]
    assert len(codigos) == len(set(codigos))


@pytest.mark.asyncio
@pytest.mark.parametrize("tamanho", [(80, 24), (140, 44)])
async def test_setas_trocam_de_acao_e_falha_aparece(tmp_path, monkeypatch, tamanho):
    for k in dados.FONTES:
        monkeypatch.setitem(dados.FONTES, k, (*dados.FONTES[k][:2], cotacao if k in dados.COTACOES else falha))
    monkeypatch.setattr(dados, "buscar_lote", lote_sem_vale)
    monkeypatch.setattr(dados.time, "sleep", lambda s: None)
    app = tela.Terminal(dados.Base(tmp_path / "u.json"))
    async with app.run_test(size=tamanho) as p:
        for _ in range(100):
            if not app.em_curso:
                break
            await p.pause(0.05)
        assert "VALE3, sem dado guardado" in str(app.aviso())
        await p.press("down")
        assert app.escolhida == "VALE3.SA"
        await p.press("up", "up")
        assert app.escolhida == app.lista()[-1]
        await p.press("2", "down", "down")
        assert app.escolhida == "PICS"
        visiveis = lambda: [w.nome for w in app.query(tela.Pais) if w.display]  # noqa: E731
        assert visiveis() == (["BRASIL"] if tamanho[1] == 24 else ["BRASIL", "ESTADOS UNIDOS"])
        await p.press("p")
        assert "ESTADOS UNIDOS" in visiveis() and (len(visiveis()) == 1) == (tamanho[1] == 24)
        await p.press("tab")
        assert (app.aba, app.escolhida) == ("eua15", "AAPL")
