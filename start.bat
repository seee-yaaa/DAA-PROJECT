@echo off
title Clockwork Courier — Smart City EV Dispatch System
echo ====================================================
echo   Clockwork Courier: EV Dispatch Optimization System
echo ====================================================
echo.

where g++ >nul 2>nul
if %errorlevel%==0 (
    echo [1/3] Compiling & testing C++ DAA engine...
    g++ -O2 -std=c++17 "backend\daa_engine.cpp" -o "backend\daa_engine.exe"
    if %errorlevel%==0 (
        "backend\daa_engine.exe"
        echo.
    )
) else (
    echo [1/3] Skipping C++ compile (g++ not in PATH).
)

cd /d "%~dp0frontend"
if not exist "node_modules" (
    echo [2/3] Installing frontend dependencies...
    call npm install
) else (
    echo [2/3] Dependencies ready.
)

echo [3/3] Starting Web UI at http://localhost:5173 ...
start "" "http://localhost:5173"
call npm run dev
pause
