@echo off
title Install IELTS Reading AI-Based Exam Portal
set "SRC_DIR=%~dp0"
set "DEST_DIR=%USERPROFILE%\IELTS_Exam_Portal"

echo ============================================================
echo   IELTS Reading AI-Based Exam Portal — PC/Laptop Installer
echo ============================================================
echo.
echo Installing to: %DEST_DIR%
echo.

if not exist "%DEST_DIR%" mkdir "%DEST_DIR%"

xcopy "%SRC_DIR%*" "%DEST_DIR%\" /E /I /Y /Q >nul

echo Creating Desktop shortcut...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $sc = $ws.CreateShortcut([Environment]::GetFolderPath('Desktop') + '\IELTS Reading Exam Portal.lnk'); $sc.TargetPath = '%DEST_DIR%\Start_IELTS_Exam_Portal.bat'; $sc.WorkingDirectory = '%DEST_DIR%'; $sc.Description = 'Launch IELTS Reading AI-Based Exam Portal'; $sc.Save()"

echo.
echo [SUCCESS] Installed successfully!
echo A shortcut named "IELTS Reading Exam Portal" has been placed on your Desktop.
echo.
set /p LAUNCH="Launch the portal now? (Y/N): "
if /I "%LAUNCH%"=="Y" (
  call "%DEST_DIR%\Start_IELTS_Exam_Portal.bat"
)
exit /b 0
