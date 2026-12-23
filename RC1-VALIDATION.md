# Dragon Fortune Deluxe 2.0.0 RC1 — validation
Candidate only; do not merge to main or publish before approval.

- Source base: fe05accf7059239162f305392f0df295dc7c08e3 (69 audited files matched).
- Version 2.0.0, versionCode 6 from the saved release confirmation; package com.lidia.dragonfortune unchanged.
- 222 data compatibility checks and 22 save, audio, and cache tests passed locally. Chromium unavailable in local environment. GitHub Actions runs these tests and attempts mobile browser smoke and the signed Android build on the RC branch only. No publishing step.
- The recorded Play app-signing certificate in release-version-confirmed.json does not match the existing .well-known/assetlinks.json. Existing assetlinks was retained, not altered on an assumption. Verify the actual Play certificate and correct the authorized web origin before deployment.
- The TWA opens the production web URL; the candidate Android wrapper alone cannot validate the new UI or same-origin data migration in the live app. Test a controlled browser profile and then Play internal testing before any production web rollout. Never clear player storage during upgrade testing.
