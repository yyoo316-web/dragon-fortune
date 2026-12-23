# Dragon Fortune Deluxe — iOS / iPadOS 2.0 prototype

**Isolated development branch only. Not a release or signed iOS build.**
Baseline: Android/web main commit `333a6598695ff6a64556e098e998c06ab7e9e22d` (2.0.0). All original game files are retained. `www/` is a disposable iOS-only copy; its adapter removes remote fonts and service-worker updating, adapts audio/haptics and application lifecycle, and adds iOS-only layout/privacy text. Game engine, math, original media and save/migration module are copied without modifications. No ads, purchases, network analytics, real-money wagering, or cash-out are enabled. No publishing workflows have been added.

## Mac setup (무료 실기기 테스트)
1. Mac App Store에서 Xcode 26 이상을 설치하고 한 번 실행하여 추가 구성요소와 이용 약관을 완료합니다. Node.js 22 이상도 설치합니다 (https://nodejs.org/).
2. Mac 터미널에서 다음 명령을 실행합니다. 별도 브랜치의 복사본만 사용합니다.

```sh
git clone -b ios/2.0-prototype --single-branch https://github.com/yyoo316-web/dragon-fortune.git dragon-fortune-ios
cd dragon-fortune-ios/ios-port
bash scripts/setup-ios.sh
```

The setup installs npm dependencies, tests the adapter, builds local assets, generates an iOS native project using Capacitor 8 (default Swift Package Manager), syncs the project and opens Xcode. The generated native project is deliberately not committed. An Apple device and Xcode are needed to verify this build. App ID `com.lidia.dragonfortune` is a **provisional** iOS identifier; if unavailable, choose a unique testing identifier in Capacitor and Xcode before distribution. Minimum iOS/iPadOS target: 15 (Capacitor 8). Marketing version is 2.0.0; iOS build number 1.

3. Xcode에서 App target → Signing & Capabilities → Team에서 본인 Apple Account의 Personal Team을 선택합니다. 연결한 아이폰을 선택하고 Run(▶)을 누릅니다. 필요시 기기에서 개발자 모드를 직접 활성화합니다. 아직 유료 개발자 계정은 필요하지 않습니다.
4. 아이패드에서도 같은 프로젝트를 실행하고 아래 테스트를 수행합니다.

## Build / update (local only)
- `npm test`: adapter regression test against real checked-out assets and code (does not contact production).
- `npm run ios:sync`: rebuild the native bundled snapshot and sync an existing Xcode project.
- `npm run ios:open`: reopen the generated Xcode project.
- If the web source version or monetization gates change, the adapter fails instead of silently generating an unreviewed bundle.

## Release gates (not yet completed)
- [ ] Actual Xcode build and iOS 15+ compatibility checks; iPhone 15 Pro Max and iPad Air 11 physical tests, simulator at small sizes and both orientations.
- [ ] Airplane-mode first launch and replay; verify packaged assets, optional music, sound interruption, incoming calls, background/resume, accessibility and touch targets.
- [ ] No loss of credits/level/settings upon relaunch, system termination, and an app update. Verify force-quit mid-spin and bonus separately. WebView localStorage is retained within this app's origin, not shared with Android or Safari. Native backup/storage improvements remain a follow-up if tests require them.
- [ ] Native app icon (1024x1024, no alpha), launch screen, final typography (bundled font or licensed fallback) and tablet layout. Current generated Xcode template uses its default icon until replaced.
- [ ] Privacy labels and public support/privacy URLs; inspect final dependencies and required-reason API manifests. Network analytics, ads and billing remain disabled. Confirm no external network requests on device.
- [ ] Simulated gambling age rating and territory review, truthful review notes; store screenshots and original artwork/audio rights confirmation.
- [ ] Paid Apple Developer Program enrollment, App Store Connect app record, signed archive, TestFlight, App Review only after owner approval. Never automatically publish.

## Testing status
The adaptation was tested in Linux against fetched 2.0 text sources and the repository's asset path inventory (binary placeholders solely for this path test). Actual asset playback, npm dependency installation, Xcode generation/build, simulator, device, signing and App Store submission were **not** executed in Linux. Run `npm test` on the full Mac checkout for the next validation step. The first build is a prototype, not production-ready.
