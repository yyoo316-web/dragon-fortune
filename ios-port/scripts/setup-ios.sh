#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "$(uname -s)" == Darwin ]] || { echo 'A Mac with Xcode 26+ is required for native iOS builds.'; exit 1; }
command -v node >/dev/null || { echo 'Install Node.js 22+ first.'; exit 1; }
node -e "if (+process.versions.node.split('.')[0]<22) process.exit(1)" || { echo 'Node.js 22+ is required.'; exit 1; }
xcodebuild -version
npm install
npm test
npm run build:web
if [[ ! -d ios ]]; then npx cap add ios; fi
npx cap sync ios
# Generated Xcode project only. Do not change any Android file or remote settings.
PBX=ios/App/App.xcodeproj/project.pbxproj
if [[ -f "$PBX" ]]; then
  perl -pi -e 's/MARKETING_VERSION = [^;]+;/MARKETING_VERSION = 2.0.0;/g; s/CURRENT_PROJECT_VERSION = [^;]+;/CURRENT_PROJECT_VERSION = 1;/g' "$PBX"
fi
npx cap open ios
