# Lanzador desacoplado de la cadena completa de regeneracion de datos
# (regen_calib.cmd). Start-Process con -WorkingDirectory: el proceso queda
# independiente de la sesion (patron WMI del proyecto). El progreso se sigue
# en tools/db/regen_calib.log — ojo, python bufferea la salida redirigida y
# el log puede no crecer hasta el final de cada paso.
$p = Start-Process -FilePath "cmd.exe" -ArgumentList '/c tools\db\regen_calib.cmd' -WorkingDirectory 'C:\Proyectos personales\PCF7-Reimagined' -WindowStyle Hidden -PassThru
Write-Output ("pid=" + $p.Id)
