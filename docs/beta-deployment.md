# Beta deployment

The beta worker is **pen-fight**, at https://pen-fight.myuranjathu.workers.dev/. Production **pentemon** is separate and remains on main.

The GitHub release workflow now has a beta-only deployment job gated by both regression suites, exact Worker name, branch, latest branch head, and configured credentials. It verifies the public HTML build marker after publishing. If credentials are absent, the workflow reports a skipped deployment, not a live release.

Choose one deployment mechanism:
1. Cloudflare Dashboard → Workers & Pages → pen-fight → Settings → Builds. Connect Jathu2008/pen-fight, production branch feature/private-rooms-alpha-01, root /, build command `bash scripts/vendor-supabase.sh`, deploy command `npx wrangler deploy`. Redeploy the latest successful commit. This beta Worker is distinct from the production Worker, which must keep main.
2. GitHub repository Settings → Secrets and variables → Actions → New repository secret. Set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID using the intended Cloudflare account. Create a scoped Workers deployment token in Cloudflare, not a global API key. Never commit a token or paste it into public logs. Disable any competing deployment mechanism if using GitHub Actions. Run the release checks on the beta branch. Existing Worker secrets and durable-object migrations remain unchanged.

After deployment, confirm the version displayed publicly and use python tests/verify_live_beta.py from the intended commit. A green regression alone is insufficient. If the source version differs from the public build, inspect Cloudflare Builds and Deployments for the exact commit and error. Do not change production routes or delete player data.
