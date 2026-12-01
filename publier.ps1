# Prepare le dossier "1 - A PUBLIER SUR GITHUB" : uniquement les fichiers de l'application.
# Pas de donnees personnelles (depart.js), pas d'anciennes versions.
$root = $PSScriptRoot
$out = Join-Path (Split-Path $root -Parent) '1 - A PUBLIER SUR GITHUB'
foreach ($d in '', 'js', 'css', 'icons', 'donnees') { New-Item -ItemType Directory -Force (Join-Path $out $d) | Out-Null }
# Les fichiers sont remplaces un par un (le dossier n'est jamais supprime)
Copy-Item "$root\manifest.webmanifest", "$root\sw.js" $out -Force
Copy-Item "$root\css\style.css" "$out\css\" -Force
# Icones : recopiees seulement si elles ont change (Windows verrouille parfois ces fichiers)
foreach ($i in Get-ChildItem "$root\icons" -File) {
  $dst = Join-Path "$out\icons" $i.Name
  if (-not (Test-Path $dst) -or (Get-FileHash $i.FullName).Hash -ne (Get-FileHash $dst).Hash) { Copy-Item $i.FullName $dst -Force }
}
Copy-Item "$root\js\*.js" "$out\js\" -Force
# Correctifs de donnees : publies (appliques une fois sur chaque appareil). Donnees de depart : non publiees.
Copy-Item "$root\donnees\correctifs.js" "$out\donnees\" -Force
$html = [IO.File]::ReadAllText("$root\index.html", [Text.Encoding]::UTF8)
$html = ($html -split "`n" | Where-Object { $_ -notmatch 'donnees/depart' }) -join "`n"
[IO.File]::WriteAllText("$out\index.html", $html, (New-Object Text.UTF8Encoding $false))
# Fichier vide qui dit a GitHub de servir les fichiers tels quels
if (-not (Test-Path "$out\.nojekyll")) { New-Item -ItemType File "$out\.nojekyll" | Out-Null }
Write-Host "Dossier pret : $out"
