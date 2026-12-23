#!/bin/bash
# Pune numărul versiunii în aplicația construită, apoi Apple o semnează și o primește în TestFlight.
set -euo pipefail
A="$PWD/arhiva/ProjectX.xcarchive"
APP=$(ls -d "$A"/Products/Applications/*.app | head -1)
PB=/usr/libexec/PlistBuddy
$PB -c "Set :CFBundleVersion $BUILD_NUMBER" "$APP/Info.plist"
$PB -c "Set :ApplicationProperties:CFBundleVersion $BUILD_NUMBER" "$A/Info.plist"
# semnătură provizorie, doar ca exportul să știe ce drepturi cere aplicația (notificări)
codesign --force --sign - --entitlements arhiva/app.entitlements "$APP"

KEY="$RUNNER_TEMP/AuthKey.p8"
trap 'rm -f "$KEY"' EXIT
(umask 077; printf '%s\n' "$ASC_KEY_P8" > "$KEY")
cat > "$RUNNER_TEMP/export.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>signingStyle</key><string>automatic</string>
  <key>teamID</key><string>$TEAM_ID</string>
  <key>uploadSymbols</key><true/>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
P
LOG="$RUNNER_TEMP/export.log"
if xcodebuild -exportArchive -archivePath "$A" -exportPath "$RUNNER_TEMP/export" -exportOptionsPlist "$RUNNER_TEMP/export.plist" \
  -allowProvisioningUpdates -authenticationKeyPath "$KEY" -authenticationKeyID "$(echo $ASC_KEY_ID)" -authenticationKeyIssuerID "$(echo $ASC_ISSUER_ID)" > "$LOG" 2>&1; then
  echo "✅ Versiunea 1.0.0 ($BUILD_NUMBER) a ajuns la Apple." | tee -a "$GITHUB_STEP_SUMMARY"
else
  # jurnalul e public: ascundem numele titularului din certificate
  grep -iE "error|warning|failed" "$LOG" | sed -E 's/(Distribution|Development|Developer): [^("]*/\1: … /g' | sort -u | head -40
  exit 1
fi
