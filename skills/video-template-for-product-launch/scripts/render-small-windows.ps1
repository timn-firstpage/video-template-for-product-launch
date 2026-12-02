# Restrict this launcher only. Chromium and FFmpeg inherit its mask.
$ErrorActionPreference = 'Stop'
if ($args.Count -lt 2) { throw 'Expected the Node executable and its HyperFrames command arguments.' }
$renderer = $args[0]
$renderArguments = @($args | Select-Object -Skip 1)
$launcher = [System.Diagnostics.Process]::GetCurrentProcess()
$allowed = $launcher.ProcessorAffinity.ToInt64()
$selected = [int64]0
$count = 0
for ($bit = 0; $bit -lt [IntPtr]::Size * 8 -and $count -lt 2; $bit++) {
    $flag = [int64]1 -shl $bit
    if (($allowed -band $flag) -ne 0) {
        $selected = $selected -bor $flag
        $count++
    }
}
if ($count -eq 0) { throw 'Unable to determine the available processor affinity mask.' }
$launcher.ProcessorAffinity = [IntPtr]$selected
& $renderer @renderArguments
exit $LASTEXITCODE
