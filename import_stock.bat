@echo off
cd /d "%~dp0"
echo.
echo  Trading Hub — Stock Importer
echo  ─────────────────────────────────────────────────
echo  Drop your SEAM .docx files into the inbox\ folder,
echo  then press any key (or just run this again).
echo.
echo  Processing inbox\...
echo.
python import_stock.py
echo.
pause
