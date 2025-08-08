@echo off
title Ops360 Dashboard Launcher
echo.
echo ===================================
echo    Ops360 Dashboard Launcher
echo ===================================
echo.
echo Starting local server...

:: Change to the script directory
cd /d "%~dp0"

:: Check if Python is available
python --version >nul 2>&1
if %errorlevel% == 0 (
    echo Using Python HTTP Server...
    echo Opening Ops360 Dashboard in your default browser...
    start http://localhost:8080/bulletproof-uploader.html
    python -m http.server 8080
) else (
    :: Fallback: Try using PowerShell if Python is not available
    echo Python not found. Using PowerShell fallback...
    echo Opening Ops360 Dashboard in your default browser...
    start http://localhost:8080/bulletproof-uploader.html
    powershell -Command "& {Add-Type -AssemblyName System.Web; $listener = New-Object System.Net.HttpListener; $listener.Prefixes.Add('http://localhost:8080/'); $listener.Start(); Write-Host 'Server running on http://localhost:8080/'; Write-Host 'Press Ctrl+C to stop...'; while ($listener.IsListening) { $context = $listener.GetContext(); $request = $context.Request; $response = $context.Response; $localPath = $request.Url.LocalPath; if ($localPath -eq '/') { $localPath = '/bulletproof-uploader.html' }; $filePath = Join-Path (Get-Location) $localPath.TrimStart('/'); if (Test-Path $filePath) { $content = [System.IO.File]::ReadAllBytes($filePath); $response.ContentLength64 = $content.Length; $response.OutputStream.Write($content, 0, $content.Length); } else { $response.StatusCode = 404; }; $response.OutputStream.Close(); } }"
)

pause
