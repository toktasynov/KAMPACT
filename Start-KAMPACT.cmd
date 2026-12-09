@echo off
setlocal
cd /d "%~dp0"
if not exist ".env.kampact-real" (echo Missing .env.kampact-real & exit /b 1)
set "KAMPACT_QA_OPERATOR="
set "KAMPACT_EMULATOR=0"
if exist "%TEMP%\kampact-firebase-tools\node_modules\firebase-tools\lib\auth.js" set "KAMPACT_FIREBASE_CLI_LIB=%TEMP%\kampact-firebase-tools\node_modules\firebase-tools\lib"
:run
node --env-file=.env.kampact-real server/spark-worker.mjs
if "%errorlevel%"=="0" exit /b 0
echo Connection or credentials unavailable. Restarting in 15 seconds. Ctrl+C to stop.
powershell -NoProfile -Command "Start-Sleep -Seconds 15"
goto run
