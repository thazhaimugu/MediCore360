@echo off
setlocal
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "UI_DIR=%ROOT%\Medi"

echo ============================================
echo   MediCore360 UI - Angular Dev Server
echo ============================================

if not exist "%UI_DIR%\package.json" (
    echo ERROR: package.json not found at "%UI_DIR%".
    pause
    exit /b 1
)

if not exist "%UI_DIR%\node_modules\@angular\cli\bin\ng.js" (
    echo node_modules incomplete. Running npm install...
    pushd "%UI_DIR%"
    call npm install
    set "INSTALL_EXIT=%ERRORLEVEL%"
    popd
    if not "%INSTALL_EXIT%"=="0" (
        echo npm install FAILED.
        pause
        exit /b 1
    )
)

echo Stopping any existing Angular dev server on port 4201...
call :killport 4201
timeout /t 2 /nobreak >nul 2>&1

call :checkport 4201
if errorlevel 1 (
    echo ERROR: Port 4201 is still in use after kill attempt.
    pause
    exit /b 1
)

echo Starting Angular on http://localhost:4201 ...
start "Angular - Medi" cmd /k "cd /d "%UI_DIR%" && npx ng serve --port 4201"

echo.
echo ============================================
echo   Angular dev server starting...
echo   URL: http://localhost:4201
echo   (Proxies /api → http://127.0.0.1:5048 Gateway)
echo ============================================
endlocal
exit /b 0

:killport
powershell -NoProfile -Command "for ($i=0; $i -lt 6; $i++) { $conns = Get-NetTCPConnection -LocalPort %~1 -State Listen -ErrorAction SilentlyContinue; if (-not $conns) { exit 0 }; $procIds = $conns | Select-Object -ExpandProperty OwningProcess -Unique; foreach ($procId in $procIds) { try { Stop-Process -Id $procId -Force -ErrorAction Stop; Write-Host ('  Killed PID ' + $procId + ' on port %~1') -ForegroundColor Green } catch { Write-Host ('  Cannot kill PID ' + $procId + ' on port %~1 (elevated?). Try: taskkill /F /PID ' + $procId) -ForegroundColor Yellow } }; Start-Sleep -Milliseconds 500 }"
exit /b 0

:checkport
powershell -NoProfile -Command "$c = Get-NetTCPConnection -LocalPort %~1 -State Listen -ErrorAction SilentlyContinue; if ($c) { $procIds = $c | Select-Object -ExpandProperty OwningProcess -Unique; Write-Host ('  Port %~1 still held by PID(s): ' + ($procIds -join ', ')) -ForegroundColor Red; exit 1 } else { exit 0 }"
exit /b %ERRORLEVEL%
