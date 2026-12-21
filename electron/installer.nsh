!macro customInstall
  ; Register Peak Browser so Windows 10/11 Settings -> Default Apps lists it alongside Chrome, Edge, and Brave
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\PeakBrowser" "" "Peak Browser"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\PeakBrowser\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\PeakBrowser\shell\open\command" "" "$\"$INSTDIR\${APP_EXECUTABLE_FILENAME}$\""

  WriteRegStr HKCU "Software\Clients\StartMenuInternet\PeakBrowser\Capabilities" "ApplicationName" "Peak Browser"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\PeakBrowser\Capabilities" "ApplicationDescription" "Fast, privacy-first desktop browser by FloresOps with built-in ad blocking and tab sleep."
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\PeakBrowser\Capabilities" "ApplicationIcon" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"

  WriteRegStr HKCU "Software\Clients\StartMenuInternet\PeakBrowser\Capabilities\Startmenu" "StartMenuInternet" "PeakBrowser"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\PeakBrowser\Capabilities\URLAssociations" "http" "PeakHTML"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\PeakBrowser\Capabilities\URLAssociations" "https" "PeakHTML"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\PeakBrowser\Capabilities\FileAssociations" ".htm" "PeakHTML"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\PeakBrowser\Capabilities\FileAssociations" ".html" "PeakHTML"

  WriteRegStr HKCU "Software\RegisteredApplications" "PeakBrowser" "Software\Clients\StartMenuInternet\PeakBrowser\Capabilities"

  WriteRegStr HKCU "Software\Classes\PeakHTML" "" "Peak HTML Document"
  WriteRegStr HKCU "Software\Classes\PeakHTML" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\PeakHTML\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr HKCU "Software\Classes\PeakHTML\shell\open\command" "" "$\"$INSTDIR\${APP_EXECUTABLE_FILENAME}$\" -- $\"%1$\""

  WriteRegStr HKCU "Software\Classes\.htm\OpenWithProgids" "PeakHTML" ""
  WriteRegStr HKCU "Software\Classes\.html\OpenWithProgids" "PeakHTML" ""

  ; Notify Windows Shell to refresh Default Apps cache immediately
  System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, p 0, p 0)'
!macroend

!macro customUnInstall
  DeleteRegValue HKCU "Software\RegisteredApplications" "PeakBrowser"
  DeleteRegKey HKCU "Software\Clients\StartMenuInternet\PeakBrowser"
  DeleteRegKey HKCU "Software\Classes\PeakHTML"
  DeleteRegValue HKCU "Software\Classes\.htm\OpenWithProgids" "PeakHTML"
  DeleteRegValue HKCU "Software\Classes\.html\OpenWithProgids" "PeakHTML"
  System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, p 0, p 0)'
!macroend
