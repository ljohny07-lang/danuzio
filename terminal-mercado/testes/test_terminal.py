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
    return {"preco": v, "anterior": 9.0, "variacao": 1.0, "dias": ["2026-01-02", "2026-02-03"], "precos": [9.0, v]}, "2026-02-03T18:05-03:00"


def test_falha_mantem_ultimo_dado_com_a_data_original(tmp_path, monkeypatch):
    arq = tmp_path / "x" / "u.json"
    monkeypatch.setitem(dados.FONTES, "PETR4.SA", ("Yahoo", "PETR4", cotacao))
    dados.Base(arq).atualizar("PETR4.SA")
    monkeypatch.setitem(dados.FONTES, "PETR4.SA", ("Yahoo", "PETR4", falha))
    b = dados.Base(arq)  # simula fechar e abrir
    b.atualizar("PETR4.SA")
    d = b.dados["PETR4.SA"]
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


@pytest.mark.asyncio
@pytest.mark.parametrize("tamanho", [(80, 24), (140, 44)])
async def test_setas_trocam_de_acao_e_falha_aparece(tmp_path, monkeypatch, tamanho):
    for k in dados.FONTES:
        monkeypatch.setitem(dados.FONTES, k, (*dados.FONTES[k][:2], cotacao if k in dados.COTACOES and k != "VALE3.SA" else falha))
    app = tela.Terminal(dados.Base(tmp_path / "u.json"))
    async with app.run_test(size=tamanho) as p:
        for _ in range(100):
            if not app.em_curso:
                break
            await p.pause(0.05)
        assert "VALE3" in str(app.aviso()) and "sem dado guardado" in str(app.aviso())
        await p.press("down")
        assert tela.ACOES[app.escolhida][1] == "VALE3"
        await p.press("up", "up")
        assert tela.ACOES[app.escolhida][1] == "MGLU3"
