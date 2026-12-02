$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$request = Get-Content -LiteralPath $env:PRODUCT_FILM_SPEECH_JOB -Raw -Encoding UTF8 | ConvertFrom-Json
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $voices = @($speaker.GetInstalledVoices() | Where-Object Enabled | ForEach-Object { $_.VoiceInfo })
    if ($request.name) {
        $selected = $voices | Where-Object Name -eq $request.name | Select-Object -First 1
    } else {
        $language = ($request.language -split '-')[0]
        $selected = $voices | Where-Object { $_.Culture.Name -eq $request.language } | Select-Object -First 1
        if (-not $selected) {
            $selected = $voices | Where-Object { $_.Culture.TwoLetterISOLanguageName -eq $language } | Select-Object -First 1
        }
    }
    if (-not $selected) {
        throw "No installed desktop voice matched '$($request.name)' / '$($request.language)'. Supply a recorded file for each narration cue. Available voices: $($voices.Name -join ', ')."
    }
    $speaker.SelectVoice($selected.Name)
    foreach ($take in $request.takes) {
        $speaker.SetOutputToWaveFile($take.output)
        $speaker.Speak([string]$take.text)
        $speaker.SetOutputToNull()
    }
} finally {
    $speaker.Dispose()
}
