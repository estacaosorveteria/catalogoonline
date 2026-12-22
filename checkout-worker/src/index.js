var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// backend/payment-catalog.mjs
var CONCURSOS = Object.freeze({
  pmpe: Object.freeze({ label: "PMPE", accessCollection: "access", returnPath: "/index.html" }),
  pppe: Object.freeze({ label: "PPPE", accessCollection: "accessPppe", returnPath: "/pppe/index.html" }),
  pcpe: Object.freeze({ label: "PCPE", accessCollection: "accessPcpe", returnPath: "/pcpe/conta.html" })
});
var PLANS = Object.freeze({
  semanal: Object.freeze({ label: "Semanal", amount: 6.25, durationMs: 7 * 24 * 60 * 60 * 1e3 }),
  mensal: Object.freeze({ label: "Mensal", amount: 24.9, durationMs: 30 * 24 * 60 * 60 * 1e3 }),
  vitalicio: Object.freeze({ label: "Vital\xEDcio", amount: 99.9, durationMs: null })
});
var STORE_PRODUCTS = Object.freeze({
  "acai-300": Object.freeze({ title: "A\xE7a\xED 300ml", cents: 1200, addonGroup: "acai" }),
  "acai-400": Object.freeze({ title: "A\xE7a\xED 400ml", cents: 1800, addonGroup: "acai" }),
  "acai-500": Object.freeze({ title: "A\xE7a\xED 500ml", cents: 2100, addonGroup: "acai" }),
  "acai-700": Object.freeze({ title: "A\xE7a\xED 700ml", cents: 2500, addonGroup: "acai" }),
  "batida-300": Object.freeze({ title: "Batida de A\xE7a\xED 300ml", cents: 1300, addonGroup: "batida" }),
  "batida-400": Object.freeze({ title: "Batida de A\xE7a\xED 400ml", cents: 1800, addonGroup: "batida" }),
  "batida-500": Object.freeze({ title: "Batida de A\xE7a\xED 500ml", cents: 2200, addonGroup: "batida" }),
  "batida-700": Object.freeze({ title: "Batida de A\xE7a\xED 700ml", cents: 2700, addonGroup: "batida" }),
  "copo-180": Object.freeze({ title: "Copo A\xE7a\xED 180ml", cents: 800, addonGroup: "acai" }),
  "copo-kids-180": Object.freeze({ title: "Copo A\xE7a\xED Kids 180ml", cents: 1e3, addonGroup: "acai" }),
  "pote-1l": Object.freeze({ title: "Pote de A\xE7a\xED 1 Litro", cents: 4800, addonGroup: "acai" }),
  "picole-fruta": Object.freeze({ title: "Picol\xE9 de Fruta (Big Creme)", cents: 250 }),
  "picole-itu": Object.freeze({ title: "Picol\xE9s Itu (Recheado)", cents: 375 }),
  "picole-especial": Object.freeze({ title: "Picol\xE9 Linha Especial (Big Creme)", cents: 500 }),
  "sorvete-kg": Object.freeze({ title: "Sorvete Self-Service (Kg)", cents: 4990 })
});
var STORE_ADDONS = Object.freeze({
  acai: Object.freeze({
    nutella: Object.freeze({ name: "Nutella", cents: 400 }),
    ovomaltine: Object.freeze({ name: "Ovomaltine", cents: 300 }),
    pacoca: Object.freeze({ name: "Pa\xE7oca", cents: 200 }),
    amendoim: Object.freeze({ name: "Amendoim", cents: 200 }),
    disqueti: Object.freeze({ name: "Disqueti", cents: 250 }),
    bombom: Object.freeze({ name: "Bombom", cents: 300 }),
    bis: Object.freeze({ name: "Bis", cents: 250 })
  }),
  batida: Object.freeze({
    nutella: Object.freeze({ name: "Nutella", cents: 400 }),
    ovomaltine: Object.freeze({ name: "Ovomaltine", cents: 300 }),
    amendoim: Object.freeze({ name: "Amendoim", cents: 200 })
  })
});
var DELIVERY_FEE_CENTS = 400;
var MAX_STORE_CHECKOUT_BYTES = 512 * 1024;
var amountFromCents = /* @__PURE__ */ __name((cents) => Number((cents / 100).toFixed(2)), "amountFromCents");
var textValue = /* @__PURE__ */ __name((value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : "", "textValue");
var buildLegacyStoreInvoice = /* @__PURE__ */ __name((items, mode) => {
  if (!Array.isArray(items) || items.length < 1 || !["delivery", "pickup"].includes(mode)) return null;
  let subtotalCents = 0;
  const itemSummaries = [];
  for (const item of items) {
    if (!Object.hasOwn(STORE_PRODUCTS, item?.productId)) return null;
    const product = STORE_PRODUCTS[item.productId];
    if (!product || !Number.isSafeInteger(item.qty) || item.qty < 1) return null;
    const premiumIds = item.premiumIds === void 0 ? [] : item.premiumIds;
    if (!Array.isArray(premiumIds) || premiumIds.some((id) => typeof id !== "string") || new Set(premiumIds).size !== premiumIds.length) return null;
    const availableAddons = product.addonGroup ? STORE_ADDONS[product.addonGroup] : null;
    const addons = premiumIds.map((id) => {
      const legacyId = product.addonGroup && id.startsWith(`${product.addonGroup}-`)
        ? id.slice(product.addonGroup.length + 1)
        : id;
      return availableAddons && Object.hasOwn(availableAddons, legacyId)
        ? availableAddons[legacyId]
        : null;
    });
    if (addons.some((addon) => !addon)) return null;
    const addonCents = addons.reduce((sum, addon) => sum + addon.cents, 0);
    const unitPriceCents = product.cents + addonCents;
    const addonNames = addons.map((addon) => addon.name);
    const lineTotalCents = unitPriceCents * item.qty;
    if (!Number.isSafeInteger(lineTotalCents) || !Number.isSafeInteger(subtotalCents + lineTotalCents)) return null;
    subtotalCents += lineTotalCents;
    const toppings = Array.isArray(item.toppings)
      ? item.toppings.filter((value) => typeof value === "string").map((value) => value.trim()).filter(Boolean)
      : [];
    const notes = typeof item.notes === "string" ? item.notes.trim() : "";
    const options = [
      item.isCompleto === true ? "Completo" : "",
      toppings.join(", "),
      addonNames.length ? `Adicionais: ${addonNames.join(", ")}` : "",
      notes ? `Obs.: ${notes}` : ""
    ].filter(Boolean);
    itemSummaries.push(`${item.qty}x ${product.title}${options.length ? ` (${options.join("; ")})` : ""}`);
  }
  const deliveryFeeCents = mode === "delivery" ? DELIVERY_FEE_CENTS : 0;
  const totalCents = subtotalCents + deliveryFeeCents;
  if (!Number.isSafeInteger(totalCents)) return null;
  return {
    checkoutItems: [{
      external_code: "store-order",
      title: "Pedido Estação do Açaí",
      quantity: 1,
      unit_price: amountFromCents(totalCents)
    }],
    itemsText: itemSummaries.join(" | "),
    subtotal: amountFromCents(subtotalCents),
    deliveryFee: amountFromCents(deliveryFeeCents),
    total: amountFromCents(totalCents)
  };
}, "buildLegacyStoreInvoice");
var firestoreValue = /* @__PURE__ */ __name((field) => {
  if (!field || typeof field !== "object") return void 0;
  if (Object.hasOwn(field, "stringValue")) return field.stringValue;
  if (Object.hasOwn(field, "integerValue")) return Number(field.integerValue);
  if (Object.hasOwn(field, "doubleValue")) return field.doubleValue;
  if (Object.hasOwn(field, "booleanValue")) return field.booleanValue;
  if (Object.hasOwn(field, "nullValue")) return null;
  if (Object.hasOwn(field, "arrayValue")) return (field.arrayValue.values || []).map(firestoreValue);
  if (Object.hasOwn(field, "mapValue")) {
    return Object.fromEntries(Object.entries(field.mapValue.fields || {}).map(([key, value]) => [key, firestoreValue(value)]));
  }
  return void 0;
}, "firestoreValue");
var buildStoreInvoice = /* @__PURE__ */ __name(async (items, mode, env, googleToken) => {
  const projectId = env.STORE_FIREBASE_PROJECT_ID;
  const settingsDocument = await readDocument(env, "storeSettings", "main", googleToken, projectId);
  const settings = Object.fromEntries(
    Object.entries(settingsDocument?.fields || {}).map(([key, value]) => [key, firestoreValue(value)])
  );
  if (settings.catalogEnabled !== true) return buildLegacyStoreInvoice(items, mode);
  if (!Array.isArray(items) || items.length < 1 || !["delivery", "pickup"].includes(mode)) return null;
  const products = new Map();
  const addons = new Map();
  const getProduct = async (productId) => {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(productId)) return null;
    if (!products.has(productId)) {
      const document = await readDocument(env, "products", productId, googleToken, projectId);
      const fields = Object.fromEntries(
        Object.entries(document?.fields || {}).map(([key, value]) => [key, firestoreValue(value)])
      );
      products.set(productId, document ? {
        title: typeof fields.name === "string" ? fields.name : "",
        cents: Math.round(Number(fields.price) * 100),
        addonGroup: typeof fields.addonGroup === "string" ? fields.addonGroup : "",
        active: fields.available === true
      } : null);
    }
    return products.get(productId);
  };
  const getAddon = async (addonId) => {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(addonId)) return null;
    if (!addons.has(addonId)) {
      const document = await readDocument(env, "addons", addonId, googleToken, projectId);
      const fields = Object.fromEntries(
        Object.entries(document?.fields || {}).map(([key, value]) => [key, firestoreValue(value)])
      );
      addons.set(addonId, document ? {
        name: typeof fields.name === "string" ? fields.name : "",
        group: typeof fields.group === "string" ? fields.group : "",
        kind: typeof fields.kind === "string" ? fields.kind : "",
        cents: Math.round(Number(fields.price) * 100),
        active: fields.available === true
      } : null);
    }
    return addons.get(addonId);
  };
  let subtotalCents = 0;
  const itemSummaries = [];
  for (const item of items) {
    if (typeof item?.productId !== "string" || !Number.isSafeInteger(item.qty) || item.qty < 1) return null;
    const product = await getProduct(item.productId);
    if (!product || !product.active || !product.title || !Number.isSafeInteger(product.cents) || product.cents < 0) return null;
    const premiumIds = item.premiumIds === void 0 ? [] : item.premiumIds;
    if (!Array.isArray(premiumIds) || premiumIds.some((id) => typeof id !== "string") || new Set(premiumIds).size !== premiumIds.length) return null;
    const selectedAddons = await Promise.all(premiumIds.map(getAddon));
    if (selectedAddons.some((addon) => !addon || !addon.active || addon.kind !== "premium" || addon.group !== product.addonGroup || !addon.name || !Number.isSafeInteger(addon.cents) || addon.cents < 0)) return null;
    const addonCents = selectedAddons.reduce((sum, addon) => sum + addon.cents, 0);
    const unitPriceCents = product.cents + addonCents;
    const addonNames = selectedAddons.map((addon) => addon.name);
    const lineTotalCents = unitPriceCents * item.qty;
    if (!Number.isSafeInteger(lineTotalCents) || !Number.isSafeInteger(subtotalCents + lineTotalCents)) return null;
    subtotalCents += lineTotalCents;
    const toppings = Array.isArray(item.toppings)
      ? item.toppings.filter((value) => typeof value === "string").map((value) => value.trim()).filter(Boolean)
      : [];
    const notes = typeof item.notes === "string" ? item.notes.trim() : "";
    const options = [
      item.isCompleto === true ? "Completo" : "",
      toppings.join(", "),
      addonNames.length ? `Adicionais: ${addonNames.join(", ")}` : "",
      notes ? `Obs.: ${notes}` : ""
    ].filter(Boolean);
    itemSummaries.push(`${item.qty}x ${product.title}${options.length ? ` (${options.join("; ")})` : ""}`);
  }
  const configuredFee = Number(settings.deliveryFee);
  const deliveryFeeCents = mode === "delivery"
    ? Number.isFinite(configuredFee) && configuredFee >= 0
      ? Math.round(configuredFee * 100)
      : DELIVERY_FEE_CENTS
    : 0;
  const totalCents = subtotalCents + deliveryFeeCents;
  if (!Number.isSafeInteger(deliveryFeeCents) || !Number.isSafeInteger(totalCents)) return null;
  return {
    checkoutItems: [{
      external_code: "store-order",
      title: "Pedido Estação do Açaí",
      quantity: 1,
      unit_price: amountFromCents(totalCents)
    }],
    itemsText: itemSummaries.join(" | "),
    subtotal: amountFromCents(subtotalCents),
    deliveryFee: amountFromCents(deliveryFeeCents),
    total: amountFromCents(totalCents)
  };
}, "buildStoreInvoice");
var verifyStoreMarketplaceOrder = /* @__PURE__ */ __name((order, marketplaceOrder) => {
  let expectedItems;
  try {
    expectedItems = JSON.parse(order?.checkoutItemsJson || "");
  } catch {
    return false;
  }
  if (!order?.id || !order?.customerUid || !Number.isFinite(Number(order.total)) || order.currency !== "BRL" || !marketplaceOrder?.id || order.providerOrderId && String(marketplaceOrder.id) !== order.providerOrderId || marketplaceOrder.external_reference !== order.id || Math.round(Number(marketplaceOrder.total_amount) * 100) !== Math.round(Number(order.total) * 100) || marketplaceOrder.currency !== "BRL" || !Array.isArray(expectedItems) || !Array.isArray(marketplaceOrder.items) || marketplaceOrder.items.length !== expectedItems.length) {
    return false;
  }
  return expectedItems.every((expected, index) => {
    const actual = marketplaceOrder.items[index];
    return actual.external_code === expected.external_code && actual.title === expected.title && Number(actual.quantity) === expected.quantity && Math.round(Number(actual.unit_price) * 100) === Math.round(expected.unit_price * 100);
  });
}, "verifyStoreMarketplaceOrder");
var getProduct = /* @__PURE__ */ __name((concurso, plan) => {
  const contest = Object.hasOwn(CONCURSOS, concurso) ? CONCURSOS[concurso] : null;
  const accessPlan = Object.hasOwn(PLANS, plan) ? PLANS[plan] : null;
  if (!contest || !accessPlan) return null;
  return Object.freeze({
    id: `${concurso}-${plan}`,
    concurso,
    plan,
    title: `Opera\xE7\xE3o ${contest.label} - acesso ${accessPlan.label.toLowerCase()}`,
    accessCollection: contest.accessCollection,
    returnPath: contest.returnPath,
    amount: accessPlan.amount,
    durationMs: accessPlan.durationMs
  });
}, "getProduct");
var verifyMarketplaceOrder = /* @__PURE__ */ __name((order, marketplaceOrder) => {
  const product = getProduct(order?.concurso, order?.plan);
  if (!product || !order?.id || !order?.uid || Number(order.amount) !== product.amount || order.currency !== "BRL" || !marketplaceOrder?.id || order.providerOrderId && String(marketplaceOrder.id) !== order.providerOrderId || marketplaceOrder.external_reference !== order.id || Number(marketplaceOrder.total_amount) !== product.amount || marketplaceOrder.currency !== "BRL" || !Array.isArray(marketplaceOrder.items) || marketplaceOrder.items.length !== 1) {
    return false;
  }
  const [item] = marketplaceOrder.items;
  return item.external_code === product.id && item.title === product.title && Number(item.quantity) === 1 && Number(item.unit_price) === product.amount;
}, "verifyMarketplaceOrder");

// node_modules/uint8array-extras/index.js
var objectToString = Object.prototype.toString;
var uint8ArrayStringified = "[object Uint8Array]";
var arrayBufferStringified = "[object ArrayBuffer]";
function isType(value, typeConstructor, typeStringified) {
  if (!value) {
    return false;
  }
  if (value.constructor === typeConstructor) {
    return true;
  }
  return objectToString.call(value) === typeStringified;
}
__name(isType, "isType");
function isUint8Array(value) {
  return isType(value, Uint8Array, uint8ArrayStringified);
}
__name(isUint8Array, "isUint8Array");
function isArrayBuffer(value) {
  return isType(value, ArrayBuffer, arrayBufferStringified);
}
__name(isArrayBuffer, "isArrayBuffer");
function isUint8ArrayOrArrayBuffer(value) {
  return isUint8Array(value) || isArrayBuffer(value);
}
__name(isUint8ArrayOrArrayBuffer, "isUint8ArrayOrArrayBuffer");
function toUint8ArrayIfArrayBuffer(value) {
  return isArrayBuffer(value) ? new Uint8Array(value) : value;
}
__name(toUint8ArrayIfArrayBuffer, "toUint8ArrayIfArrayBuffer");
function assertUint8ArrayOrArrayBuffer(value) {
  if (!isUint8ArrayOrArrayBuffer(value)) {
    throw new TypeError(`Expected \`Uint8Array\` or \`ArrayBuffer\`, got \`${typeof value}\``);
  }
}
__name(assertUint8ArrayOrArrayBuffer, "assertUint8ArrayOrArrayBuffer");
function toUint8Array(value) {
  if (value instanceof ArrayBuffer) {
    return new Uint8Array(value);
  }
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  throw new TypeError(`Unsupported value, got \`${typeof value}\`.`);
}
__name(toUint8Array, "toUint8Array");
function concatUint8Arrays(arrays, totalLength) {
  if (arrays.length === 0) {
    return new Uint8Array(0);
  }
  totalLength ??= arrays.reduce((accumulator, currentValue) => accumulator + currentValue.byteLength, 0);
  const returnValue = new Uint8Array(totalLength);
  let offset = 0;
  for (let array of arrays) {
    assertUint8ArrayOrArrayBuffer(array);
    array = toUint8ArrayIfArrayBuffer(array);
    returnValue.set(array, offset);
    offset += array.length;
  }
  return returnValue;
}
__name(concatUint8Arrays, "concatUint8Arrays");
var cachedDecoders = {
  utf8: new globalThis.TextDecoder("utf8")
};
function assertString(value) {
  if (typeof value !== "string") {
    throw new TypeError(`Expected \`string\`, got \`${typeof value}\``);
  }
}
__name(assertString, "assertString");
var cachedEncoder = new globalThis.TextEncoder();
function stringToUint8Array(string) {
  assertString(string);
  return cachedEncoder.encode(string);
}
__name(stringToUint8Array, "stringToUint8Array");
function base64ToBase64Url(base64) {
  return base64.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
__name(base64ToBase64Url, "base64ToBase64Url");
function base64UrlToBase64(base64url) {
  const base64 = base64url.replaceAll("-", "+").replaceAll("_", "/");
  const padding = (4 - base64.length % 4) % 4;
  return base64 + "=".repeat(padding);
}
__name(base64UrlToBase64, "base64UrlToBase64");
var MAX_BLOCK_SIZE = 65535;
function uint8ArrayToBase64(array, { urlSafe = false } = {}) {
  assertUint8ArrayOrArrayBuffer(array);
  array = toUint8ArrayIfArrayBuffer(array);
  let base64 = "";
  for (let index = 0; index < array.length; index += MAX_BLOCK_SIZE) {
    const chunk = array.subarray(index, index + MAX_BLOCK_SIZE);
    base64 += globalThis.btoa(String.fromCodePoint.apply(void 0, chunk));
  }
  return urlSafe ? base64ToBase64Url(base64) : base64;
}
__name(uint8ArrayToBase64, "uint8ArrayToBase64");
function base64ToUint8Array(base64String) {
  assertString(base64String);
  return Uint8Array.from(globalThis.atob(base64UrlToBase64(base64String)), (x) => x.codePointAt(0));
}
__name(base64ToUint8Array, "base64ToUint8Array");
var byteToHexLookupTable = Array.from({ length: 256 }, (_, index) => index.toString(16).padStart(2, "0"));

// node_modules/@block65/webcrypto-web-push/dist/lib/utils.js
function encodeRecordSize(size) {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, size);
  return bytes;
}
__name(encodeRecordSize, "encodeRecordSize");
function invariant(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}
__name(invariant, "invariant");

// node_modules/@block65/webcrypto-web-push/dist/lib/client-keys.js
async function deriveClientKeys(sub) {
  const bytes = base64ToUint8Array(sub.keys.p256dh);
  const authSecretBytes = base64ToUint8Array(sub.keys.auth);
  invariant(bytes.byteLength === 65 && bytes[0] === 4, "Subscription p256dh is not an uncompressed P-256 point");
  invariant(authSecretBytes.byteLength === 16, "Subscription auth secret is not 16 bytes");
  return {
    publicKeyBytes: bytes,
    publicKey: await crypto.subtle.importKey("raw", bytes, {
      name: "ECDH",
      namedCurve: "P-256"
    }, false, []),
    authSecretBytes
  };
}
__name(deriveClientKeys, "deriveClientKeys");

// node_modules/@block65/webcrypto-web-push/dist/lib/hkdf.js
function createHMAC(data) {
  const keyPromise = crypto.subtle.importKey("raw", data, {
    name: "HMAC",
    hash: "SHA-256"
  }, false, ["sign"]);
  return {
    hash: /* @__PURE__ */ __name(async (input) => {
      const k = await keyPromise;
      return crypto.subtle.sign("HMAC", k, input);
    }, "hash")
  };
}
__name(createHMAC, "createHMAC");
async function hkdf(salt, ikm) {
  const prkhPromise = createHMAC(salt).hash(ikm).then((prk) => createHMAC(prk));
  return {
    extract: /* @__PURE__ */ __name(async (info, len) => {
      const prkh = await prkhPromise;
      const blocks = await Array.from({ length: Math.ceil(len / 32) }, (_, i) => i).reduce(async (acc, i) => {
        const previous = await acc;
        const hash = await prkh.hash(new Uint8Array([...previous.at(-1) ?? [], ...info, i + 1]));
        return [...previous, new Uint8Array(hash)];
      }, Promise.resolve([]));
      return concatUint8Arrays(blocks).slice(0, len);
    }, "extract")
  };
}
__name(hkdf, "hkdf");

// node_modules/@block65/webcrypto-web-push/dist/lib/info.js
function createKeyInfo(clientPublic, serverPublic) {
  return new Uint8Array([
    ...stringToUint8Array("WebPush: info\0"),
    ...clientPublic,
    ...serverPublic
  ]);
}
__name(createKeyInfo, "createKeyInfo");
function createInfo(type) {
  return stringToUint8Array(`Content-Encoding: ${type}\0`);
}
__name(createInfo, "createInfo");

// node_modules/@block65/webcrypto-web-push/dist/lib/local-keys.js
async function generateLocalKeys() {
  const keyPair = await crypto.subtle.generateKey({
    name: "ECDH",
    namedCurve: "P-256"
  }, false, ["deriveBits"]);
  return {
    privateKey: keyPair.privateKey,
    publicKeyBytes: new Uint8Array(await crypto.subtle.exportKey("raw", keyPair.publicKey))
  };
}
__name(generateLocalKeys, "generateLocalKeys");

// node_modules/@block65/webcrypto-web-push/dist/lib/salt.js
async function getSalt() {
  return crypto.getRandomValues(new Uint8Array(16));
}
__name(getSalt, "getSalt");

// node_modules/@block65/webcrypto-web-push/dist/lib/encrypt.js
var recordSize = 4096;
var headerSize = 21 + 65;
var maxPlaintextSize = recordSize - headerSize - 17;
async function encryptNotification(subscription, plaintext, options = {}) {
  invariant(plaintext.byteLength <= maxPlaintextSize, `Payload is ${plaintext.byteLength} bytes, the maximum is ${maxPlaintextSize}`);
  const clientKeys = await deriveClientKeys(subscription);
  const salt = await getSalt();
  const localKeys = await generateLocalKeys();
  const sharedSecret = await crypto.subtle.deriveBits({
    name: "ECDH",
    public: clientKeys.publicKey
  }, localKeys.privateKey, 256);
  const keyInfo = createKeyInfo(clientKeys.publicKeyBytes, localKeys.publicKeyBytes);
  const cekInfo = createInfo("aes128gcm");
  const nonceInfo = createInfo("nonce");
  const ikmHkdf = await hkdf(clientKeys.authSecretBytes, sharedSecret);
  const ikm = await ikmHkdf.extract(keyInfo, 32);
  const messageHkdf = await hkdf(salt, ikm);
  const cekBytes = await messageHkdf.extract(cekInfo, 16);
  const nonceBytes = await messageHkdf.extract(nonceInfo, 12);
  const cekCryptoKey = await crypto.subtle.importKey("raw", cekBytes, {
    name: "AES-GCM",
    length: 128
  }, false, ["encrypt"]);
  const padTo = options.pad ?? true ? maxPlaintextSize : plaintext.byteLength;
  const padded = new Uint8Array(padTo + 1);
  padded.set(plaintext);
  padded[plaintext.byteLength] = 2;
  const encrypted = await crypto.subtle.encrypt({
    name: "AES-GCM",
    iv: nonceBytes
  }, cekCryptoKey, padded);
  return new Uint8Array([
    ...salt,
    ...encodeRecordSize(recordSize),
    localKeys.publicKeyBytes.byteLength,
    ...localKeys.publicKeyBytes,
    ...new Uint8Array(encrypted)
  ]);
}
__name(encryptNotification, "encryptNotification");

// node_modules/@block65/webcrypto-web-push/dist/lib/base64.js
function encodeBase64Url(value) {
  return uint8ArrayToBase64(toUint8Array(value), { urlSafe: true });
}
__name(encodeBase64Url, "encodeBase64Url");
function objectToBase64Url(obj) {
  return encodeBase64Url(stringToUint8Array(JSON.stringify(obj)));
}
__name(objectToBase64Url, "objectToBase64Url");

// node_modules/@block65/webcrypto-web-push/dist/lib/jwt.js
async function sign(payload, key) {
  const headerStr = objectToBase64Url({
    typ: "JWT",
    alg: "ES256"
  });
  const payloadStr = objectToBase64Url({
    iat: Math.floor(Date.now() / 1e3),
    ...payload
  });
  const dataStr = `${headerStr}.${payloadStr}`;
  const signature = await crypto.subtle.sign({
    name: "ECDSA",
    hash: "SHA-256"
  }, key, stringToUint8Array(dataStr));
  return `${dataStr}.${encodeBase64Url(signature)}`;
}
__name(sign, "sign");

// node_modules/@block65/webcrypto-web-push/dist/lib/vapid.js
async function vapidHeaders(subscription, vapid) {
  invariant(vapid.subject, "Vapid subject is empty");
  invariant(vapid.privateKey, "Vapid private key is empty");
  invariant(vapid.publicKey, "Vapid public key is empty");
  const endpoint = new URL(subscription.endpoint);
  invariant(endpoint.protocol === "https:", `Subscription endpoint is not https: ${endpoint.protocol}`);
  const vapidPublicKeyBytes = base64ToUint8Array(vapid.publicKey);
  const publicKey = await crypto.subtle.importKey("jwk", {
    kty: "EC",
    crv: "P-256",
    x: encodeBase64Url(vapidPublicKeyBytes.slice(1, 33)),
    y: encodeBase64Url(vapidPublicKeyBytes.slice(33, 65)),
    d: vapid.privateKey
  }, {
    name: "ECDSA",
    namedCurve: "P-256"
  }, false, ["sign"]);
  const jwt = await sign({
    aud: endpoint.origin,
    exp: Math.floor(Date.now() / 1e3) + 12 * 60 * 60,
    sub: vapid.subject
  }, publicKey);
  return {
    headers: {
      authorization: `vapid t=${jwt}, k=${vapid.publicKey}`
    }
  };
}
__name(vapidHeaders, "vapidHeaders");

// node_modules/@block65/webcrypto-web-push/dist/lib/payload.js
async function buildPushPayload(message, subscription, vapid) {
  const { headers } = await vapidHeaders(subscription, vapid);
  const body = await encryptNotification(subscription, stringToUint8Array(
    // if its a primitive, convert to string, otherwise stringify
    typeof message.data === "string" || typeof message.data === "number" ? message.data.toString() : JSON.stringify(message.data)
  ));
  return {
    headers: {
      ...headers,
      ttl: (message.options?.ttl || 60).toString(),
      ...message.options?.urgency && {
        urgency: message.options.urgency
      },
      ...message.options?.topic && {
        topic: message.options.topic
      },
      "content-encoding": "aes128gcm",
      "content-length": body.byteLength.toString(),
      "content-type": "application/octet-stream"
    },
    method: "post",
    body
  };
}
__name(buildPushPayload, "buildPushPayload");

// backend/worker.mjs
var FIREBASE_LOOKUP_URL = "https://identitytoolkit.googleapis.com/v1/accounts:lookup";
var FIRESTORE_API_URL = "https://firestore.googleapis.com/v1";
var MERCADO_PAGO_API_URL = "https://api.mercadopago.com";
var PCPE_STUDY_TIME_ZONE = "America/Recife";
var PCPE_STUDY_BLOCK_STARTS = ["08:00", "14:00", "19:00"];
var VAPID_SUBJECT = "https://focoestudo.github.io/";
var cachedGoogleToken;
var googleTokenExpiresAt = 0;
var jsonResponse = /* @__PURE__ */ __name((body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
}), "jsonResponse");
var base64UrlEncode = /* @__PURE__ */ __name((bytes) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}, "base64UrlEncode");
var encodeJson = /* @__PURE__ */ __name((value) => base64UrlEncode(new TextEncoder().encode(JSON.stringify(value))), "encodeJson");
var getCorsHeaders = /* @__PURE__ */ __name((request, env) => {
  const origin = request.headers.get("Origin");
  const allowedOrigins = (env.ALLOWED_ORIGINS || "").split(",").map((value) => value.trim()).filter(Boolean);
  if (!origin || !allowedOrigins.includes(origin)) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}, "getCorsHeaders");
var requireEnv = /* @__PURE__ */ __name((env, names) => {
  const missing = names.filter((name) => !env[name]);
  if (missing.length) throw new Error(`Missing worker configuration: ${missing.join(", ")}`);
}, "requireEnv");
var getGoogleAccessToken = /* @__PURE__ */ __name(async (env) => {
  if (cachedGoogleToken && Date.now() < googleTokenExpiresAt - 6e4) return cachedGoogleToken;
  requireEnv(env, ["GOOGLE_SERVICE_ACCOUNT_EMAIL", "GOOGLE_PRIVATE_KEY"]);
  const issuedAt = Math.floor(Date.now() / 1e3);
  const header = encodeJson({ alg: "RS256", typ: "JWT" });
  const claims = encodeJson({
    iss: env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: "https://oauth2.googleapis.com/token",
    iat: issuedAt,
    exp: issuedAt + 3600
  });
  const unsignedToken = `${header}.${claims}`;
  const pem = env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n");
  const keyContent = pem.replace("-----BEGIN PRIVATE KEY-----", "").replace("-----END PRIVATE KEY-----", "").replace(/\s/g, "");
  const keyBytes = Uint8Array.from(atob(keyContent), (character) => character.charCodeAt(0));
  const signingKey = await crypto.subtle.importKey(
    "pkcs8",
    keyBytes,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    signingKey,
    new TextEncoder().encode(unsignedToken)
  );
  const assertion = `${unsignedToken}.${base64UrlEncode(new Uint8Array(signature))}`;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    })
  });
  if (!response.ok) throw new Error(`Google OAuth token request failed (${response.status}).`);
  const tokenResponse = await response.json();
  if (!tokenResponse.access_token || !Number.isFinite(tokenResponse.expires_in)) {
    throw new Error("Google OAuth returned an invalid access token.");
  }
  cachedGoogleToken = tokenResponse.access_token;
  googleTokenExpiresAt = Date.now() + tokenResponse.expires_in * 1e3;
  return cachedGoogleToken;
}, "getGoogleAccessToken");
var firestoreDocumentUrl = /* @__PURE__ */ __name((env, collection, documentId, projectId = env.FIREBASE_PROJECT_ID) => `${FIRESTORE_API_URL}/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${collection}/${encodeURIComponent(documentId)}`, "firestoreDocumentUrl");
var readDocument = /* @__PURE__ */ __name(async (env, collection, documentId, googleToken, projectId = env.FIREBASE_PROJECT_ID) => {
  const response = await fetch(firestoreDocumentUrl(env, collection, documentId, projectId), {
    headers: { Authorization: `Bearer ${googleToken}` }
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Firestore read failed (${response.status}).`);
  return response.json();
}, "readDocument");
var createDocument = /* @__PURE__ */ __name(async (env, collection, documentId, fields, googleToken, projectId = env.FIREBASE_PROJECT_ID) => {
  const url = `${FIRESTORE_API_URL}/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${collection}?documentId=${encodeURIComponent(documentId)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${googleToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ fields })
  });
  if (!response.ok) throw new Error(`Firestore document creation failed (${response.status}).`);
}, "createDocument");
var updateDocument = /* @__PURE__ */ __name(async (env, collection, documentId, fields, googleToken, projectId = env.FIREBASE_PROJECT_ID) => {
  const url = new URL(firestoreDocumentUrl(env, collection, documentId, projectId));
  for (const field of Object.keys(fields)) url.searchParams.append("updateMask.fieldPaths", field);
  const response = await fetch(url, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${googleToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ fields })
  });
  if (!response.ok) throw new Error(`Firestore document update failed (${response.status}).`);
}, "updateDocument");
var deleteDocument = /* @__PURE__ */ __name(async (env, collection, documentId, googleToken) => {
  const response = await fetch(firestoreDocumentUrl(env, collection, documentId), {
    method: "DELETE",
    headers: { Authorization: `Bearer ${googleToken}` }
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`Firestore document deletion failed (${response.status}).`);
  }
}, "deleteDocument");
var listEnabledPcpeReminderDevices = /* @__PURE__ */ __name(async (env, googleToken) => {
  const url = `${FIRESTORE_API_URL}/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents:runQuery`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${googleToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "devices", allDescendants: true }],
        where: {
          fieldFilter: {
            field: { fieldPath: "enabled" },
            op: "EQUAL",
            value: { booleanValue: true }
          }
        },
        limit: 1e3
      }
    })
  });
  if (!response.ok) throw new Error(`Firestore reminder query failed (${response.status}).`);
  const rows = await response.json();
  return rows.filter((row) => row.document).map((row) => row.document);
}, "listEnabledPcpeReminderDevices");
var mapFields = /* @__PURE__ */ __name((value) => value?.mapValue?.fields || {}, "mapFields");
var stringField = /* @__PURE__ */ __name((value) => typeof value?.stringValue === "string" ? value.stringValue : "", "stringField");
var hasPcpeAccess = /* @__PURE__ */ __name((fields, now) => {
  if (fields.active?.booleanValue !== true) return false;
  const plan = stringField(fields.plan);
  if (!plan || plan === "vitalicio") return true;
  const duration = plan === "semanal" ? 7 * 24 * 60 * 60 * 1e3 : plan === "mensal" ? 30 * 24 * 60 * 60 * 1e3 : null;
  const paidAt = Date.parse(fields.paidAt?.timestampValue || "");
  return duration !== null && Number.isFinite(paidAt) && now < paidAt + duration;
}, "hasPcpeAccess");
var getScheduledPcpeBlock = /* @__PURE__ */ __name((scheduledTime) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: PCPE_STUDY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date(scheduledTime)).map((part) => [part.type, part.value]));
  const time = `${parts.hour}:${parts.minute}`;
  return PCPE_STUDY_BLOCK_STARTS.includes(time) ? { time, date: `${parts.year}-${parts.month}-${parts.day}` } : null;
}, "getScheduledPcpeBlock");
var sendPcpeStudyReminders = /* @__PURE__ */ __name(async (event, env) => {
  requireEnv(env, [
    "FIREBASE_PROJECT_ID",
    "GOOGLE_SERVICE_ACCOUNT_EMAIL",
    "GOOGLE_PRIVATE_KEY",
    "PCPE_PUSH_VAPID_PUBLIC_KEY",
    "PCPE_PUSH_VAPID_PRIVATE_KEY"
  ]);
  const scheduled = getScheduledPcpeBlock(event.scheduledTime || Date.now());
  if (!scheduled) {
    console.error("O hor\xE1rio acionado n\xE3o corresponde a um bloco PCPE configurado.", event.cron);
    return;
  }
  const googleToken = await getGoogleAccessToken(env);
  const devices = await listEnabledPcpeReminderDevices(env, googleToken);
  const deliveryKey = `${scheduled.date}:${scheduled.time}`;
  const now = Date.now();
  let sent = 0;
  let failed = 0;
  let expired = 0;
  for (const document of devices) {
    const documentPath = (document.name || "").split("/documents/")[1] || "";
    const pathParts = documentPath.split("/");
    if (pathParts.length !== 4 || pathParts[0] !== "pcpeStudyReminders" || pathParts[2] !== "devices") continue;
    const [, uid, , deviceId] = pathParts;
    const fields = document.fields || {};
    const subscriptionFields = mapFields(fields.subscription);
    const keyFields = mapFields(subscriptionFields.keys);
    const endpoint = stringField(subscriptionFields.endpoint);
    const subscription = {
      endpoint,
      expirationTime: subscriptionFields.expirationTime?.integerValue ? Number(subscriptionFields.expirationTime.integerValue) : null,
      keys: {
        auth: stringField(keyFields.auth),
        p256dh: stringField(keyFields.p256dh)
      }
    };
    const times = (fields.times?.arrayValue?.values || []).map(stringField);
    if (stringField(fields.uid) !== uid || stringField(fields.timeZone) !== PCPE_STUDY_TIME_ZONE || !times.includes(scheduled.time) || !endpoint.startsWith("https://") || !subscription.keys.auth || !subscription.keys.p256dh) continue;
    try {
      const accessDocument = await readDocument(env, "accessPcpe", uid, googleToken);
      if (!accessDocument || !hasPcpeAccess(accessDocument.fields || {}, now)) continue;
      const deliveryCollection = `pcpeStudyReminders/${uid}/deliveryState`;
      const previousDelivery = await readDocument(env, deliveryCollection, deviceId, googleToken);
      if (stringField(previousDelivery?.fields?.lastSentKey) === deliveryKey) continue;
      const blockNumber = PCPE_STUDY_BLOCK_STARTS.indexOf(scheduled.time) + 1;
      const startHour = Number(scheduled.time.slice(0, 2));
      const endTime = `${String((startHour + 2) % 24).padStart(2, "0")}:${scheduled.time.slice(3)}`;
      const payload = await buildPushPayload({
        data: JSON.stringify({
          title: `Hora de estudar \xB7 Bloco ${blockNumber}`,
          body: `Seu bloco come\xE7a agora: ${scheduled.time}\u2013${endTime} \xB7 80 min de teoria + 40 min de quest\xF5es.`,
          url: "https://focoestudo.github.io/Plataforma-PMPE/pcpe/index.html#missionsSection",
          tag: `pcpe-estudo-${deliveryKey}`
        }),
        options: { ttl: 3600, urgency: "high" }
      }, subscription, {
        subject: VAPID_SUBJECT,
        publicKey: env.PCPE_PUSH_VAPID_PUBLIC_KEY,
        privateKey: env.PCPE_PUSH_VAPID_PRIVATE_KEY
      });
      const pushResponse = await fetch(endpoint, payload);
      if (pushResponse.status === 404 || pushResponse.status === 410) {
        await deleteDocument(env, `pcpeStudyReminders/${uid}/devices`, deviceId, googleToken);
        await deleteDocument(env, deliveryCollection, deviceId, googleToken);
        expired++;
        continue;
      }
      if (!pushResponse.ok) throw new Error(`Push service returned ${pushResponse.status}.`);
      await updateDocument(env, deliveryCollection, deviceId, {
        lastSentKey: { stringValue: deliveryKey },
        lastSentAt: { timestampValue: (/* @__PURE__ */ new Date()).toISOString() }
      }, googleToken);
      sent++;
    } catch (error) {
      console.error("N\xE3o foi poss\xEDvel enviar um lembrete PCPE.", {
        uid,
        status: error.status || null,
        message: error.message
      });
      failed++;
    }
  }
  console.info("Lembretes PCPE processados.", { time: scheduled.time, sent, failed, expired });
}, "sendPcpeStudyReminders");
var verifyFirebaseIdToken = /* @__PURE__ */ __name(async (request, env, webApiKey = env.FIREBASE_WEB_API_KEY) => {
  const authorization = request.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer ([\w.-]+)$/);
  if (!match || !webApiKey) return null;
  const response = await fetch(`${FIREBASE_LOOKUP_URL}?key=${encodeURIComponent(webApiKey)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken: match[1] })
  });
  if (!response.ok) return null;
  const result = await response.json();
  const user = result.users?.[0];
  return user?.localId ? { uid: user.localId, email: user.email } : null;
}, "verifyFirebaseIdToken");
var getWebhookSignature = /* @__PURE__ */ __name(async (request, dataId, secret) => {
  const signatureHeader = request.headers.get("x-signature") || "";
  const requestId = request.headers.get("x-request-id") || "";
  const fields = Object.fromEntries(signatureHeader.split(",").map((part) => {
    const [key, ...valueParts] = part.trim().split("=");
    return [key, valueParts.join("=")];
  }));
  if (!fields.ts || !fields.v1 || !requestId) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${fields.ts};`;
  const signingKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", signingKey, new TextEncoder().encode(manifest));
  const expected = Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
  if (!/^[a-f\d]{64}$/i.test(fields.v1) || fields.v1.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= expected.charCodeAt(index) ^ fields.v1.toLowerCase().charCodeAt(index);
  }
  return difference === 0;
}, "getWebhookSignature");
var getMercadoPagoResource = /* @__PURE__ */ __name(async (path, accessToken) => {
  const response = await fetch(`${MERCADO_PAGO_API_URL}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!response.ok) throw new Error(`Mercado Pago resource lookup failed (${response.status}).`);
  return response.json();
}, "getMercadoPagoResource");
var createProductCheckout = /* @__PURE__ */ __name(async (request, env, corsHeaders) => {
  requireEnv(env, [
    "FIREBASE_PROJECT_ID",
    "FIREBASE_WEB_API_KEY",
    "APP_BASE_URL",
    "MP_MODE",
    "MP_ACCESS_TOKEN",
    "GOOGLE_SERVICE_ACCOUNT_EMAIL",
    "GOOGLE_PRIVATE_KEY"
  ]);
  if (!["test", "production"].includes(env.MP_MODE)) {
    throw new Error("MP_MODE must be set to test or production.");
  }
  let checkoutRequest;
  try {
    checkoutRequest = await request.json();
  } catch {
    return jsonResponse({ error: "Solicita\xE7\xE3o de checkout inv\xE1lida." }, 400, corsHeaders);
  }
  const product = getProduct(checkoutRequest?.concurso, checkoutRequest?.plan);
  if (!product) {
    return jsonResponse({ error: "Selecione um concurso e um plano v\xE1lidos." }, 400, corsHeaders);
  }
  const user = await verifyFirebaseIdToken(request, env);
  if (!user) return jsonResponse({ error: "Sess\xE3o inv\xE1lida. Entre novamente na plataforma." }, 401, corsHeaders);
  const googleToken = await getGoogleAccessToken(env);
  const accessDocument = await readDocument(env, product.accessCollection, user.uid, googleToken);
  const access = accessDocument?.fields || {};
  const existingPlan = access.plan?.stringValue;
  const paidAt = Date.parse(access.paidAt?.timestampValue || "");
  const durationMs = existingPlan === "semanal" ? 7 * 24 * 60 * 60 * 1e3 : existingPlan === "mensal" ? 30 * 24 * 60 * 60 * 1e3 : null;
  const hasCurrentAccess = access.active?.booleanValue === true && (existingPlan === "vitalicio" || !existingPlan || !["semanal", "mensal"].includes(existingPlan) || !Number.isFinite(paidAt) || Date.now() < paidAt + durationMs);
  if (hasCurrentAccess) {
    return jsonResponse({ error: "Esta conta j\xE1 possui acesso liberado para este concurso." }, 409, corsHeaders);
  }
  if (typeof user.email !== "string" || !user.email) {
    return jsonResponse({ error: "A conta precisa ter um email para iniciar o pagamento." }, 400, corsHeaders);
  }
  const appBaseUrl = new URL(env.APP_BASE_URL);
  const allowedOrigins = (env.ALLOWED_ORIGINS || "").split(",").map((value) => value.trim());
  const isLocalDevOrigin = appBaseUrl.protocol === "http:" && ["localhost", "127.0.0.1"].includes(appBaseUrl.hostname);
  if (!isLocalDevOrigin && appBaseUrl.protocol !== "https:" || !allowedOrigins.includes(appBaseUrl.origin) || appBaseUrl.username || appBaseUrl.password || appBaseUrl.search || appBaseUrl.hash) {
    throw new Error("APP_BASE_URL must be an allowed HTTPS origin.");
  }
  const orderId = crypto.randomUUID();
  await createDocument(env, "paymentOrders", orderId, {
    uid: { stringValue: user.uid },
    concurso: { stringValue: product.concurso },
    plan: { stringValue: product.plan },
    amount: { doubleValue: product.amount },
    currency: { stringValue: "BRL" },
    status: { stringValue: "creating" },
    createdAt: { timestampValue: (/* @__PURE__ */ new Date()).toISOString() }
  }, googleToken);
  const target = `${appBaseUrl.href.replace(/\/+$/, "")}${product.returnPath}`;
  const orderPayload = {
    type: "online",
    processing_mode: "manual",
    capture_mode: "automatic_async",
    total_amount: product.amount.toFixed(2),
    external_reference: orderId,
    description: product.title,
    payer: { email: user.email },
    items: [{
      external_code: product.id,
      title: product.title,
      quantity: 1,
      unit_price: product.amount.toFixed(2)
    }],
    config: {
      statement_descriptor: "OPERACAO PMPE",
      online: {
        success_url: `${target}?payment=success`,
        pending_url: `${target}?payment=pending`,
        failure_url: `${target}?payment=failure`,
        auto_return: "approved"
      },
      payment_method: {
        max_installments: product.plan === "vitalicio" ? 12 : 1
      }
    }
  };
  let response;
  try {
    response = await fetch(`${MERCADO_PAGO_API_URL}/v1/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": orderId
      },
      body: JSON.stringify(orderPayload)
    });
  } catch (error) {
    console.error("Mercado Pago checkout request failed.", error);
    await updateDocument(env, "paymentOrders", orderId, {
      status: { stringValue: "creation_failed" }
    }, googleToken);
    return jsonResponse({ error: "N\xE3o foi poss\xEDvel preparar o checkout. Tente novamente." }, 502, corsHeaders);
  }
  if (!response.ok) {
    console.error("Mercado Pago checkout creation failed.", response.status);
    await updateDocument(env, "paymentOrders", orderId, {
      status: { stringValue: "creation_failed" }
    }, googleToken);
    return jsonResponse({ error: "N\xE3o foi poss\xEDvel preparar o checkout. Tente novamente." }, 502, corsHeaders);
  }
  const marketplaceOrder = await response.json();
  const checkoutUrl = marketplaceOrder.checkout_url;
  if (!marketplaceOrder.id || typeof checkoutUrl !== "string") {
    throw new Error("Mercado Pago did not return the checkout URL for the configured environment.");
  }
  const parsedCheckoutUrl = new URL(checkoutUrl);
  if (parsedCheckoutUrl.protocol !== "https:" || parsedCheckoutUrl.hostname !== "mercadopago.com.br" && !parsedCheckoutUrl.hostname.endsWith(".mercadopago.com.br")) {
    throw new Error("Mercado Pago returned an unexpected checkout host.");
  }
  await updateDocument(env, "paymentOrders", orderId, {
    providerOrderId: { stringValue: String(marketplaceOrder.id) },
    status: { stringValue: "pending" }
  }, googleToken);
  return jsonResponse({ checkoutUrl }, 200, corsHeaders);
}, "createProductCheckout");
var createStoreCheckout = /* @__PURE__ */ __name(async (request, env, corsHeaders) => {
  requireEnv(env, [
    "STORE_FIREBASE_PROJECT_ID",
    "STORE_FIREBASE_WEB_API_KEY",
    "GOOGLE_SERVICE_ACCOUNT_EMAIL",
    "GOOGLE_PRIVATE_KEY"
  ]);
  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_STORE_CHECKOUT_BYTES) {
    return jsonResponse({ error: "O pedido excede o limite técnico de tamanho. Reduza as observações e tente novamente." }, 413, corsHeaders);
  }
  let requestBody;
  try {
    const reader = request.body?.getReader();
    if (!reader) return jsonResponse({ error: "Solicita\xE7\xE3o de checkout inv\xE1lida." }, 400, corsHeaders);
    const chunks = [];
    let byteLength = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      byteLength += value.byteLength;
      if (byteLength > MAX_STORE_CHECKOUT_BYTES) {
        await reader.cancel();
        return jsonResponse({ error: "O pedido excede o limite técnico de tamanho. Reduza as observações e tente novamente." }, 413, corsHeaders);
      }
      chunks.push(value);
    }
    const bodyBytes = new Uint8Array(byteLength);
    let offset = 0;
    for (const chunk of chunks) {
      bodyBytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    requestBody = new TextDecoder("utf-8", { fatal: true }).decode(bodyBytes);
  } catch {
    return jsonResponse({ error: "Solicita\xE7\xE3o de checkout inv\xE1lida." }, 400, corsHeaders);
  }
  let checkoutRequest;
  try {
    checkoutRequest = JSON.parse(requestBody);
  } catch {
    return jsonResponse({ error: "Solicita\xE7\xE3o de checkout inv\xE1lida." }, 400, corsHeaders);
  }
  const requestId = checkoutRequest?.requestId;
  if (typeof requestId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
    return jsonResponse({ error: "Identificador do checkout inv\xE1lido." }, 400, corsHeaders);
  }
  const user = await verifyFirebaseIdToken(request, env, env.STORE_FIREBASE_WEB_API_KEY);
  if (!user) return jsonResponse({ error: "Sess\xE3o inv\xE1lida. Atualize a p\xE1gina e tente novamente." }, 401, corsHeaders);
  const customer = typeof checkoutRequest.customer === "string" ? checkoutRequest.customer.trim() : "";
  const rawPhone = typeof checkoutRequest.rawPhone === "string" ? checkoutRequest.rawPhone.trim() : "";
  const phone = rawPhone.replace(/\D/g, "");
  const mode = checkoutRequest.mode;
  const paymentOption = checkoutRequest.paymentOption === void 0 ? "online" : checkoutRequest.paymentOption;
  const paysAtDelivery = paymentOption === "delivery";
  const paymentMethod = paysAtDelivery ? "Pagar na entrega" : "Mercado Pago";
  const address = mode === "delivery" ? typeof checkoutRequest.address === "string" ? checkoutRequest.address.trim() : "" : "Retirar no Balc\xE3o";
  const coords = checkoutRequest.coords;
  if (!["online", "delivery"].includes(paymentOption)) {
    return jsonResponse({ error: "Escolha uma forma de pagamento v\xE1lida." }, 400, corsHeaders);
  }
  if (paysAtDelivery && mode !== "delivery") {
    return jsonResponse({ error: "O pagamento ao receber s\xF3 est\xE1 dispon\xEDvel para pedidos com entrega." }, 400, corsHeaders);
  }
  if (!customer || customer.length > 100 || rawPhone.length < 10 || rawPhone.length > 30 || phone.length < 10 || phone.length > 13 || !["delivery", "pickup"].includes(mode) || mode === "delivery" && (!address || address.length > 300 || !coords || !Number.isFinite(coords.lat) || coords.lat < -90 || coords.lat > 90 || !Number.isFinite(coords.lng) || coords.lng < -180 || coords.lng > 180) || mode === "pickup" && coords !== null) {
    return jsonResponse({ error: "Confira nome, WhatsApp e endere\xE7o do pedido." }, 400, corsHeaders);
  }
  const googleToken = await getGoogleAccessToken(env);
  const invoice = await buildStoreInvoice(checkoutRequest.items, mode, env, googleToken);
  if (!invoice) {
    return jsonResponse({ error: "O carrinho cont\xE9m itens ou adicionais inv\xE1lidos. Revise seu pedido." }, 400, corsHeaders);
  }
  let appBaseUrl;
  if (!paysAtDelivery) {
    requireEnv(env, ["STORE_APP_BASE_URL", "MP_MODE", "MP_ACCESS_TOKEN"]);
    if (!["test", "production"].includes(env.MP_MODE)) {
      throw new Error("MP_MODE must be set to test or production.");
    }
    appBaseUrl = new URL(env.STORE_APP_BASE_URL);
    const allowedOrigins = (env.ALLOWED_ORIGINS || "").split(",").map((value) => value.trim());
    if (appBaseUrl.protocol !== "https:" || !allowedOrigins.includes(appBaseUrl.origin) || appBaseUrl.username || appBaseUrl.password || appBaseUrl.search || appBaseUrl.hash) {
      throw new Error("STORE_APP_BASE_URL must be an allowed HTTPS URL.");
    }
  }
  const orderId = `store_${requestId.replace(/-/g, "").toLowerCase()}`;
  const existing = await readDocument(
    env,
    "orders",
    orderId,
    googleToken,
    env.STORE_FIREBASE_PROJECT_ID
  );
  if (existing) {
    const fields = existing.fields || {};
    if (fields.customerUid?.stringValue !== user.uid) {
      return jsonResponse({ error: "Este checkout n\xE3o pertence a esta sess\xE3o." }, 409, corsHeaders);
    }
    if (fields.paymentMethod?.stringValue !== paymentMethod) {
      return jsonResponse({ error: "Este pedido j\xE1 foi iniciado com outra forma de pagamento." }, 409, corsHeaders);
    }
    if (paysAtDelivery && ["novo", "preparo", "pronto", "em_entrega", "entregue"].includes(fields.status?.stringValue) && ["pagar_na_entrega", "confirmado"].includes(fields.paymentStatus?.stringValue)) {
      return jsonResponse({
        orderId,
        total: Number(fields.total?.doubleValue || 0),
        paymentRequired: false,
        paymentMethod
      }, 200, corsHeaders);
    }
    const checkoutUrl2 = fields.checkoutUrl?.stringValue;
    if (fields.status?.stringValue === "pagamento_pendente" && typeof checkoutUrl2 === "string" && fields.providerOrderId?.stringValue) {
      return jsonResponse({
        checkoutUrl: checkoutUrl2,
        orderId,
        total: Number(fields.total?.doubleValue || 0),
        paymentRequired: true,
        paymentMethod
      }, 200, corsHeaders);
    }
    return jsonResponse({ error: "Este pedido j\xE1 est\xE1 sendo processado. Aguarde e tente novamente." }, 409, corsHeaders);
  }
  const now = /* @__PURE__ */ new Date();
  const nowIso = now.toISOString();
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const orderFields = {
    id: { stringValue: orderId },
    customerUid: { stringValue: user.uid },
    customer: { stringValue: customer },
    phone: { stringValue: phone },
    rawPhone: { stringValue: rawPhone.slice(0, 30) },
    mode: { stringValue: mode },
    address: { stringValue: address },
    coords: mode === "delivery" ? {
      mapValue: {
        fields: {
          lat: { doubleValue: coords.lat },
          lng: { doubleValue: coords.lng }
        }
      }
    } : { nullValue: null },
    itemsText: { stringValue: invoice.itemsText },
    deliveryFee: { doubleValue: invoice.deliveryFee },
    total: { doubleValue: invoice.total },
    currency: { stringValue: "BRL" },
    paymentMethod: { stringValue: paymentMethod },
    paymentStatus: { stringValue: paysAtDelivery ? "pagar_na_entrega" : "aguardando_pagamento" },
    payment: {
      stringValue: paysAtDelivery ? "Pagamento ao receber" : "Mercado Pago (Aguardando confirma\xE7\xE3o)"
    },
    status: { stringValue: paysAtDelivery ? "novo" : "pagamento_pendente" },
    time: { stringValue: time },
    createdAt: { timestampValue: nowIso },
    checkoutItemsJson: { stringValue: JSON.stringify(invoice.checkoutItems) }
  };
  try {
    await createDocument(
      env,
      "orders",
      orderId,
      orderFields,
      googleToken,
      env.STORE_FIREBASE_PROJECT_ID
    );
  } catch (error) {
    const racedOrder = await readDocument(
      env,
      "orders",
      orderId,
      googleToken,
      env.STORE_FIREBASE_PROJECT_ID
    );
    const racedFields = racedOrder?.fields || {};
    if (racedFields.customerUid?.stringValue === user.uid && racedFields.paymentMethod?.stringValue === paymentMethod && paysAtDelivery && ["novo", "preparo", "pronto", "em_entrega", "entregue"].includes(racedFields.status?.stringValue) && ["pagar_na_entrega", "confirmado"].includes(racedFields.paymentStatus?.stringValue)) {
      return jsonResponse({
        orderId,
        total: Number(racedFields.total?.doubleValue || 0),
        paymentRequired: false,
        paymentMethod
      }, 200, corsHeaders);
    }
    if (racedFields.customerUid?.stringValue === user.uid && racedFields.paymentMethod?.stringValue === paymentMethod && racedFields.status?.stringValue === "pagamento_pendente" && racedFields.checkoutUrl?.stringValue && racedFields.providerOrderId?.stringValue) {
      return jsonResponse({
        checkoutUrl: racedFields.checkoutUrl.stringValue,
        orderId,
        total: Number(racedFields.total?.doubleValue || 0),
        paymentRequired: true,
        paymentMethod
      }, 200, corsHeaders);
    }
    throw error;
  }
  if (paysAtDelivery) {
    return jsonResponse({
      orderId,
      total: invoice.total,
      paymentRequired: false,
      paymentMethod
    }, 200, corsHeaders);
  }
  const appTarget = appBaseUrl.href.replace(/\/+$/, "");
  const returnUrl = /* @__PURE__ */ __name((status) => `${appTarget}/?payment=${status}&order_id=${encodeURIComponent(orderId)}`, "returnUrl");
  const orderPayload = {
    type: "online",
    processing_mode: "manual",
    capture_mode: "automatic_async",
    total_amount: invoice.total.toFixed(2),
    external_reference: orderId,
    description: `Pedido Esta\xE7\xE3o do A\xE7a\xED #${orderId.slice(-6).toUpperCase()}`,
    items: invoice.checkoutItems.map((item) => ({
      ...item,
      unit_price: item.unit_price.toFixed(2)
    })),
    config: {
      statement_descriptor: "ESTACAO DO ACAI",
      online: {
        success_url: returnUrl("success"),
        pending_url: returnUrl("pending"),
        failure_url: returnUrl("failure"),
        auto_return: "approved"
      },
      payment_method: { max_installments: 1 }
    }
  };
  let response;
  try {
    response = await fetch(`${MERCADO_PAGO_API_URL}/v1/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.MP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": orderId
      },
      body: JSON.stringify(orderPayload)
    });
  } catch (error) {
    console.error("Mercado Pago store checkout request failed.", error);
    await updateDocument(env, "orders", orderId, {
      status: { stringValue: "pagamento_falhou" },
      paymentStatus: { stringValue: "falhou" }
    }, googleToken, env.STORE_FIREBASE_PROJECT_ID);
    return jsonResponse({ error: "N\xE3o foi poss\xEDvel iniciar o pagamento. Tente novamente." }, 502, corsHeaders);
  }
  if (!response.ok) {
    console.error("Mercado Pago store checkout creation failed.", response.status);
    await updateDocument(env, "orders", orderId, {
      status: { stringValue: "pagamento_falhou" },
      paymentStatus: { stringValue: "falhou" }
    }, googleToken, env.STORE_FIREBASE_PROJECT_ID);
    return jsonResponse({ error: "N\xE3o foi poss\xEDvel iniciar o pagamento. Tente novamente." }, 502, corsHeaders);
  }
  const marketplaceOrder = await response.json();
  const checkoutUrl = marketplaceOrder.checkout_url;
  if (!marketplaceOrder.id || typeof checkoutUrl !== "string") {
    throw new Error("Mercado Pago did not return a checkout URL for the store order.");
  }
  const parsedCheckoutUrl = new URL(checkoutUrl);
  if (parsedCheckoutUrl.protocol !== "https:" || parsedCheckoutUrl.hostname !== "mercadopago.com.br" && !parsedCheckoutUrl.hostname.endsWith(".mercadopago.com.br")) {
    throw new Error("Mercado Pago returned an unexpected store checkout host.");
  }
  await updateDocument(env, "orders", orderId, {
    providerOrderId: { stringValue: String(marketplaceOrder.id) },
    checkoutUrl: { stringValue: checkoutUrl }
  }, googleToken, env.STORE_FIREBASE_PROJECT_ID);
  return jsonResponse({
    checkoutUrl,
    orderId,
    total: invoice.total,
    paymentRequired: true,
    paymentMethod
  }, 200, corsHeaders);
}, "createStoreCheckout");
var processStoreMarketplaceOrder = /* @__PURE__ */ __name(async (env, marketplaceOrder) => {
  requireEnv(env, ["STORE_FIREBASE_PROJECT_ID", "GOOGLE_SERVICE_ACCOUNT_EMAIL", "GOOGLE_PRIVATE_KEY"]);
  const orderId = marketplaceOrder.external_reference;
  if (typeof orderId !== "string" || !/^store_[0-9a-f]{32}$/i.test(orderId)) {
    return jsonResponse({ received: true });
  }
  const googleToken = await getGoogleAccessToken(env);
  const orderDocument = await readDocument(
    env,
    "orders",
    orderId,
    googleToken,
    env.STORE_FIREBASE_PROJECT_ID
  );
  if (!orderDocument) {
    console.error("Mercado Pago store order has no matching Firestore order.");
    return jsonResponse({ received: true });
  }
  const fields = orderDocument.fields || {};
  const order = {
    id: orderId,
    customerUid: fields.customerUid?.stringValue,
    total: fields.total?.doubleValue,
    currency: fields.currency?.stringValue,
    providerOrderId: fields.providerOrderId?.stringValue,
    checkoutItemsJson: fields.checkoutItemsJson?.stringValue
  };
  if (!verifyStoreMarketplaceOrder(order, marketplaceOrder)) {
    console.error("Mercado Pago store order did not match the stored order.");
    return jsonResponse({ received: true });
  }
  const payments = marketplaceOrder.transactions?.payments || [];
  const paidPayment = payments.find(
    (payment) => payment.status === "processed" && payment.status_detail === "accredited"
  );
  const hasRefund = marketplaceOrder.status === "refunded" || marketplaceOrder.status_detail === "partially_refunded" || marketplaceOrder.transactions?.refunds?.some((refund) => refund.status === "processed");
  const hasChargeback = (marketplaceOrder.transactions?.chargebacks || []).length > 0;
  const paymentId = paidPayment?.id || payments.find((payment) => payment.id)?.id;
  const providerFields = {
    providerOrderId: { stringValue: String(marketplaceOrder.id) }
  };
  if (hasRefund || hasChargeback) {
    await updateDocument(env, "orders", orderId, {
      ...providerFields,
      status: { stringValue: hasChargeback ? "pagamento_contestado" : "pagamento_estornado" },
      paymentStatus: { stringValue: hasChargeback ? "contestado" : "estornado" },
      payment: {
        stringValue: hasChargeback ? "Mercado Pago (pagamento contestado)" : "Mercado Pago (pagamento estornado)"
      },
      updatedAt: { timestampValue: (/* @__PURE__ */ new Date()).toISOString() }
    }, googleToken, env.STORE_FIREBASE_PROJECT_ID);
    return jsonResponse({ received: true, orderRevoked: true });
  }
  if (marketplaceOrder.status === "processed" && paidPayment) {
    const paidAt = Date.parse(
      paidPayment.date_approved || marketplaceOrder.last_updated_date || ""
    );
    if (!Number.isFinite(paidAt) || !paymentId) {
      throw new Error("Approved store payment has no valid id or timestamp.");
    }
    await updateDocument(env, "orders", orderId, {
      ...providerFields,
      status: { stringValue: "novo" },
      paymentStatus: { stringValue: "confirmado" },
      payment: { stringValue: "Mercado Pago (pagamento confirmado)" },
      providerPaymentId: { stringValue: String(paymentId) },
      paidAt: { timestampValue: new Date(paidAt).toISOString() },
      updatedAt: { timestampValue: (/* @__PURE__ */ new Date()).toISOString() }
    }, googleToken, env.STORE_FIREBASE_PROJECT_ID);
    return jsonResponse({ received: true, orderReleased: true });
  }
  const rejected = marketplaceOrder.status === "failed" || marketplaceOrder.status === "cancelled" || marketplaceOrder.status === "canceled" || payments.some((payment) => payment.status === "rejected");
  await updateDocument(env, "orders", orderId, {
    ...providerFields,
    status: { stringValue: rejected ? "pagamento_falhou" : "pagamento_pendente" },
    paymentStatus: { stringValue: rejected ? "falhou" : "aguardando_pagamento" },
    payment: {
      stringValue: rejected ? "Mercado Pago (pagamento n\xE3o aprovado)" : "Mercado Pago (aguardando confirma\xE7\xE3o)"
    },
    updatedAt: { timestampValue: (/* @__PURE__ */ new Date()).toISOString() }
  }, googleToken, env.STORE_FIREBASE_PROJECT_ID);
  return jsonResponse({ received: true });
}, "processStoreMarketplaceOrder");
var processProductWebhook = /* @__PURE__ */ __name(async (request, env) => {
  requireEnv(env, ["MP_ACCESS_TOKEN", "MP_WEBHOOK_SECRET", "FIREBASE_PROJECT_ID", "GOOGLE_SERVICE_ACCOUNT_EMAIL", "GOOGLE_PRIVATE_KEY"]);
  const url = new URL(request.url);
  const rawBody = await request.text();
  if (rawBody.length > 32768) return jsonResponse({ error: "Payload too large." }, 413);
  let payload;
  try {
    payload = rawBody ? JSON.parse(rawBody) : {};
  } catch (error) {
    console.error("Mercado Pago webhook sent invalid JSON.", error);
    return jsonResponse({ error: "Invalid JSON." }, 400);
  }
  const dataId = url.searchParams.get("data.id") || payload.data?.id?.toString();
  if (!dataId || !/^[A-Za-z0-9_-]{1,128}$/.test(dataId)) {
    return jsonResponse({ error: "Missing order id." }, 400);
  }
  if (!await getWebhookSignature(request, dataId, env.MP_WEBHOOK_SECRET)) {
    return jsonResponse({ error: "Invalid signature." }, 401);
  }
  const eventType = url.searchParams.get("type") || url.searchParams.get("topic") || payload.type || payload.action?.split(".")[0];
  if (!["order", "orders", "orders_v2"].includes(eventType)) return jsonResponse({ received: true });
  const marketplaceOrder = await getMercadoPagoResource(
    `/v1/orders/${encodeURIComponent(dataId)}`,
    env.MP_ACCESS_TOKEN
  );
  if (String(marketplaceOrder.id) !== dataId) return jsonResponse({ received: true });
  if (typeof marketplaceOrder.external_reference === "string" && marketplaceOrder.external_reference.startsWith("store_")) {
    return processStoreMarketplaceOrder(env, marketplaceOrder);
  }
  const orderId = marketplaceOrder.external_reference;
  const googleToken = await getGoogleAccessToken(env);
  const orderDocument = orderId ? await readDocument(env, "paymentOrders", orderId, googleToken) : null;
  const fields = orderDocument?.fields || {};
  const order = orderDocument ? {
    id: orderId,
    uid: fields.uid?.stringValue,
    concurso: fields.concurso?.stringValue,
    plan: fields.plan?.stringValue,
    amount: fields.amount?.doubleValue,
    currency: fields.currency?.stringValue,
    providerOrderId: fields.providerOrderId?.stringValue,
    paidAt: fields.paidAt?.timestampValue
  } : null;
  const product = order && getProduct(order.concurso, order.plan);
  if (!product || !verifyMarketplaceOrder(order, marketplaceOrder)) {
    console.error("Mercado Pago order did not match a stored order.");
    return jsonResponse({ received: true });
  }
  const payments = marketplaceOrder.transactions?.payments || [];
  const paidPayment = payments.find((payment) => payment.status === "processed" && payment.status_detail === "accredited");
  const hasRefund = marketplaceOrder.status === "refunded" || marketplaceOrder.status_detail === "partially_refunded" || marketplaceOrder.transactions?.refunds?.some((refund) => refund.status === "processed");
  const hasChargeback = (marketplaceOrder.transactions?.chargebacks || []).length > 0;
  const paymentId = paidPayment?.id || payments.find((payment) => payment.id)?.id;
  if (marketplaceOrder.status === "processed" && paidPayment && !hasRefund && !hasChargeback) {
    const paidAt = Date.parse(paidPayment.date_approved || order.paidAt || marketplaceOrder.last_updated_date || "");
    if (!Number.isFinite(paidAt)) throw new Error("Approved payment has no valid timestamp.");
    const paidAtIso = new Date(paidAt).toISOString();
    const expiresAt = product.durationMs === null ? null : new Date(paidAt + product.durationMs).toISOString();
    await updateDocument(env, product.accessCollection, order.uid, {
      active: { booleanValue: true },
      provider: { stringValue: "mercadopago" },
      paymentId: { stringValue: String(paymentId) },
      amount: { doubleValue: product.amount },
      currency: { stringValue: "BRL" },
      plan: { stringValue: order.plan },
      paidAt: { timestampValue: paidAtIso },
      expiresAt: expiresAt ? { timestampValue: expiresAt } : { nullValue: null }
    }, googleToken);
    await updateDocument(env, "paymentOrders", order.id, {
      status: { stringValue: marketplaceOrder.status },
      providerOrderId: { stringValue: String(marketplaceOrder.id) },
      providerPaymentId: { stringValue: String(paymentId) },
      paidAt: { timestampValue: paidAtIso },
      expiresAt: expiresAt ? { timestampValue: expiresAt } : { nullValue: null }
    }, googleToken);
    return jsonResponse({ received: true, accessGranted: true });
  }
  if (hasRefund || hasChargeback) {
    const accessDocument = await readDocument(env, product.accessCollection, order.uid, googleToken);
    if (accessDocument?.fields?.active?.booleanValue === true && accessDocument.fields.paymentId?.stringValue === String(paymentId)) {
      await updateDocument(env, product.accessCollection, order.uid, {
        active: { booleanValue: false },
        paymentStatus: { stringValue: hasChargeback ? "charged_back" : "refunded" },
        revokedAt: { timestampValue: (/* @__PURE__ */ new Date()).toISOString() }
      }, googleToken);
    }
    await updateDocument(env, "paymentOrders", order.id, {
      status: { stringValue: hasChargeback ? "charged_back" : "refunded" },
      updatedAt: { timestampValue: (/* @__PURE__ */ new Date()).toISOString() }
    }, googleToken);
    return jsonResponse({ received: true, accessRevoked: true });
  }
  await updateDocument(env, "paymentOrders", order.id, {
    status: { stringValue: String(marketplaceOrder.status || "pending") },
    updatedAt: { timestampValue: (/* @__PURE__ */ new Date()).toISOString() }
  }, googleToken);
  return jsonResponse({ received: true });
}, "processProductWebhook");
var worker_default = {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(sendPcpeStudyReminders(event, env));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") {
      return jsonResponse({ status: "ok" });
    }
    if (url.pathname === "/webhook") {
      if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);
      try {
        return await processProductWebhook(request, env);
      } catch (error) {
        console.error("Mercado Pago webhook processing failed.", error);
        return jsonResponse({ error: "Webhook processing failed." }, 500);
      }
    }
    const corsHeaders = getCorsHeaders(request, env);
    if (request.method === "OPTIONS") {
      return corsHeaders ? new Response(null, { status: 204, headers: corsHeaders }) : jsonResponse({ error: "Origin not allowed." }, 403);
    }
    if (url.pathname === "/checkout" && request.method === "POST") {
      if (!corsHeaders) return jsonResponse({ error: "Origin not allowed." }, 403);
      try {
        return await createProductCheckout(request, env, corsHeaders);
      } catch (error) {
        console.error("Mercado Pago checkout request failed.", error);
        return jsonResponse({ error: "N\xE3o foi poss\xEDvel preparar o checkout. Tente novamente." }, 500, corsHeaders);
      }
    }
    if (url.pathname === "/store-checkout" && request.method === "POST") {
      if (!corsHeaders) return jsonResponse({ error: "Origin not allowed." }, 403);
      try {
        return await createStoreCheckout(request, env, corsHeaders);
      } catch (error) {
        console.error("Mercado Pago store checkout request failed.", error);
        return jsonResponse({ error: "N\xE3o foi poss\xEDvel iniciar o pagamento. Tente novamente." }, 500, corsHeaders);
      }
    }
    return jsonResponse({ error: "Not found." }, 404);
  }
};
export {
  worker_default as default,
  sendPcpeStudyReminders
};
//# sourceMappingURL=worker.js.map
