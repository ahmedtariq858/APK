; Inno Setup script for the PDF to Image Windows installer.
; Built by .github/workflows/windows-build.yml after PyInstaller has produced
; dist\PDFtoImage\. To build by hand on Windows:
;   iscc /DMyAppVersion=1.0.0 installer\PDFtoImage.iss

#ifndef MyAppVersion
  #define MyAppVersion "1.0.0"
#endif
#define MyAppName "PDF to Image"
#define MyAppExe "PDFtoImage.exe"

[Setup]
AppId={{1728169B-5170-43CC-870E-74556B78E785}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
; Installs without admin rights by default; the user can choose "all users".
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\dist
OutputBaseFilename=PDFtoImage-Setup-{#MyAppVersion}
SetupIconFile=icon.ico
UninstallDisplayIcon={app}\{#MyAppExe}
UninstallDisplayName={#MyAppName}
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked
Name: "pdfcontext"; Description: "Add ""Convert with PDF to Image"" when right-clicking a PDF file"; GroupDescription: "Explorer integration:"

[Files]
Source: "..\dist\PDFtoImage\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExe}"; Tasks: desktopicon

[Registry]
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.pdf\shell\PDFtoImage"; ValueType: string; ValueName: ""; ValueData: "Convert with PDF to Image"; Flags: uninsdeletekey; Tasks: pdfcontext
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.pdf\shell\PDFtoImage"; ValueType: string; ValueName: "Icon"; ValueData: """{app}\{#MyAppExe}"""; Tasks: pdfcontext
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.pdf\shell\PDFtoImage\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExe}"" ""%1"""; Tasks: pdfcontext

[Run]
Filename: "{app}\{#MyAppExe}"; Description: "{cm:LaunchProgram,{#MyAppName}}"; Flags: nowait postinstall skipifsilent
