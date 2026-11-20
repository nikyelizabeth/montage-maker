; Montage Maker NSIS include (picked up automatically by electron-builder from build/installer.nsh).
;
; Why: electron-builder derives the registry keys (HKCU\Software\${APP_GUID} InstallLocation and
; ...\Uninstall\${UNINSTALL_APP_KEY}) from appId, so every build shares ONE identity. A silent install
; with /D=<other folder> therefore ran uninstallOldVersion (installUtil.nsh) against the REGISTERED install,
; i.e. `old-uninstaller.exe /S _?=<registered InstallLocation>`, which deletes the owner's real install.
; (VERIFY-installer-1.6.17, HIGH.)
;
; Fix: a silent install whose target differs from the registered InstallLocation is refused before any
; uninstall/registry work. Interactive installs (user picks a folder in the wizard) are unchanged.
; Side-by-side verification must use a separate identity (scripts/dist.mjs private-dev: appId
; com.montagemaker.app.dev) or live in a throw-away profile, never the owner's registered key.
!macro customInit
  ${If} ${Silent}
    ReadRegStr $R8 SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${If} $R8 != ""
    ${AndIf} $R8 != "$INSTDIR"
      ; Exit code 3: refused, nothing was touched.
      SetErrorLevel 3
      Quit
    ${EndIf}
  ${EndIf}
!macroend
