# Optional AI makeup preview

This Worker uses Cloudflare Workers AI and FLUX.2 Klein 9B by Black Forest Labs to create an optional makeup edit. It does not store uploaded photos. The browser sends a resized JPEG and the selected finish, color family, and blush/eye/lip colors only after the visitor checks the consent box and presses the generate button. The Worker accepts color values only as six-digit hex codes. The existing on-device preview remains available when AI is not configured or unavailable.

## Free-only setup

Use a Cloudflare Workers **Free** account and do not upgrade to a paid plan. Workers AI includes 10,000 Neurons per day; the free plan stops serving AI requests when that allowance is used. There is no paid provider or paid fallback in this Worker. If a Cloudflare account is on a paid plan, usage beyond its daily free allowance can be billed.

1. Install Wrangler and sign in to the Cloudflare account on the deployment machine.
2. Deploy from the repository root:

   ```powershell
   npx wrangler deploy --config workers/makeup-tryon/wrangler.toml
   ```

3. Copy the deployed `workers.dev` URL into `.env.local`:

   ```dotenv
   NEXT_PUBLIC_MAKEUP_AI_WORKER_URL=https://lookchecker-makeup-tryon.YOUR-SUBDOMAIN.workers.dev
   ```

4. Build the static site again with `npm run build` and deploy the contents of `out/` to Hostinger. The endpoint URL is public configuration; no API token belongs in the website.

The Worker allows only `https://lookchecker.com` and `https://www.lookchecker.com` by default. For local testing, add the local origin to `ALLOWED_ORIGINS` in a local-only Wrangler vars file; do not include development origins in the production config.

Check `https://YOUR-WORKER-URL/health` for a basic readiness response. This does not run inference or consume AI quota.
