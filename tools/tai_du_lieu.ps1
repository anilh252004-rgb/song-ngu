# Tải lại dữ liệu gốc vào tools\raw (chỉ cần khi muốn chạy lại build_data.py)
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$raw = Join-Path $PSScriptRoot "raw"
$tmp = Join-Path $env:TEMP "songngu-download"
New-Item -ItemType Directory -Force $raw, $tmp | Out-Null
$ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
$get = { param($url, $out) Invoke-WebRequest -Uri $url -OutFile $out -UserAgent $ua -UseBasicParsing }
& $get "https://www.manythings.org/anki/cmn-eng.zip" "$tmp\cmn.zip"
& $get "https://www.manythings.org/anki/vie-eng.zip" "$tmp\vie.zip"
& $get "https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.zip" "$tmp\cedict.zip"
& $get "https://raw.githubusercontent.com/open-dict-data/ipa-dict/master/data/en_US.txt" "$raw\en_US.txt"
& $get "https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/master/cefrj-vocabulary-profile-1.5.csv" "$raw\cefrj.csv"
foreach ($z in "cmn", "vie", "cedict") { Expand-Archive "$tmp\$z.zip" -DestinationPath "$tmp\$z" -Force }
Copy-Item "$tmp\cmn\cmn.txt", "$tmp\vie\vie.txt", "$tmp\cedict\cedict_ts.u8" $raw
Write-Host "Xong. Dữ liệu ở $raw"
