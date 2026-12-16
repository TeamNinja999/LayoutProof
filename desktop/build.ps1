param(
  [Parameter(Mandatory)][string]$Wix,
  [Parameter(Mandatory)][string]$NodeLicense
)
$ErrorActionPreference='Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$Wix = (Resolve-Path $Wix).Path
$NodeLicense = (Resolve-Path $NodeLicense).Path
$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
$node = (Get-Command node.exe).Source
if ((node -p "process.arch") -ne 'x64') {throw 'Use x64 Node.js'}
if ((Get-AuthenticodeSignature $node).Status -ne 'Valid') {throw 'Use an official signed Node executable'}
npm run build
if ($LASTEXITCODE) {throw 'TypeScript build failed'}
$root = Join-Path $PWD 'build'
$app = Join-Path $root 'app'
if (Test-Path $app) { throw 'Start from a fresh build folder to avoid shipping stale files.' }
New-Item -ItemType Directory -Path "$app\assets","$app\examples","$app\node_modules" | Out-Null
Copy-Item -LiteralPath $node, 'LICENSE','package.json' -Destination $app
Copy-Item -LiteralPath $NodeLicense -Destination "$app\node-LICENSE.txt"
Copy-Item -LiteralPath 'assets/icon.png' -Destination "$app\assets"
Copy-Item -LiteralPath 'examples/broken.html' -Destination "$app\examples"
Copy-Item -LiteralPath 'dist' -Destination $app -Recurse
Copy-Item -LiteralPath 'node_modules/playwright','node_modules/playwright-core' -Destination "$app\node_modules" -Recurse
# Package the project icon as an ICO resource for Explorer and the Start menu.
Add-Type -AssemblyName System.Drawing
$inputImage=[Drawing.Image]::FromFile("$app\assets\icon.png")
$bitmap=[Drawing.Bitmap]::new($inputImage,256,256)
$stream=[IO.MemoryStream]::new()
$bitmap.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
$writer=[IO.BinaryWriter]::new([IO.File]::Create("$root\LayoutProof.ico"))
$writer.Write([byte[]](0,0,1,0,1,0,0,0,0,0,1,0,32,0))
$writer.Write([int]$stream.Length)
$writer.Write([int]22)
$writer.Write($stream.ToArray())
$writer.Dispose()
$stream.Dispose()
$bitmap.Dispose()
$inputImage.Dispose()
$framework = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$refs = @('WindowsBase','PresentationCore','PresentationFramework') | ForEach-Object { "/r:$framework\WPF\$_.dll" }
[IO.File]::WriteAllText("$root\Version.cs",('[assembly:System.Reflection.AssemblyVersion("'+$version+'.0")]'))
& "$framework\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /r:System.Xaml.dll @refs "/out:$app\LayoutProof.exe" "/win32icon:$root\LayoutProof.ico" "/resource:desktop\Window.xaml,Window.xaml" desktop\App.cs build\Version.cs
if ($LASTEXITCODE) {throw 'Desktop build failed'}
node desktop/files.mjs
if ($LASTEXITCODE) {throw 'Could not enumerate files'}
$license = (Get-Content LICENSE) -join '\par '
[IO.File]::WriteAllText("$root\License.rtf", ('{\rtf1\ansi\fs18 '+$license+'}'))
Push-Location $root
try {
  & "$Wix\candle.exe" -nologo -arch x64 "-dVersion=$version" ../desktop/Setup.wxs Files.wxs
  if ($LASTEXITCODE) {throw 'WiX compilation failed'}
  & "$Wix\light.exe" -nologo -ext "$Wix\WixUIExtension.dll" -sval -out LayoutProof-Windows-x64.msi Setup.wixobj Files.wixobj
  if ($LASTEXITCODE) {throw 'MSI packaging failed'}
  Compress-Archive -LiteralPath $app -DestinationPath LayoutProof-Portable-x64.zip
  Get-FileHash LayoutProof-Windows-x64.msi,LayoutProof-Portable-x64.zip | ForEach-Object { $_.Hash.ToLower() + '  ' + (Split-Path $_.Path -Leaf) } | Set-Content SHA256SUMS.txt -Encoding ascii
} finally { Pop-Location }
