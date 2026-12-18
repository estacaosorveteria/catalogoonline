const FIREBASE_JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let firebaseKeys;
let firebaseKeysExpiresAt = 0;

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

function decodeBase64Url(value) {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const binary = atob(padded);
    return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function decodeJwtPart(value) {
    return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function getFirebaseSigningKeys() {
    if (firebaseKeys && Date.now() < firebaseKeysExpiresAt) return firebaseKeys;

    const response = await fetch(FIREBASE_JWKS_URL, { cf: { cacheTtl: 3600 } });
    if (!response.ok) throw new HttpError(502, 'Não foi possível validar a sessão Firebase.');

    const result = await response.json();
    if (!Array.isArray(result.keys)) throw new HttpError(502, 'As chaves de autenticação Firebase são inválidas.');

    firebaseKeys = result.keys;
    firebaseKeysExpiresAt = Date.now() + 60 * 60 * 1000;
    return firebaseKeys;
}

async function verifyMerchantToken(request, env) {
    const authorization = request.headers.get('Authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    const parts = token.split('.');
    if (parts.length !== 3) throw new HttpError(401, 'Sessão da loja inválida.');

    let header;
    let claims;
    try {
        header = decodeJwtPart(parts[0]);
        claims = decodeJwtPart(parts[1]);
    } catch (error) {
        throw new HttpError(401, 'Sessão da loja inválida.');
    }

    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== 'RS256'
        || typeof header.kid !== 'string'
        || claims.aud !== env.FIREBASE_PROJECT_ID
        || claims.iss !== `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`
        || typeof claims.sub !== 'string'
        || !claims.sub
        || !Number.isFinite(claims.exp)
        || claims.exp <= now
        || !Number.isFinite(claims.iat)
        || claims.iat > now + 60
        || String(claims.email || '').toLowerCase() !== String(env.MERCHANT_EMAIL || '').toLowerCase()) {
        throw new HttpError(403, 'A conta autenticada não está autorizada a enviar avisos.');
    }

    const key = (await getFirebaseSigningKeys()).find(candidate => candidate.kid === header.kid);
    if (!key) throw new HttpError(401, 'A chave da sessão Firebase expirou. Entre novamente na loja.');

    let validSignature = false;
    try {
        const publicKey = await crypto.subtle.importKey(
            'jwk',
            key,
            { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
            false,
            ['verify']
        );
        validSignature = await crypto.subtle.verify(
            'RSASSA-PKCS1-v1_5',
            publicKey,
            decodeBase64Url(parts[2]),
            new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
        );
    } catch (error) {
        throw new HttpError(401, 'Não foi possível validar a sessão Firebase.');
    }
    if (!validSignature) throw new HttpError(401, 'Sessão da loja inválida.');

    return token;
}

function getFirestoreField(fields, name) {
    const value = fields && fields[name];
    if (!value) return null;
    if (typeof value.stringValue === 'string') return value.stringValue;
    if (typeof value.booleanValue === 'boolean') return value.booleanValue;
    return null;
}

async function readDeliveryOrder(orderId, token, env) {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents/orders/${encodeURIComponent(orderId)}`;
    const response = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) {
        if (response.status === 404) throw new HttpError(404, 'O pedido não foi encontrado.');
        throw new HttpError(502, 'Não foi possível confirmar o status e a autorização do pedido.');
    }

    const document = await response.json();
    const fields = document.fields || {};
    if (getFirestoreField(fields, 'status') !== 'pronto'
        || getFirestoreField(fields, 'mode') !== 'delivery') {
        throw new HttpError(409, 'O pedido ainda não está liberado para entrega.');
    }
    if (getFirestoreField(fields, 'whatsappOptIn') !== true) {
        throw new HttpError(409, 'O cliente não autorizou atualizações pelo WhatsApp.');
    }

    const phone = getFirestoreField(fields, 'rawPhone') || getFirestoreField(fields, 'phone');
    const digits = String(phone || '').replace(/\D/g, '');
    const internationalPhone = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
    if (!/^55\d{10,11}$/.test(internationalPhone)) {
        throw new HttpError(422, 'O telefone cadastrado não é válido para o WhatsApp.');
    }

    return {
        customerName: String(getFirestoreField(fields, 'customer') || 'Cliente').slice(0, 80),
        phone: internationalPhone,
        orderNumber: orderId.slice(0, 6).toUpperCase()
    };
}

async function sendWhatsAppTemplate(order, env) {
    if (!env.WHATSAPP_ACCESS_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID
        || !env.WHATSAPP_API_VERSION || !env.WHATSAPP_TEMPLATE_NAME) {
        throw new HttpError(503, 'A integração oficial do WhatsApp ainda não está configurada.');
    }

    const endpoint = `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${encodeURIComponent(env.WHATSAPP_PHONE_NUMBER_ID)}/messages`;
    let response;
    try {
        response = await fetch(endpoint, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to: order.phone,
                type: 'template',
                template: {
                    name: env.WHATSAPP_TEMPLATE_NAME,
                    language: { code: env.WHATSAPP_TEMPLATE_LANGUAGE || 'pt_BR' },
                    components: [{
                        type: 'body',
                        parameters: [
                            { type: 'text', text: order.customerName },
                            { type: 'text', text: order.orderNumber }
                        ]
                    }]
                }
            })
        });
    } catch (error) {
        console.error('WhatsApp Cloud API request failed:', error.message);
        throw new HttpError(502, 'Não foi possível conectar à API do WhatsApp.');
    }

    let result;
    try {
        result = await response.json();
    } catch (error) {
        throw new HttpError(502, 'A API do WhatsApp retornou uma resposta inválida.');
    }
    if (!response.ok || !Array.isArray(result.messages) || !result.messages[0].id) {
        console.error('WhatsApp Cloud API rejected a delivery notification:', response.status, result.error && result.error.code);
        throw new HttpError(502, 'O WhatsApp não aceitou o aviso. Verifique o modelo aprovado e a configuração da API.');
    }

    return result.messages[0].id;
}

function getCorsHeaders(origin, env) {
    const allowedOrigins = String(env.ALLOWED_ORIGINS || '')
        .split(',')
        .map(value => value.trim())
        .filter(Boolean);
    if (!origin || !allowedOrigins.includes(origin)) return null;
    return {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Max-Age': '86400',
        'Vary': 'Origin'
    };
}

function jsonResponse(body, status, corsHeaders) {
    return new Response(JSON.stringify(body), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            ...(corsHeaders || {})
        }
    });
}

export default {
    async fetch(request, env) {
        const origin = request.headers.get('Origin');
        const corsHeaders = getCorsHeaders(origin, env);
        if (origin && !corsHeaders) return jsonResponse({ error: 'Origem não autorizada.' }, 403);
        if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders || {} });

        const url = new URL(request.url);
        if (request.method !== 'POST' || url.pathname !== '/notify-delivery') {
            return jsonResponse({ error: 'Rota não encontrada.' }, 404, corsHeaders);
        }
        if (Number(request.headers.get('Content-Length') || 0) > 4096) {
            return jsonResponse({ error: 'Solicitação muito grande.' }, 413, corsHeaders);
        }

        try {
            const token = await verifyMerchantToken(request, env);
            let body;
            try {
                body = await request.json();
            } catch (error) {
                throw new HttpError(400, 'O corpo da solicitação não é um JSON válido.');
            }
            const orderId = body && body.orderId;
            if (typeof orderId !== 'string' || !/^store_[0-9a-f]{32}$/i.test(orderId)) {
                throw new HttpError(400, 'Identificador do pedido inválido.');
            }

            const order = await readDeliveryOrder(orderId, token, env);
            const messageId = await sendWhatsAppTemplate(order, env);
            return jsonResponse({ accepted: true, messageId }, 200, corsHeaders);
        } catch (error) {
            const status = Number.isInteger(error.status) ? error.status : 500;
            if (status === 500) console.error('Delivery notification failed:', error.message);
            return jsonResponse({ error: error.message || 'Falha ao enviar o aviso de entrega.' }, status, corsHeaders);
        }
    }
};
