#!/bin/sh
cd "$(dirname "$0")"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q pypdf
pgrep -x ollama >/dev/null || { ollama serve >/dev/null 2>&1 & sleep 2; }
ollama pull qwen2.5:3b
.venv/bin/python app.py
