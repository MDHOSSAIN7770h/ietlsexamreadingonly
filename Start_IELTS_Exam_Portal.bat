@echo off
title IELTS Reading AI-Based Exam Portal — Launcher
set "PORTAL_DIR=%~dp0"
set "PORT=8080"

echo Starting IELTS Reading AI-Based Exam Portal...

where node >nul 2>nul
if %ERRORLEVEL%==0 (
  start "" /b node -e "const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[1];const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};http.createServer((req,res)=>{const clean=(req.url||'/').split('?')[0];let fp=path.join(root,clean==='/'?'index.html':clean);fs.readFile(fp,(err,data)=>{if(err){res.writeHead(404);return res.end('Not Found');}res.writeHead(200,{'Content-Type':mime[path.extname(fp)]||'application/octet-stream'});res.end(data);});}).listen(%PORT%,'127.0.0.1');" "%PORTAL_DIR%"
  timeout /t 1 /nobreak >nul
  start "" "http://localhost:%PORT%"
  exit /b 0
)

where python >nul 2>nul
if %ERRORLEVEL%==0 (
  start "" /b python -m http.server %PORT% --bind 127.0.0.1 --directory "%PORTAL_DIR%"
  timeout /t 1 /nobreak >nul
  start "" "http://localhost:%PORT%"
  exit /b 0
)

REM Fallback: open directly in default browser
start "" "%PORTAL_DIR%index.html"
exit /b 0
