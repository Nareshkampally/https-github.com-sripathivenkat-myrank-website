$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.InMemoryRandomAccessStream,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null
$bridge = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetGenericArguments().Count -eq 1 } | Select-Object -First 1
function Wait-Recognition($operation, $type) {
  $task = $bridge.MakeGenericMethod($type).Invoke($null,@($operation))
  $task.GetAwaiter().GetResult()
}
$stream = [Windows.Storage.Streams.InMemoryRandomAccessStream]::new()
$writer = [Windows.Storage.Streams.DataWriter]::new($stream)
$writer.WriteBytes([Convert]::FromBase64String([Console]::In.ReadToEnd()))
Wait-Recognition $writer.StoreAsync() ([uint32]) | Out-Null
$stream.Seek(0)
$decoder = Wait-Recognition ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
if ($decoder.PixelWidth -gt 1800 -or $decoder.PixelHeight -gt 1800) { throw 'Image too large' }
$bitmap = Wait-Recognition $decoder.GetSoftwareBitmapAsync() ([Windows.Graphics.Imaging.SoftwareBitmap])
$reader = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
$result = Wait-Recognition $reader.RecognizeAsync($bitmap) ([Windows.Media.Ocr.OcrResult])
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Console]::WriteLine(($result.Lines.Text -join [Environment]::NewLine))
