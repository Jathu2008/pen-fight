# Pentémon 2.0.0 accounts

Both https://pen-fight.myuranjathu.workers.dev/ and https://pentemon.myuranjathu.workers.dev/ initialize account features. Offline/local play stays guest-only. Supabase project gxjphvojhngytjkcqnvt is shared; browser sessions are origin-specific. The browser contains only the publishable key, never a privileged key.

- Guest play is local and requires no registration or anonymous server user. On first Google sign-in local preferences and current solo preset seed the new cloud record. Existing accounts load cloud preferences instead of overwriting them with guest defaults.
- Profile: immutable random player UUID, optional unique lowercase username, display name and optional compressed JPEG or Google avatar. Room names are prefilled, but existing private rooms still use guest room credentials rather than account authentication.
- Cross-device settings: theme, graphics, motion and audio; saves are debounced. Explicit solo preset save/load stores mode, seats, pen, edition, power, difficulty and desk. Active games and room sessions are not cloud saves. No match history, XP, leaderboard or inventory.
- Account deletion endpoint validates the caller, revokes refresh sessions and deletes the Auth user; foreign keys cascade profile/save deletion. The client restores local guest preferences. Existing access tokens can remain valid until expiry but cannot recreate deleted records because of foreign keys.
- SDK is loaded lazily via a pinned jsDelivr ESM URL; guest play does not load it. The published SDK version is pinned at 2.121.0. Vendoring with a dependency lock remains a follow-up supply-chain hardening task.

## Required OAuth configuration

In Supabase Authentication > URL Configuration, set the stable Site URL and allow both https://pentemon.myuranjathu.workers.dev/ and https://pen-fight.myuranjathu.workers.dev/. In Google Cloud OAuth web client add the Supabase callback https://gxjphvojhngytjkcqnvt.supabase.co/auth/v1/callback as an authorized redirect URI; configure client ID and secret in Supabase Google provider. Keep the secret out of GitHub. Test both exact URLs, including returning to the home screen. The account deletion function permits both exact origins and requires a verified JWT.

## Verification

Run node tests/account-data.mjs and the existing regression workflow. Test real Google sign-in on two browsers, username conflicts, settings sync, explicit preset loading, guest restoration and account deletion with a disposable account on both deployed origins.
