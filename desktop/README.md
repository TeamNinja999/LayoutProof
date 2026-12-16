# Windows desktop build

The launcher is a WPF app written in C#. It runs the same compiled TypeScript CLI as a child process. The URL or file path is passed after the option terminator without opening a shell. Reports go to `%LOCALAPPDATA%\LayoutProof\Reports` and open in the default browser. Closing the browser does not delete a report.

## Build

Use Windows x64, PowerShell 7, the .NET Framework 4.8 compiler, an official signed Node.js x64 binary and npm. Version 0.2.0 was packaged with Node.js 24.18.0, Playwright 1.66.0 and [WiX 3.14.1](https://github.com/wixtoolset/wix3/releases/tag/wix3141rtm). Extract the WiX binaries ZIP. Obtain the [Node.js license](https://github.com/nodejs/node/blob/v24.18.0/LICENSE) matching your runtime version, including third-party notices.

From a fresh checkout with an empty build directory, run the following with your local file paths.

```powershell
npm ci
./desktop/build.ps1 -Wix C:\tools\wix314 -NodeLicense C:\tools\node-LICENSE.txt
```

The build stages a standalone app under `build/app`. WiX packages it for the current Windows user with a Start menu shortcut. The portable archive contains the same staged files. Both bundles include the Node and Playwright license notices. The app uses installed Chrome or Edge. It does not ship a browser, install a service or require a separate Node setup.

## Verify the packages

Check the SHA-256 hashes against the published `SHA256SUMS.txt`. Each build can produce different hashes because MSI package metadata and archive timestamps vary.

```powershell
Get-FileHash build/*.msi,build/*.zip
```

Extract the portable ZIP and use Windows Installer's administrative extraction mode to inspect the MSI without registering it. Compare all files against `build/app`. To test the extracted launcher, compile the smoke test **into the extracted app folder** and give it an existing output directory.

```powershell
$folder = (Resolve-Path 'build/portable/app').Path
$framework = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$refs = @('WindowsBase','PresentationCore','PresentationFramework') | ForEach-Object { "/r:$framework\WPF\$_.dll" }
& "$framework\csc.exe" /nologo /platform:x64 /r:System.Xaml.dll @refs "/out:$folder\Smoke.exe" desktop\Smoke.cs
& "$folder\Smoke.exe" (Resolve-Path build).Path
```

The smoke test renders the app view and calls its report generator on the bundled example. It checks overflow at 480px and a clear result at 481px. To test a full installation separately, use a disposable Windows environment and verify the Start menu entry, URL and file scans, and removal through Installed apps.
