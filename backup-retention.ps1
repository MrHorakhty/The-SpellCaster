# Source backups are capped at two after a new backup verifies. Never prune on
# a failed backup. Differing old contents go into one cumulative recovery ZIP.
function Invoke-SourceBackupRetention {
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$BackupRoot,
          [Parameter(Mandatory)][string]$NewBackup,
          [Parameter(Mandatory)][string]$RecoveryArchive,
          [switch]$Verified)
    $ErrorActionPreference = 'Stop'
    if (-not $Verified) { throw 'Retention requires a verified new backup.' }
    $base = (Resolve-Path -LiteralPath $BackupRoot).Path
    $new = (Resolve-Path -LiteralPath $NewBackup).Path
    if ((Split-Path $new -Parent) -ne $base) { throw 'New backup is outside backup root.' }
    $lock = [IO.File]::Open((Join-Path $base '.retention.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
    try {
        $folders = @(Get-ChildItem -LiteralPath $base -Directory | Where-Object Name -Match '^ttrpg-soundboard-backup-\d{8}-\d{6}$' | Sort-Object Name -Descending)
        if (-not $folders.Count -or $folders[0].FullName -ne $new) { throw 'New verified backup must be newest by name.' }
        foreach ($folder in $folders) {
            if ($folder.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Refusing linked backup directory.' }
        }
        if ($folders.Count -le 2) { Write-Host "RETENTION OK - $($folders.Count)/2 source backups; removed 0."; return }
        $keepers = @($folders | Select-Object -First 2)
        $older = @($folders | Select-Object -Skip 2)
        $hashes = @{}; $known = @{}
        foreach ($folder in $keepers) {
            foreach ($file in Get-ChildItem -LiteralPath $folder.FullName -Recurse -File -Force) {
                $digest = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
                $hashes[$file.FullName] = $digest; $known[$digest] = $true
            }
        }
        $unique = @{}; $audit = @()
        foreach ($folder in $older) {
            foreach ($item in Get-ChildItem -LiteralPath $folder.FullName -Recurse -Force) {
                if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Refusing linked backup content.' }
                if ($item.PSIsContainer) { continue }
                $digest = (Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash
                if (-not $known.ContainsKey($digest)) { $unique[$digest] = $item.FullName }
                $audit += [pscustomobject]@{ backup=$folder.Name; path=$item.FullName.Substring($folder.FullName.Length+1); sha256=$digest; inRetainedBackups=$known.ContainsKey($digest) }
            }
        }
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        [void][IO.Directory]::CreateDirectory((Split-Path $RecoveryArchive -Parent))
        $temp = $RecoveryArchive + '.' + [guid]::NewGuid().ToString('N') + '.tmp'
        try {
            if (Test-Path -LiteralPath $RecoveryArchive) { Copy-Item -LiteralPath $RecoveryArchive -Destination $temp }
            $zip = [IO.Compression.ZipFile]::Open($temp, [IO.Compression.ZipArchiveMode]::Update)
            try {
                foreach ($digest in $unique.Keys) {
                    if (-not $zip.GetEntry("contents/$digest")) { [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $unique[$digest], "contents/$digest") }
                }
                $entry = $zip.CreateEntry('audits/' + [guid]::NewGuid().ToString('N') + '.json')
                $writer = [IO.StreamWriter]::new($entry.Open())
                try { $writer.Write(($audit | ConvertTo-Json -Depth 4)) } finally { $writer.Dispose() }
            } finally { $zip.Dispose() }
            $zip = [IO.Compression.ZipFile]::OpenRead($temp)
            try {
                foreach ($entry in $zip.Entries) {
                    $stream = $entry.Open(); $sha = [Security.Cryptography.SHA256]::Create()
                    try { $digest = [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '') } finally { $stream.Dispose(); $sha.Dispose() }
                    if ($entry.FullName.StartsWith('contents/') -and $digest -ne $entry.Name) { throw 'Recovery archive verification failed.' }
                }
                foreach ($digest in $unique.Keys) { if (-not $zip.GetEntry("contents/$digest")) { throw 'Recovery archive missing content.' } }
            } finally { $zip.Dispose() }
            $archiveHash = (Get-FileHash -LiteralPath $temp -Algorithm SHA256).Hash
            Move-Item -LiteralPath $temp -Destination $RecoveryArchive -Force
            if ((Get-FileHash -LiteralPath $RecoveryArchive -Algorithm SHA256).Hash -ne $archiveHash) { throw 'Recovery destination verification failed.' }
        } finally { if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp -Force } }
        # Verify destination is readable too, before deleting any old backup.
        $zip = [IO.Compression.ZipFile]::OpenRead($RecoveryArchive); $zip.Dispose()
        foreach ($path in $hashes.Keys) { if ((Get-FileHash -LiteralPath $path).Hash -ne $hashes[$path]) { throw 'Retained backup changed; refusing prune.' } }
        foreach ($folder in $older) {
            $resolved = (Resolve-Path -LiteralPath $folder.FullName).Path
            if ((Split-Path $resolved -Parent) -ne $base -or $resolved -eq $new) { throw 'Unsafe prune target.' }
            Remove-Item -LiteralPath $resolved -Recurse -Force
        }
        foreach ($path in $hashes.Keys) { if ((Get-FileHash -LiteralPath $path).Hash -ne $hashes[$path]) { throw 'Retained backup changed.' } }
        Write-Host "RETENTION OK - 2/2 source backups; removed $($older.Count); preserved $($unique.Count) differing contents in $RecoveryArchive"
    } finally { $lock.Dispose() }
}
