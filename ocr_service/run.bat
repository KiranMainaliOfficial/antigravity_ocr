@echo off
echo Starting Bilingual NID OCR FastAPI Service...
cd /d "%~dp0"
call env\Scripts\activate.bat
python main.py
pause
