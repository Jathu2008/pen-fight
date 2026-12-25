# Pentémon 2.0.0 Beta accounts

Only https://pen-fight.myuranjathu.workers.dev/ initializes account features. Offline/local/stable play stays guest-only. Supabase project gxjphvojhngytjkcqnvt is the beta backend. The browser contains only the publishable key, never a privileged key.

- Guest play is local and requires no registration or anonymous server user. On first Google sign-in local preferences and current solo preset seed the new cloud record. Existing accounts load cloud preferences instead of overwriting them with guest defaults.
- Profile: immutable random player UUID, optional unique lowercase username, display name and optional compressed JPEG or Google avatar. Room names are prefilled, but existing private rooms still use guest room credentials rather than account authentication.
- Cross-device settings: theme, graphics, motion and audio; saves are debounced. Explicit solo preset save/load stores mode, seats, pen, edition, power, difficulty and desk. Active games and room sessions are not cloud saves. No match history, XP, leaderboard or inventory.
- Account deletion endpoint validates the caller, revokes refresh sessions and deletes the Auth user; foreign keys cascade profile/save deletion. The client restores local guest preferences. Existing access tokens can remain valid until expiry but cannot recreate deleted records because of foreign keys.
- SDK is loaded lazily via a pinned jsDelivr ESM URL; guest play does not load it. Vendor and lock the SDK before production promotion.

## Required OAuth configuration

In Supabase Authentication > URL Configuration, set the beta Site URL and allow https://pen-fight.myuranjathu.workers.dev/. In Google Cloud OAuth web client add the Supabase callback https://gxjphvojhngytjkcqnvt.supabase.co/auth/v1/callback as an authorized redirect URI; configure client ID and secret in Supabase Google provider. Keep the secret out of GitHub. Test the exact beta URL, including returning to the home screen.

## Verification

Run node tests/account-data.mjs and the existing regression workflow. Test real Google sign-in on two browsers, username conflicts, settings sync, explicit preset loading, guest restoration and account deletion with a disposable account before stable promotion.

## v2.0.4 beta — email authentication

Email registration, sign-in, resend and reset use Supabase Auth; passwords are never stored by Pentémon. Email confirmation and recovery use PKCE: open links in the originating browser and origin. Disable Brevo click tracking for auth links if applicable. Use the existing exact root redirect allowlist. The public Turnstile site key is embedded in the lazy widget; configure the private secret only in Supabase. Do not enable project-wide CAPTCHA enforcement before both origins are compatible and live-tested. The account tab allows requesting a password reset (including OAuth accounts) and email change. Keep email confirmation and secure email change enabled. Test password recovery, email change, CAPTCHA expiry/errors and mail delivery using a disposable account. No database migration is required.

## v2.1.0 beta

Five named presets per user, separate RLS-protected table (migration pentemon_v21_named_presets) to avoid stable clients overwriting named presets. Account export excludes credentials/tokens. Global/other-session revocation uses Auth scopes; access JWTs may remain valid until expiration. Cloud settings use optimistic timestamp checks and per-account local pending data; explicit conflict choice on newer remote state. Privacy information and draft terms require owner review. CAPTCHA enforcement, branded live emails, per-session device listings, local SDK vendoring and real end-to-end tests remain release gates; do not describe this beta as a completed production audit.

## v3.9.2 r4 — Faster session restoration
Returning users preload the pinned SDK and preconnect to Auth. The beta build extracts the exact npm package browser UMD via `bash scripts/vendor-supabase.sh`; source-only deployments can still use the pinned CDN fallback. The service worker caches only same-origin public SDK assets, never Auth or account API responses. Display-only profile metadata and best-effort bounded JPEG thumbnails are scoped to the locally stored session owner; metadata is never trusted as identity and is cleared on sign-out. Auth getUser remains required, then profile/save reads overlap. Cloud writes require completed cloud restoration; profile display and verified progression scope do not wait for the cloud save. Starting a ranked/local tracked match while identity is unresolved opens account status, where the player can explicitly choose guest. Timings are recorded as local Performance marks, not transmitted. No database changes. Real OAuth and mobile/network measurements remain required.
