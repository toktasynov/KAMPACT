@echo off
setlocal
cd /d "%~dp0"
set "KAMPACT_FIREBASE_CLI_LIB=%TEMP%\kampact-firebase-tools\node_modules\firebase-tools\lib"
set "KAMPACT_QA_OPERATOR=1"
node --env-file=.env.kampact-real server/test-mailboxes.mjs
if errorlevel 1 exit /b 1
