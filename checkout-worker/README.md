# Checkout Worker

This project contains the currently deployed `gentle-mud-b7cd` Worker. It serves
both the Estação do Açaí checkout and the existing study-platform checkout,
Mercado Pago webhook, and scheduled reminders. Keep those handlers and the cron
trigger when changing or deploying this Worker.

The store checkout uses the original fixed catalog until
`storeSettings/main.catalogEnabled` is `true`. After the catalog is migrated,
prices, availability, add-ons, and delivery fees are read from Firestore for
each checkout. The Worker remains the price authority.

Store orders have no fixed line, quantity, or paid-add-on count. Online
payments are sent to Mercado Pago as one order-total line; the complete product
and customization summary remains on the Firestore order. The checkout request
is limited to 512 KiB to stay within the Firestore document-size boundary.

The following existing Cloudflare secrets must remain configured:

- `GOOGLE_PRIVATE_KEY`
- `GOOGLE_SERVICE_ACCOUNT_EMAIL`
- `MP_ACCESS_TOKEN`
- `MP_WEBHOOK_SECRET`
- `PCPE_PUSH_VAPID_PRIVATE_KEY`

Deploy from this directory with `npx wrangler deploy`. Do not remove or recreate
the Cloudflare Worker: doing so can disrupt the other application handlers.
