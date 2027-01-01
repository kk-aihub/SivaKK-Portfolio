# Vaazhkai — isolated book integration preview

This branch is a **design preview**, not a book release. Do not merge into main or enable live content without Siva's approval. Original OpeningSequence, ProfileSelector, Hero and PlayIntro animation behavior is retained. Portfolio data, resume and achievement content are updated. The home adds a delayed, dismissible book announcement, a Books section after Continue Exploring, and a navigation item.

## Preview
- Branch automatically deploys as a Vercel Preview only if the existing Git integration permits it.
- `/books`, `/books/vaazhkai` and `/books/vaazhkai/read`: guest access, three self-confirmed shares, actual supplied cover/back cover, six clearly-labelled sample pages, page turns, settings, bookmarks, saved place, finish animation and local test feedback.
- `/admin/books`: author-only dashboard. Demo mode shows no fabricated analytics.
- Full 115-page book is **never bundled in the public website or Git history**.
- Desktop has two pages; small/short displays have one. Reduced-motion preference disables 3D flips. Text view lets readers adjust font size.
- The share gate is self-attestation, NOT WhatsApp confirmation. Share links never send automatically and no private contacts or messages are accessed.
- Reader IDs are anonymous browser sessions, not unique verified people. A page view tracks displayed pages, not comprehension. Time is approximate visible-tab heartbeat time. Watermarks deter redistribution, but screenshots/copying cannot be completely prevented. Bookmarks are device-local.
- Confidential project details are withheld; current public portfolio data reflects January 2027.

## Private preview setup (production remains untouched)
1. Create a private Supabase project; in its SQL editor run `supabase/book.sql`. It creates a private bucket, RLS-protected tables, restricted functions and moderation/analytics.
2. Download and extract the **private** reader import ZIP supplied in ChatGPT Library, not into this repository. It has the 115 rendered pages plus extracted accessible text, prepared directly from the final PDF, including exact front and back covers. Alternatively, use `python scripts/prepare-book.py path/to/final.pdf path/to/private-book` with Poppler and Pillow.
3. In an untracked `.env.book.local` file set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Run `node --env-file=.env.book.local scripts/import-book.mjs path/to/private-book`. Never run this against a public bucket. The script checks it is private and verifies the page count.
4. In Vercel's **Preview** environment set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, a random 32+ character BOOK_SESSION_SECRET and strong unique 12+ character BOOK_ADMIN_PASSWORD. Keep BOOK_MODE=demo unless this is an access-protected preview and the author explicitly wants to inspect the full manuscript. Never set secrets with the VITE_ prefix. Leave production environment untouched.
5. After confirming full private storage and protected preview, set BOOK_MODE=live for that preview and redeploy. Test gate, page requests without a cookie, direct link, progress, review pending/approval and dashboard. Preview and production should use separate data/projects or carefully isolate preview data. No public review appears before approval.
6. Final author approval is required before merging to main or enabling production BOOK_MODE=live. Configure production secrets and use the intended live private database; no manuscript PDF in public assets.
7. Keep Supabase and Vercel backups; periodically delete old rate-limit rows and inactive reader sessions according to your disclosed retention policy. Rotating BOOK_SESSION_SECRET invalidates cookies. Keep admin password private. Disable live mode immediately if a content leak or abuse is detected.

## Local checks
`npm ci && npm run build`. The Vite dev server intentionally supports safe demo mode (no hosted API locally). Real data is only tested in a configured Vercel environment. Use `node --test scripts/book-api.test.mjs` for offline API contract tests.
