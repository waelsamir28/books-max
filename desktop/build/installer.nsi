; ============================================================
;  ALG - BOOKS Installer
;  Modern MUI2 installer with Windows 11 rounded corners
;  Build with:
;    makensis /DAPP_VERSION=1.0.0 /DSOURCE_DIR=..\publish /DOUT_FILE=..\..\dist\ALG-BOOKS-Setup.exe installer.nsi
; ============================================================

Unicode true
!include "MUI2.nsh"
!include "nsDialogs.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!include "x64.nsh"
!include "WinMessages.nsh"

; FileFunc macros
!insertmacro GetSize

; -------------------- Defines --------------------
!ifndef APP_VERSION
  !define APP_VERSION "1.0.0"
!endif

!ifndef SOURCE_DIR
  !define SOURCE_DIR "..\publish"
!endif

!ifndef OUT_FILE
  !define OUT_FILE "..\..\dist\ALG-BOOKS-Setup.exe"
!endif

!define APP_NAME       "ALG - BOOKS"
!define APP_EXE        "ALG-BOOKS.exe"
!define APP_PUBLISHER  "M. Wael Elgamal"
!define APP_URL        "https://github.com/waelsamir28/books-max"
!define APP_UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_NAME}"
!define APP_RUN_KEY    "Software\Microsoft\Windows\CurrentVersion\Run"
!define APP_RUN_NAME   "ALG-BOOKS"

; Windows 11 DWM attributes
!define DWMWA_USE_IMMERSIVE_DARK_MODE     20
!define DWMWA_WINDOW_CORNER_PREFERENCE    33
!define DWMWCP_ROUND                      2
!define DWMWA_BORDER_COLOR                34

Name "${APP_NAME}"
OutFile "${OUT_FILE}"

SetCompressor /SOLID lzma
SetCompressorDictSize 32
InstallDir "$PROGRAMFILES64\${APP_NAME}"
InstallDirRegKey HKLM "${APP_UNINST_KEY}" "InstallLocation"
RequestExecutionLevel admin
ManifestDPIAware true
BrandingText "${APP_NAME} v${APP_VERSION}  •  ${APP_PUBLISHER}"

; Version info embedded in the installer exe
VIProductVersion "${APP_VERSION}.0"
VIAddVersionKey "ProductName"     "${APP_NAME}"
VIAddVersionKey "CompanyName"     "${APP_PUBLISHER}"
VIAddVersionKey "LegalCopyright"  "© ${APP_PUBLISHER}"
VIAddVersionKey "FileDescription" "ALG - BOOKS Setup"
VIAddVersionKey "FileVersion"     "${APP_VERSION}"
VIAddVersionKey "ProductVersion"  "${APP_VERSION}"

; -------------------- MUI Settings --------------------
!define MUI_ABORTWARNING
!define MUI_ICON   "app.ico"
!define MUI_UNICON "app.ico"

; Font (falls back to system default if Cairo is not installed)
!define MUI_FONT "Cairo"

; Dark-ish instfiles page colors (foreground / background)
!define MUI_INSTFILESPAGE_COLORS "E5EAF3 111827"

; Header / welcome bitmaps
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "header.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "welcome.bmp"

; Finish page
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP_EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "تشغيل ALG - BOOKS الآن"
!define MUI_FINISHPAGE_LINK "زيارة صفحة المشروع على GitHub"
!define MUI_FINISHPAGE_LINK_LOCATION "${APP_URL}"

; -------------------- Variables --------------------
Var CreateDesktopShortcut
Var RunAtStartup

; -------------------- Pages --------------------
!define MUI_CUSTOMFUNCTION_GUIINIT myGUIInit
!define MUI_CUSTOMFUNCTION_UNGUIINIT un.myGUIInit

!insertmacro MUI_PAGE_WELCOME

; Custom options page (desktop shortcut + run at startup)
Page custom OptionsPageCreate OptionsPageLeave

!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

; -------------------- Languages --------------------
!insertmacro MUI_LANGUAGE "Arabic"
!insertmacro MUI_LANGUAGE "English"

; Arabic strings override
LangString DESC_INSTALL ${LANG_ARABIC} "سيتم تثبيت ${APP_NAME} على جهازك."
LangString DESC_INSTALL ${LANG_ENGLISH} "This will install ${APP_NAME} on your computer."

; -------------------- Functions --------------------

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "يتطلب ${APP_NAME} نظام Windows 64-bit.$\r$\nThis application requires 64-bit Windows."
    Abort
  ${EndIf}
  StrCpy $CreateDesktopShortcut "1"
  StrCpy $RunAtStartup "0"
FunctionEnd

; Apply Windows 11 rounded corners (DWM) + fallback (SetWindowRgn)
Function ApplyRoundedCorners
  ; Dark title bar (Win10 20H1+ / Win11)
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i ${DWMWA_USE_IMMERSIVE_DARK_MODE}, *i 1, i 4) i.r0'

  ; Windows 11 native rounded corners
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i ${DWMWA_WINDOW_CORNER_PREFERENCE}, *i ${DWMWCP_ROUND}, i 4) i.r1'

  ; Subtle border color (0x00BBGGRR -> #334155 => 55 41 33)
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i ${DWMWA_BORDER_COLOR}, *i 0x00554133, i 4)'

  ; Fallback for Windows 10: apply a rounded region
  System::Call '*(i, i, i, i) p.r2'
  System::Call 'user32::GetWindowRect(p $HWNDPARENT, p r2)'
  System::Call '*$2(i.r3, i.r4, i.r5, i.r6)'
  System::Free $2
  IntOp $5 $5 - $3  ; width
  IntOp $6 $6 - $4  ; height
  ${If} $5 > 0
  ${AndIf} $6 > 0
    System::Call 'gdi32::CreateRoundRectRgn(i 0, i 0, i $5, i $6, i 16, i 16) p.r7'
    ${If} $7 <> 0
      System::Call 'user32::SetWindowRgn(p $HWNDPARENT, p r7, i 1)'
      ; Note: SetWindowRgn takes ownership of the region handle on success.
    ${EndIf}
  ${EndIf}
FunctionEnd

Function myGUIInit
  Call ApplyRoundedCorners
FunctionEnd

Function un.myGUIInit
  ; Apply the same rounded corners to uninstaller
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i ${DWMWA_USE_IMMERSIVE_DARK_MODE}, *i 1, i 4)'
  System::Call 'dwmapi::DwmSetWindowAttribute(p $HWNDPARENT, i ${DWMWA_WINDOW_CORNER_PREFERENCE}, *i ${DWMWCP_ROUND}, i 4)'
  System::Call '*(i, i, i, i) p.r2'
  System::Call 'user32::GetWindowRect(p $HWNDPARENT, p r2)'
  System::Call '*$2(i.r3, i.r4, i.r5, i.r6)'
  System::Free $2
  IntOp $5 $5 - $3
  IntOp $6 $6 - $4
  ${If} $5 > 0
  ${AndIf} $6 > 0
    System::Call 'gdi32::CreateRoundRectRgn(i 0, i 0, i $5, i $6, i 16, i 16) p.r7'
    ${If} $7 <> 0
      System::Call 'user32::SetWindowRgn(p $HWNDPARENT, p r7, i 1)'
    ${EndIf}
  ${EndIf}
FunctionEnd

; -------------------- Custom Options Page --------------------
Var Dialog
Var DesktopCheck
Var StartupCheck
Var LabelInfo

Function OptionsPageCreate
  nsDialogs::Create 1018
  Pop $Dialog
  ${If} $Dialog == error
    Abort
  ${EndIf}

  !insertmacro MUI_HEADER_TEXT "خيارات التثبيت" "اختر خيارات الاختصارات والتشغيل التلقائي لـ ${APP_NAME}."

  ${NSD_CreateLabel} 0u 0u 100% 24u "اختر الخيارات التي تريد تفعيلها بعد تثبيت ${APP_NAME}:"
  Pop $LabelInfo

  ${NSD_CreateCheckbox} 10u 28u 100% 12u "إنشاء اختصار على سطح المكتب"
  Pop $DesktopCheck
  ${If} $CreateDesktopShortcut == "1"
    ${NSD_Check} $DesktopCheck
  ${EndIf}

  ${NSD_CreateCheckbox} 10u 48u 100% 12u "تشغيل ALG - BOOKS تلقائياً مع بدء تشغيل Windows"
  Pop $StartupCheck
  ${If} $RunAtStartup == "1"
    ${NSD_Check} $StartupCheck
  ${EndIf}

  ${NSD_CreateLabel} 10u 78u 100% 40u "ملاحظة: يمكنك تغيير خيار التشغيل مع Windows لاحقاً من قائمة البرنامج أو من الإعدادات."
  Pop $0

  nsDialogs::Show
FunctionEnd

Function OptionsPageLeave
  ${NSD_GetState} $DesktopCheck $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $CreateDesktopShortcut "1"
  ${Else}
    StrCpy $CreateDesktopShortcut "0"
  ${EndIf}

  ${NSD_GetState} $StartupCheck $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $RunAtStartup "1"
  ${Else}
    StrCpy $RunAtStartup "0"
  ${EndIf}
FunctionEnd

; -------------------- Install Section --------------------
Section "Install" SecInstall
  SectionIn RO

  SetOutPath "$INSTDIR"

  ; Stop running instance if any (best effort)
  nsExec::ExecToLog 'taskkill /F /IM "${APP_EXE}"'
  Sleep 800

  ; Preserve existing config.env on upgrade
  ${If} ${FileExists} "$INSTDIR\config.env"
    CopyFiles /SILENT "$INSTDIR\config.env" "$TEMP\algbooks-config.env.bak"
  ${EndIf}

  ; Copy application files
  File /r "${SOURCE_DIR}\*.*"

  ; Restore preserved config.env (never overwrite user config)
  ${If} ${FileExists} "$TEMP\algbooks-config.env.bak"
    CopyFiles /SILENT "$TEMP\algbooks-config.env.bak" "$INSTDIR\config.env"
    Delete "$TEMP\algbooks-config.env.bak"
  ${EndIf}

  ; Ensure config.env exists (fresh install)
  ${IfNot} ${FileExists} "$INSTDIR\config.env"
    FileOpen $0 "$INSTDIR\config.env" w
    FileWrite $0 "# ALG - BOOKS configuration$\r$\n"
    FileWrite $0 "# قم بتعيين رابط قاعدة البيانات PostgreSQL قبل التشغيل:$\r$\n"
    FileWrite $0 "# DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/algbooks$\r$\n"
    FileWrite $0 "$\r$\n"
    FileWrite $0 "# مثال محلي:$\r$\n"
    FileWrite $0 "# DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/algbooks$\r$\n"
    FileClose $0
  ${EndIf}

  ; Desktop shortcut
  ${If} $CreateDesktopShortcut == "1"
    CreateShortCut "$DESKTOP\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0 SW_SHOWNORMAL "" "${APP_NAME}"
  ${EndIf}

  ; Start menu shortcuts
  CreateDirectory "$SMPROGRAMS\${APP_NAME}"
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0 SW_SHOWNORMAL "" "${APP_NAME}"
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\إلغاء تثبيت ${APP_NAME}.lnk" "$INSTDIR\Uninstall.exe"
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\فتح مجلد البيانات.lnk" "$LOCALAPPDATA\${APP_NAME}\data"

  ; Run at startup (HKCU)
  ${If} $RunAtStartup == "1"
    WriteRegStr HKCU "${APP_RUN_KEY}" "${APP_RUN_NAME}" '"$INSTDIR\${APP_EXE}" --minimized'
  ${Else}
    DeleteRegValue HKCU "${APP_RUN_KEY}" "${APP_RUN_NAME}"
  ${EndIf}

  ; Uninstaller
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  ; Add/Remove Programs registration
  WriteRegStr HKLM "${APP_UNINST_KEY}" "DisplayName"     "${APP_NAME}"
  WriteRegStr HKLM "${APP_UNINST_KEY}" "DisplayVersion"  "${APP_VERSION}"
  WriteRegStr HKLM "${APP_UNINST_KEY}" "Publisher"       "${APP_PUBLISHER}"
  WriteRegStr HKLM "${APP_UNINST_KEY}" "DisplayIcon"     "$INSTDIR\${APP_EXE}"
  WriteRegStr HKLM "${APP_UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${APP_UNINST_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKLM "${APP_UNINST_KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegStr HKLM "${APP_UNINST_KEY}" "URLInfoAbout"    "${APP_URL}"
  WriteRegStr HKLM "${APP_UNINST_KEY}" "HelpLink"        "${APP_URL}/issues"
  WriteRegDWORD HKLM "${APP_UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKLM "${APP_UNINST_KEY}" "NoRepair" 1

  ; Estimated size
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKLM "${APP_UNINST_KEY}" "EstimatedSize" "$0"
SectionEnd

; -------------------- Uninstall Section --------------------
Section "Uninstall"
  ; Stop running instance
  nsExec::ExecToLog 'taskkill /F /IM "${APP_EXE}"'
  Sleep 800

  ; Remove shortcuts
  Delete "$DESKTOP\${APP_NAME}.lnk"
  RMDir /r "$SMPROGRAMS\${APP_NAME}"

  ; Remove startup entry
  DeleteRegValue HKCU "${APP_RUN_KEY}" "${APP_RUN_NAME}"

  ; Remove registry
  DeleteRegKey HKLM "${APP_UNINST_KEY}"

  ; Remove installed files (clean uninstall)
  SetOutPath "$TEMP"
  RMDir /r "$INSTDIR\app"
  RMDir /r "$INSTDIR\node"
  RMDir /r "$INSTDIR\logs"
  RMDir /r "$INSTDIR\locales"
  Delete "$INSTDIR\Uninstall.exe"
  Delete "$INSTDIR\*.*"
  RMDir /r "$INSTDIR"
SectionEnd
