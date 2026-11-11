# GS6/GS7: reserve one chord in a separate process to exercise real OS conflicts.
# No keyboard input is generated. Closing stdin/process always releases the key.
param([ValidateSet(0,117,118,119,120,121)][int]$VirtualKey = 0)
$ErrorActionPreference = 'Stop'
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class ShortcutFixture {
    [DllImport("user32.dll", SetLastError=true)]
    public static extern bool RegisterHotKey(IntPtr window, int id, uint modifiers, uint key);
    [DllImport("user32.dll", SetLastError=true)]
    public static extern bool UnregisterHotKey(IntPtr window, int id);
}
'@
$registered = $false
try {
    $candidates = if ($VirtualKey) { @($VirtualKey) } else { 117..121 }
    foreach ($key in $candidates) {
        $registered = [ShortcutFixture]::RegisterHotKey([IntPtr]::Zero, 48721, 0x4006, $key)
        if ($registered) { break }
        $code = [Runtime.InteropServices.Marshal]::GetLastWin32Error()
        if ($code -ne 1409) { throw "Fixture registration failed: $code" }
    }
    if (-not $registered) { throw 'All candidate Windows test chords are occupied (1409).' }
    [Console]::Out.WriteLine("READY $key")
    [Console]::Out.Flush()
    $null = [Console]::In.ReadLine()
} finally {
    if ($registered) { $null = [ShortcutFixture]::UnregisterHotKey([IntPtr]::Zero, 48721) }
}
