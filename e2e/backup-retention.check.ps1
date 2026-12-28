$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot '../backup-retention.ps1')
$root=Join-Path ([IO.Path]::GetTempPath()) ('source-retention-check-'+[guid]::NewGuid().ToString('N'))
New-Item $root -ItemType Directory | Out-Null
$pass=0;$total=0
function Check($name,$condition){$script:total++;if(-not $condition){throw "FAIL $name"};$script:pass++;Write-Host "PASS $name"}
function Fixture($name){$base=Join-Path $root $name;New-Item $base -ItemType Directory|Out-Null;foreach($n in 1..3){$d=Join-Path $base "ttrpg-soundboard-backup-20260101-00000$n";New-Item $d -ItemType Directory|Out-Null;Set-Content (Join-Path $d 'same.txt') 'same';Set-Content (Join-Path $d 'version.txt') "version$n"};return $base}
try {
 $base=Fixture 'normal';$new=Join-Path $base 'ttrpg-soundboard-backup-20260101-000003';$archive=Join-Path $root 'recovery.zip'
 $failed=$false;try{Invoke-SourceBackupRetention $base $new $archive}catch{$failed=$true}
 Check 'Unverified backup refuses pruning' ($failed -and @(Get-ChildItem $base -Directory).Count -eq 3)
 Invoke-SourceBackupRetention $base $new $archive -Verified
 Check 'Keeps exactly newest two' (@(Get-ChildItem $base -Directory).Count -eq 2 -and (Test-Path $new))
 Check 'Previous version retained' (Test-Path (Join-Path $base 'ttrpg-soundboard-backup-20260101-000002/version.txt'))
 $zip=[IO.Compression.ZipFile]::OpenRead($archive);try{$audits=@($zip.Entries|Where-Object FullName -like 'audits/*');$contents=@($zip.Entries|Where-Object FullName -like 'contents/*');Check 'Unique old version archived' ($contents.Count -eq 1);Check 'Audit mapping recorded' ($audits.Count -eq 1)}finally{$zip.Dispose()}
 $before=(Get-FileHash $archive).Hash;Invoke-SourceBackupRetention $base $new $archive -Verified
 Check 'Two backups is a no-op' ((Get-FileHash $archive).Hash -eq $before)
 $next=Join-Path $base 'ttrpg-soundboard-backup-20260101-000004';New-Item $next -ItemType Directory|Out-Null;Set-Content (Join-Path $next 'same.txt') 'same';Set-Content (Join-Path $next 'version.txt') 'version4'
 New-Item (Join-Path $base 'unrelated-folder') -ItemType Directory|Out-Null
 Invoke-SourceBackupRetention $base $next $archive -Verified
 $zip=[IO.Compression.ZipFile]::OpenRead($archive);try{Check 'Recovery archive accumulates without losing old content' (@($zip.Entries|Where-Object FullName -like 'contents/*').Count -eq 2)}finally{$zip.Dispose()}
 Check 'Unrelated directory untouched' (Test-Path (Join-Path $base 'unrelated-folder'))
 $base2=Fixture 'failure';$blocked=Join-Path $root 'blocked';New-Item $blocked -ItemType Directory|Out-Null;$failed=$false;try{Invoke-SourceBackupRetention $base2 (Join-Path $base2 'ttrpg-soundboard-backup-20260101-000003') $blocked -Verified}catch{$failed=$true}
 Check 'Archive failure preserves all backups' ($failed -and @(Get-ChildItem $base2 -Directory).Count -eq 3)
 $failed=$false;try{Invoke-SourceBackupRetention $base2 $next $archive -Verified}catch{$failed=$true}
 Check 'Outside-root target refuses pruning' ($failed -and @(Get-ChildItem $base2 -Directory).Count -eq 3)
 Write-Host "$pass/$total PASS"
} finally {if((Split-Path (Resolve-Path $root).Path -Parent) -ne ([IO.Path]::GetTempPath()).TrimEnd('\')){throw 'Unsafe fixture cleanup'};Remove-Item -LiteralPath $root -Recurse -Force}
