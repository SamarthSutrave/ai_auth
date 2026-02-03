@echo off
title AI Auth System Launcher

echo ===================================================
echo   Starting AI-Enhanced Secure Authentication System
echo ===================================================

echo [1/3] Starting Backend Server (Port 5000)...
start "Backend Server" cmd /k "cd backend && npm run server"

echo [2/3] Starting AI Risk Engine (Port 8000)...
start "AI Engine" cmd /k "cd ai-engine && call start_ai.bat"

echo [3/3] Starting Frontend Client (Port 5173)...
start "Frontend Client" cmd /k "cd frontend && npm run dev"

echo.
echo All services launched in separate windows.
echo Access the App at: http://localhost:5173
echo.
pause
