import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../src/index.js";

test("large customized orders are accepted for online and pay-on-delivery checkouts", async () => {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256"
    },
    true,
    ["sign", "verify"]
  );
  const privateKey = Buffer.from(await crypto.subtle.exportKey("pkcs8", keyPair.privateKey))
    .toString("base64")
    .match(/.{1,64}/g)
    .join("\n");
  const env = {
    STORE_FIREBASE_PROJECT_ID: "sorveteria-test",
    STORE_FIREBASE_WEB_API_KEY: "test-web-api-key",
    GOOGLE_SERVICE_ACCOUNT_EMAIL: "test@example.com",
    GOOGLE_PRIVATE_KEY: `-----BEGIN PRIVATE KEY-----\n${privateKey}\n-----END PRIVATE KEY-----`,
    STORE_APP_BASE_URL: "https://estacaosorveteria.github.io/catalogoonline/",
    ALLOWED_ORIGINS: "https://estacaosorveteria.github.io",
    MP_MODE: "production",
    MP_ACCESS_TOKEN: "test-access-token"
  };
  const createdOrders = [];
  const marketplaceRequests = [];
  const previousFetch = globalThis.fetch;

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const method = init.method || "GET";

    if (url.hostname === "identitytoolkit.googleapis.com") {
      return Response.json({ users: [{ localId: "test-customer" }] });
    }
    if (url.hostname === "oauth2.googleapis.com") {
      return Response.json({ access_token: "test-google-token", expires_in: 3600 });
    }
    if (url.hostname === "firestore.googleapis.com") {
      const documentPath = url.pathname.split("/documents/")[1] || "";
      if (method === "GET" && documentPath === "storeSettings/main") {
        return Response.json({
          fields: {
            catalogEnabled: { booleanValue: true },
            deliveryFee: { doubleValue: 4 }
          }
        });
      }
      if (method === "GET" && documentPath === "products/acai-300") {
        return Response.json({
          fields: {
            name: { stringValue: "Açaí 300 ml" },
            price: { doubleValue: 12 },
            addonGroup: { stringValue: "acai" },
            available: { booleanValue: true }
          }
        });
      }
      if (method === "GET" && documentPath.startsWith("addons/")) {
        return Response.json({
          fields: {
            name: { stringValue: documentPath.slice("addons/".length) },
            group: { stringValue: "acai" },
            kind: { stringValue: "premium" },
            price: { doubleValue: 1.25 },
            available: { booleanValue: true }
          }
        });
      }
      if (method === "GET" && documentPath.startsWith("orders/")) {
        return Response.json({ error: { status: "NOT_FOUND" } }, { status: 404 });
      }
      if (method === "POST" && documentPath === "orders") {
        const order = JSON.parse(init.body);
        createdOrders.push(order);
        return Response.json({ name: "test-order" });
      }
      if (method === "PATCH" && documentPath.startsWith("orders/")) {
        return Response.json({ name: documentPath });
      }
    }
    if (url.hostname === "api.mercadopago.com") {
      marketplaceRequests.push(JSON.parse(init.body));
      return Response.json({
        id: "test-marketplace-order",
        checkout_url: "https://www.mercadopago.com.br/checkout/v1/redirect?test=1"
      });
    }
    throw new Error(`Unexpected mocked request: ${method} ${url.href}`);
  };

  try {
    const items = Array.from({ length: 31 }, (_, line) => ({
      productId: "acai-300",
      qty: 31,
      premiumIds: Array.from({ length: 8 }, (_, addon) => `paid-addon-${addon}`),
      toppings: Array.from({ length: 13 }, (_, topping) =>
        `Topping-${line}-${topping}-${"x".repeat(100)}`
      ),
      notes: `Observation-${line}-${"n".repeat(280)}`
    }));
    const requestBody = JSON.stringify({
      customer: "Comprador de teste",
      rawPhone: "(11) 99999-9999",
      mode: "delivery",
      address: "Rua de teste, 123",
      coords: { lat: -23.55, lng: -46.63 },
      items
    });
    assert.ok(Buffer.byteLength(requestBody) > 16 * 1024);

    for (const paymentOption of ["online", "delivery"]) {
      const response = await worker.fetch(new Request("https://worker.test/store-checkout", {
        method: "POST",
        headers: {
          Authorization: "Bearer test-id-token",
          "Content-Type": "application/json",
          Origin: "https://estacaosorveteria.github.io"
        },
        body: JSON.stringify({
          ...JSON.parse(requestBody),
          paymentOption,
          requestId: crypto.randomUUID()
        })
      }), env);

      assert.equal(response.status, 200);
      const result = await response.json();
      assert.equal(result.paymentRequired, paymentOption === "online");
      assert.equal(result.total, 21146);
    }

    assert.equal(createdOrders.length, 2);
    for (const order of createdOrders) {
      const savedPaymentItems = JSON.parse(order.fields.checkoutItemsJson.stringValue);
      assert.equal(savedPaymentItems.length, 1);
      assert.equal(savedPaymentItems[0].unit_price, 21146);
      assert.ok(order.fields.itemsText.stringValue.includes(`Topping-30-12-${"x".repeat(100)}`));
      assert.match(order.fields.itemsText.stringValue, /Observation-30-/);
      assert.ok(order.fields.itemsText.stringValue.includes("n".repeat(280)));
    }
    assert.equal(marketplaceRequests.length, 1);
    assert.equal(marketplaceRequests[0].items.length, 1);
    assert.equal(marketplaceRequests[0].items[0].unit_price, "21146.00");
    assert.equal(marketplaceRequests[0].total_amount, "21146.00");
  } finally {
    globalThis.fetch = previousFetch;
  }
});
