@echo off
cd /d "%~dp0"

:: Check if already running on port 5173 (React / Trading Hub)
netstat -ano | findstr ":5173" >nul 2>&1
if %errorlevel% == 0 (
    start firefox http://localhost:5173
    exit /b
)

:: Start Vite dev server in background
start "" /min cmd /c "npm run dev"

:: Wait for it to come up, then open browser
timeout /t 4 /nobreak >nul
start firefox http://localhost:5173
