@echo off
echo.
echo ==========================================
echo    🚀 OPS360 DASHBOARD LAUNCHER
echo ==========================================
echo.
echo Choose your preferred option:
echo.
echo [1] Full Interactive Dashboard (6-page web report)
echo [2] PowerPoint Generator (Complete Dashboard)
echo [3] Both Applications Together
echo.
set /p choice="Enter your choice (1, 2, or 3): "

if "%choice%"=="1" (
    echo.
    echo 📊 Launching Interactive Dashboard...
    start index.html
    echo ✅ Dashboard opened in your browser
) else if "%choice%"=="2" (
    echo.
    echo 📄 Launching Complete Dashboard PowerPoint Generator...
    start bulletproof-uploader.html
    echo ✅ PowerPoint generator opened - drag your CSV/Excel file to upload
) else if "%choice%"=="3" (
    echo.
    echo 🎯 Launching Both Applications...
    echo   - Opening Interactive Dashboard...
    start index.html
    timeout /t 1 /nobreak >nul
    echo   - Opening PowerPoint Generator...
    start bulletproof-uploader.html
    echo ✅ Both applications launched successfully
) else (
    echo.
    echo ❌ Invalid choice. Please run again and select 1, 2, or 3.
    pause
    exit /b
)

echo.
echo 🎉 Launch complete! Check your browser windows.
echo.
echo TIP: For PowerPoint generation, drag your CSV/Excel file onto the upload area
echo      or click the browse button to select your data file.
echo.
pause
echo ✅ Application(s) launched successfully!
echo.
echo 📋 What's Available:
echo.
if "%choice%"=="1" or "%choice%"=="3" (
    echo   📊 Full Dashboard: http://localhost:8080
    echo      ├─ CSV Upload
    echo      ├─ Operations Summary  
    echo      ├─ Resource Availability HeatMap
    echo      ├─ Roster Analysis
    echo      ├─ Tower Wise Analysis
    echo      └─ SLA Summary
    echo.
)
if "%choice%"=="2" or "%choice%"=="3" (
    echo   🎯 PowerPoint Generator: powerpoint-generator.html
    echo      ├─ One-click processing
    echo      ├─ Professional PowerPoint output
    echo      ├─ Email integration ready
    echo      └─ Executive summary format
    echo.
)

echo 💡 Tip: Keep this window open to maintain the dashboard server
echo.
pause
