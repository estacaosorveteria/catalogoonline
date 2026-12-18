# WhatsApp delivery notifications

This Worker sends an approved WhatsApp Business template after the store releases a delivery order. It verifies the Firebase ID token, reads the order from Firestore, and sends only when the order is `pronto`, is a delivery, and the customer opted in. The access token is stored as a Cloudflare secret, never in the website.

## Required Meta setup

1. Configure a WhatsApp Business Cloud API phone number and a permanent access token with permission to send messages.
2. Create and get approval for a utility template named `pedido_saiu_para_entrega`, in `pt_BR`, with exactly two body parameters:
   - `{{1}}`: customer name
   - `{{2}}`: order number
3. Use a message such as: `Olá, {{1}}! Seu pedido #{{2}} saiu para entrega. O motoboy está a caminho. Obrigado por pedir na Estação do Açaí!`
4. Ensure customers have opted in to WhatsApp order updates. The checkout requires this consent for delivery orders.

## Deploy

From this directory, authenticate Wrangler and set the secrets. Do not commit or paste secrets into the repository.

```powershell
npx wrangler@4 login
npx wrangler@4 secret put WHATSAPP_ACCESS_TOKEN
npx wrangler@4 secret put WHATSAPP_PHONE_NUMBER_ID
npx wrangler@4 deploy
```

Set `WHATSAPP_API_VERSION`, `WHATSAPP_TEMPLATE_NAME`, and `WHATSAPP_TEMPLATE_LANGUAGE` in `wrangler.toml` to values enabled for the Meta app. Add any local development website origin to `ALLOWED_ORIGINS` before testing locally.

After deployment, set `window.ESTACAO_DELIVERY_NOTIFICATION_ENDPOINT` in the repository-root `whatsapp-worker-config.js` to the deployed URL ending in `/notify-delivery`. This endpoint URL is public configuration; keep all API tokens in Cloudflare secrets.
