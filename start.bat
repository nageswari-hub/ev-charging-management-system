@echo off
setlocal
title EV Charging Station Management System (CSMS)

set "NODE_EXE=node"
where node >nul 2>nul
if %errorlevel% neq 0 (
    if exist "D:\25-12-2026 DATA\Downloads\node.exe" (
        set "NODE_EXE=D:\25-12-2026 DATA\Downloads\node.exe"
    ) else (
        echo ERROR: Node.js not found. Please install Node.js 18+ or add it to PATH.
        pause
        exit /b 1
    )
)

echo Starting EV Charging Station Management System...
echo Using Node: %NODE_EXE%
echo Open http://localhost:3000 in your browser.
echo Press Ctrl+C to stop the server.
echo.
"%NODE_EXE%" "%~dp0server\index.js"
pause
