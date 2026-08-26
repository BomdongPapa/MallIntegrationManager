Set WshShell = CreateObject("WScript.Shell")

WshShell.CurrentDirectory = "C:\Users\jin\Desktop\Project"

WshShell.Run """C:\nvm4w\nodejs\npm.cmd"" start", 0, False

Set WshShell = Nothing