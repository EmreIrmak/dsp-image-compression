@echo off
title DSP Image Compression Tool
color 0B

echo ==============================================================
echo       DSP Image Compression Tool - Baslatiliyor...
echo ==============================================================
echo.

echo [1/3] Backend klasorune geciliyor...
cd backend

echo.
echo [2/3] Gerekli Python kutuphaneleri kontrol ediliyor/kuruluyor...
echo (Bu islem ilk calistirmada biraz surebilir)
pip install -r requirements.txt

echo.
echo [3/3] Arayuz (index.html) tarayicida aciliyor...
start "" "..\index.html"

echo.
echo ==============================================================
echo   Sunucu Calisiyor! (Sistemi durdurmak icin pencereyi kapatin)
echo ==============================================================
echo.
python -m uvicorn main:app --reload
