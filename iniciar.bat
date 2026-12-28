@echo off
cd /d %~dp0
py -m pip install -q pypdf
ollama pull qwen2.5:3b
py app.py
pause
