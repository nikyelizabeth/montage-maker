# PQ-5 fallback: build the Linux AppImage + deb through WSL when GitHub Actions is unavailable.
# Run from the repo root in PowerShell:  powershell -NoProfile -ExecutionPolicy Bypass -File scripts/build-linux-wsl.ps1
# Needs a WSL distro (Ubuntu 22.04+) with: nodejs 24, cmake, build-essential, libasound2-dev, libjack-jackd2-dev,
# libfreetype-dev, libx11-dev, libxext-dev, libxrandr-dev, libxinerama-dev, libxcursor-dev, fakeroot, dpkg.
# It copies the checkout into the WSL home (never builds on /mnt/c), builds there, and copies dist/*.AppImage|deb back
# to dist-linux/. Nothing is published; use `gh release upload` by hand or let release-platforms.yml do it.
param([string]$Distro = '')

$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if (-not (Get-Command wsl.exe -ErrorAction SilentlyContinue)) { throw 'WSL is not installed.' }
$d = @(); if ($Distro) { $d = @('-d', $Distro) }

$winRoot = $root -replace '\\', '/'
$wslRoot = (& wsl.exe @d wslpath -a $winRoot).Trim()
$work = '$HOME/mm-linux-build'
$script = @"
set -euo pipefail
rm -rf $work && mkdir -p $work
tar -C '$wslRoot' --exclude=node_modules --exclude=dist --exclude=out --exclude='native/audio-service/build*' --exclude=.git --exclude=planning -cf - . | tar -C $work -xf -
cd $work
npm ci
npm run build
npm run build:native
npx electron-builder --linux AppImage deb --x64 --publish never
npm run ci:packaged-service -- linux dist/linux-unpacked/resources
mkdir -p '$wslRoot/dist-linux'
cp -f dist/*.AppImage dist/*.deb dist/latest-linux.yml '$wslRoot/dist-linux/'
"@
& wsl.exe @d bash -lc $script
if ($LASTEXITCODE -ne 0) { throw "WSL Linux build failed (exit $LASTEXITCODE)" }
Write-Host "Linux packages are in $root\dist-linux"
