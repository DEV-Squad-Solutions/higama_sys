# SEO for the public center pages

What is built in
- Per center (`/c/<slug>`): title, description, canonical URL, Open Graph and Twitter tags, schema.org `HealthAndBeautyBusiness` JSON-LD (name, address, geo, phone, email, image, sameAs from the social links). Set in the browser by `frontend/src/app/lib/seo.ts`.
- Private pages (admin, platform, login, signup, profile, bookings, booking flow, payment) get `noindex, nofollow` and are disallowed in robots.txt.
- `GET /v2/api/sitemap.xml`: every ACTIVE center with its public pages (home, services, about, gallery, works). Inactive centers are never listed.
- `GET /v2/api/seo/<slug>[/<page>]`: the app's index.html with the same tags already in `<head>` plus a `<noscript>` summary, for crawlers that do not run JavaScript (Facebook, WhatsApp, X, LinkedIn previews). Needs the host to route `/c/<slug>[/<page>]` for bots to it. NOT enabled on staging (no hosting change). `SEO_INDEX_PATH` can point at the built index.html (default `public/index.html`).
- `GET /v2/api/robots.txt`: robots with the Sitemap line, for hosts that can serve `/robots.txt` from the backend. The static `public/robots.txt` has the same rules; add the `Sitemap:` line with the live address.
- `FRONTEND_URL` is used as the origin in canonical URLs and the sitemap: set it to the live site address.

At launch
1. Set `FRONTEND_URL` to the live HTTPS domain.
2. Serve `/robots.txt` and `/sitemap.xml` at the domain root (or add the Sitemap line to robots.txt).
3. Route bot traffic for `/c/*` to `/v2/api/seo/...` (or pre-render) so link previews work.
4. Submit the sitemap in Google Search Console and Bing Webmaster Tools.
