@echo off
rem Gera o "Finax Vision.exe" na raiz do projeto com o compilador C# que vem no Windows (.NET Framework 4).
setlocal
set CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe
if not exist "%CSC%" set CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe
cd /d "%~dp0"
"%CSC%" /nologo /target:winexe /optimize+ /codepage:65001 /win32icon:icone.ico /reference:System.Windows.Forms.dll /out:"..\Finax Vision.exe" FinaxVision.cs
if errorlevel 1 (
  echo Falha ao compilar.
  exit /b 1
)
echo Gerado: "%~dp0..\Finax Vision.exe"
