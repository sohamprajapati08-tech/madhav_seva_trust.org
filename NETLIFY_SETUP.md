# Shared CMS setup on Netlify

This site uses Netlify Functions and Netlify Blobs for shared content, media, payment records and form submissions. It does not need a Supabase project.

1. Deploy the site from its repository or with the Netlify CLI so Netlify can build the functions in `netlify/functions/`. A static drag-and-drop deploy alone does not publish the functions.
2. In Netlify site settings, add an `ADMIN_PIN` environment variable with a private value of at least 12 characters. Do not put it in this repository or share it in chat.
3. Trigger a new deploy. The CMS starts with the existing page content and lists; older stored CMS states are upgraded once with missing default records and media, preserving existing record edits. Managed lists switch to replacement mode so removed items do not remain in the page's static HTML. A popup already removed in the admin stays removed. Changes are stored in the site's Netlify Blobs and are visible to all visitors. Public CMS data is cached at Netlify's CDN for 60 seconds to reduce function and Blobs requests during traffic spikes; admin requests are not cached.
4. Open `/admin.html`, sign in with `ADMIN_PIN`, and edit the content. The login token expires after 12 hours. Five incorrect PIN attempts trigger a 15-minute login lockout; a valid PIN can clear the lockout.

Public CMS submissions are limited to 5 per IP per hour, and payment-order creation is limited to 10 per IP per 15 minutes. Netlify's server-provided function IP is used; IPs are HMAC-hashed before storage, and rate-limit records expire from the active state after their window. No CAPTCHA is enabled. If a scope sees more than 2,048 distinct IPs in one active window, additional IPs are temporarily rejected rather than bypassing the limit. The functions rely on Netlify Blobs with strong consistency for shared rate-limit state.

Media uploads are limited to 4 MB per file to stay within Netlify Function request limits. Existing files in `assets/` can still be referenced by their relative paths.

Netlify serves the site over HTTPS. Keep HTTPS enforcement enabled in the Netlify domain settings. The site also sends HSTS and browser security headers, including a CSP compatible with the site's Google Fonts/Translate and Razorpay Checkout dependencies. Admin media uploads are checked against the declared file type's signature as well as size and MIME type.

The admin panel can download and restore a JSON backup of CMS content, lists and form submissions. Uploaded media files are stored separately and are not included in that JSON file. Restoring factory content preserves submitted enquiries. To change the admin PIN, update the private `ADMIN_PIN` environment variable in Netlify and redeploy; the PIN is never stored in browser local storage.

The `કાર્યક્રમો અને યાદીઓ` admin tab separates gallery categories, year-wise programs, and other lists. Gallery records appear under their public category with previews and add, update, and delete controls; programs are grouped by year in a separate manager. Home and about timelines remain available in `અન્ય યાદીઓ`, where their dates and years can be edited. Program photos/videos can be managed individually, and gallery videos can be displayed alongside gallery images.

Use the separate `હોમપેજ આંકડા` tab to add, edit, publish, reorder, or delete the homepage hero statistics. A target date can be set for a live days-remaining counter.

Use the separate `Google Form નોંધણી` admin tab to add named Google Forms and select the website button/page that should open each one. The manager accepts links from `docs.google.com/forms` or `forms.gle`; the old contact-page registration form has been removed.

The Google Forms manager stores multiple named Forms. Choose which existing website button/page each Form serves; only one Form can be assigned to each button, and the admin shows Form names and destinations rather than raw links. The `Hero video અને Popup` tab keeps any number of popup records; mark one popup as visible to publish it (publishing another automatically hides the previous one). Older single-popup and single-registration-link content is kept compatible until the new records are saved. The general content editor offers named existing website fields instead of requiring a field key, and list metadata is entered through labeled controls rather than JSON.

## Razorpay donations

The donation page creates an order through `netlify/functions/razorpay-payments.mjs`. The server validates the donor and amount, creates the INR order using Razorpay, verifies the Checkout HMAC signature, checks the payment with Razorpay, and processes signed `payment.captured` and `payment.failed` webhooks. Payment/order records, including donor contact details and donation purpose, are stored in the `madhav-seva-trust-payments` Netlify Blobs store. Card and UPI details are handled by Razorpay Checkout and are not posted to this site.

To enable payments, set these Netlify environment variables and redeploy:

- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET` (server-only; never expose it in browser code)
- `RAZORPAY_WEBHOOK_SECRET` (the secret configured for the Razorpay webhook)

In Razorpay Dashboard, create a webhook at `https://YOUR_SITE_DOMAIN/api/payments/webhook`, subscribe to `payment.captured` and `payment.failed`, and use the same webhook secret in Netlify. Enable automatic payment capture. Start with Test Mode API keys and a test webhook; switch to Live Mode only after test payments and webhook delivery are verified. The current payment flow does not automatically copy donations into Google Sheets; use the Razorpay Dashboard and Netlify payment records for payment tracking.

The `Hero video અને Popup` admin tab can add/update or remove the home-page hero video and can create, edit, publish, or remove the home-page popup. Removing the popup deletes its CMS fields and leaves it disabled on the public site. Open `/admin.html` on the deployed Netlify URL; a local `file://` page cannot access the shared CMS Function.
