# Nirmaan AI Lead Hunter

Cloudflare Workers + D1 prospecting dashboard using public OpenStreetMap data. No paid Google Maps / Places API is used.

## Implemented

### Map Finder
- Authenticated Nominatim location search.
- Overpass business/place lookup with Leaflet map, OSM tiles, markers, result selection and available OSM tags.
- Displays phone, email, website, address and opening hours only when present in OSM.
- Selected map results can be saved to CRM.
- Up to 250 mapped objects per search; this is a response cap, not complete local coverage.
- Ratings, reviews and business photos are not supplied by the current OSM source.

### Lead discovery
- Cloudflare scheduled trigger every two hours and manual dashboard trigger.
- Country, state, district, city and category selection.
- Nominatim target geocoding and category-filtered Overpass bounding-box query.
- Sequential public endpoint failover; query remarks are treated as errors.
- Atomic discovery lock, stale-run recovery, D1 run history, provider metadata and duplicate checks.
- Up to 50 newly inserted records per run; actual results can be fewer or zero.
- OSM source ID and attribution are retained on discovered leads.

### CRM
- Authenticated dashboard, lead table, search and status filtering.
- Call / WhatsApp links where phone data exists.
- Lead edit and delete actions, including manual verification and qualification fields.
- Stored email and WhatsApp outreach drafts with copy-to-clipboard; drafts are never sent automatically.
- CSV export with spreadsheet formula-injection mitigation.
- Qualification validation blocks a lead from being marked Qualified unless required contact, decision-maker, website and service evidence fields are supplied.

### Basic website audit
- Manual per-lead homepage audit action.
- Checks HTTP response, page title, meta description, viewport meta, H1 count, form count and CSS media-query presence.
- Stores audit score and findings in D1 and updates the lead's website status.
- Redirects, local hostnames and IP-literal targets are blocked. HTML parsing is capped at 250 KB and request time is limited.
- This is a lightweight markup audit only. It is not a browser-rendered test, Lighthouse/PageSpeed test, full crawl, broken-link scan, form submission test or definitive mobile/responsiveness assessment.

### Security
- PBKDF2 password hashing and 12-hour HttpOnly/Secure/SameSite session cookie.
- Login attempt throttling.
- Same-origin checks on state-changing requests and POST-only logout.
- Content Security Policy, no-store responses and input validation.
- CSV formula-injection mitigation.

## Data and service limitations
- OpenStreetMap is community-maintained and incomplete. Search results are candidates, not verified active businesses.
- Public Nominatim and Overpass services are best-effort shared infrastructure. They can rate-limit, time out, return sparse data or become unavailable. Sequential failover cannot guarantee uptime.
- Repeated production/commercial usage may exceed public endpoint usage policies. Dependable high-volume commercial use needs an appropriately licensed provider or self-hosted OSM infrastructure; that conflicts with a strict zero-cost constraint.
- Do not scrape Google Maps, Instagram or Facebook. Review provider terms and applicable privacy / outreach rules before campaigns.
- A phone number in OSM is not proof of ownership or reachability. A published email is not proof of mailbox deliverability.
- Basic website audit blocks obvious local and IP-literal targets but DNS rebinding / private-address resolution is not fully mitigated. Do not expose it as an unrestricted arbitrary-URL scanner.

## Not implemented / requires separate work
- Actual phone ownership / reachability verification.
- Email mailbox deliverability verification.
- Business activity verification beyond public listing signals.
- Decision-maker discovery and verified buying intent.
- Browser-rendered Lighthouse/PageSpeed performance measurement.
- Broken-link checks and full site crawling.
- Automated outreach delivery, outreach tracking and notifications.
- Complete multi-city rotation and country-wide business coverage.

These are not represented as completed features. They need additional safe verification workflows, data sources or services; some cannot be reliably achieved at zero cost.

## Deployment
- Worker entry point: `src/worker.js`
- Location dataset: `src/location-data.js`
- D1 schema: `migrations/`
- Worker configuration: `wrangler.toml`
- Cron schedule: `0 */2 * * *`

The Worker creates additive operational tables/columns on first use. Review D1 schema before deploying changes to production.
