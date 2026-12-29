#!/usr/bin/env python3
"""Terminal de mercado do Brasil. Abre com: python3 mercado.py

Na primeira vez cria um ambiente próprio (.venv) e instala as bibliotecas.
"""
import os
import subprocess
import sys
from pathlib import Path

PASTA = Path(__file__).resolve().parent
VENV = PASTA / ".venv"
PYTHON = VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
PRONTO = VENV / "instalado.txt"


def preparar() -> None:
    pedidas = (PASTA / "requirements.txt").read_text()
    if PYTHON.exists() and PRONTO.exists() and PRONTO.read_text() == pedidas:
        return
    print("Preparando o terminal (só na primeira vez, leva um ou dois minutos)...", flush=True)
    subprocess.check_call([sys.executable, "-m", "venv", str(VENV)])
    subprocess.check_call([str(PYTHON), "-m", "pip", "install", "-q",
                           "--disable-pip-version-check", "-r", str(PASTA / "requirements.txt")])
    PRONTO.write_text(pedidas)


if __name__ == "__main__":
    if sys.version_info < (3, 10):
        sys.exit("Precisa do Python 3.10 ou mais novo.")
    if Path(sys.prefix).resolve() != VENV.resolve():
        try:
            preparar()
        except (subprocess.CalledProcessError, OSError) as e:
            sys.exit(f"Não consegui instalar as bibliotecas: {e}")
        try:
            sys.exit(subprocess.call([str(PYTHON), str(Path(__file__).resolve()), *sys.argv[1:]]))
        except KeyboardInterrupt:
            sys.exit(130)
    from tela import Terminal

    Terminal().run()
