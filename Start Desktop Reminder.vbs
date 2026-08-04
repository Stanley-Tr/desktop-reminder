Option Explicit

Dim shell
Dim fileSystem
Dim projectPath

Set shell = CreateObject("WScript.Shell")
Set fileSystem = CreateObject("Scripting.FileSystemObject")
projectPath = fileSystem.GetParentFolderName(WScript.ScriptFullName)

shell.Run "cmd.exe /c cd /d """ & projectPath & """ && npm start", 0, False
