Option Explicit
Dim fso, shell, scriptDir, projectDir, nodeExe, cmd
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
projectDir = fso.GetParentFolderName(scriptDir)
nodeExe = "C:\Program Files\nodejs\node.exe"
If Not fso.FileExists(nodeExe) Then
  nodeExe = "node"
End If

shell.CurrentDirectory = projectDir
cmd = """" & nodeExe & """ """ & scriptDir & "\launch.mjs"""
shell.Run cmd, 0, False
