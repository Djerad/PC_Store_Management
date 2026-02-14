#!/bin/bash
# Script to build Windows backend .exe using Docker

# Ensure we are in the backend directory
cd "$(dirname "$0")"

# Build the Windows executable using Docker
# Using cdrx/pyinstaller-windows image which has Wine and PyInstaller pre-installed
echo "Building Windows backend .exe using Docker..."
docker run --rm -v "$(pwd):/src" cdrx/pyinstaller-windows "pip install -r requirements.txt && pyinstaller --clean --noconfirm manage.spec"

# Move and rename the output to a standard location
mkdir -p dist/windows
mv dist/manage.exe dist/windows/manage.exe 2>/dev/null || mv dist/manage/manage.exe dist/windows/manage.exe

echo "Build complete: backend/dist/windows/manage.exe"
