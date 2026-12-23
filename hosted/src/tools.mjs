import { Buffer } from 'node:buffer';

export const VERSION = '1.1.0';
export const ORIGIN = 'https://facilitator-xpay.llc';
export const NETWORKS = Object.freeze({
  base: Object.freeze({ network: 'eip155:8453', prefix: '', decimals: 6,
    asset: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', authorization: 'EIP-3009', name: 'Base USDC' }),
  bnb: Object.freeze({ network: 'eip155:56', prefix: '/bsc', decimals: 18,
    asset: '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d', authorization: 'Permit2', name: 'BNB Binance-Peg USDC' })
});
const READ_LIMIT = 131072;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const HASH = /^0x[0-9a-fA-F]{64}$/;
const str = { type: 'string' };
const networkSchema = { type: 'string', enum: ['base', 'bnb'] };
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });
export const TOOLS = [
  { name: 'xpay_capabilities', description: 'Read XPay’s currently advertised x402 capabilities on Base or BNB. Does not prove settlement readiness.', inputSchema: obj({ network: networkSchema }) },
  { name: 'xpay_facilitator_status', description: 'Read the public XPay facilitator status for Base or BNB. Reports upstream data, not an uptime guarantee.', inputSchema: obj({ network: networkSchema }) },
  { name: 'xpay_base_transaction', description: 'Read an existing Base transaction record from XPay. Not a BNB query, independent receipt validation or proof of resource delivery.', inputSchema: obj({ transaction_hash: { type: 'string', pattern: '^0x[0-9a-fA-F]{64}$' } }) },
  { name: 'xpay_inspect_requirements', description: 'Compare an unsigned x402 v2 challenge on the XPay hosted server against the expected resource URL, recipient, Base/BNB USDC network and explicit spending ceiling. Does not sign or verify a signature.', inputSchema: obj({ network: networkSchema, challenge: { type: 'string', maxLength: 65536 }, expected_resource_url: str, expected_recipient: str, maximum_usdc: str }) },
  { name: 'xpay_estimate_spend', description: 'Estimate USDC API spending exactly from a supplied per-call price, call count and budget. Price is user-supplied; excludes gas and additional fees.', inputSchema: obj({ network: networkSchema, price_usdc: str, calls: { type: 'integer', minimum: 0, maximum: 1000000000 }, budget_usdc: str }) },
  { name: 'xpay_integration_guide', description: 'Return XPay’s network settings, integration steps and official documentation links. Does not change project files or create credentials.', inputSchema: obj({ network: networkSchema }) }
].map(t => ({ ...t, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: ['xpay_capabilities', 'xpay_facilitator_status', 'xpay_base_transaction'].includes(t.name) } }));

function object(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
export function settings(network) {
  if (!Object.hasOwn(NETWORKS, network)) throw new Error('Choose network base or bnb.');
  return NETWORKS[network];
}
export function atomic(value, decimals) {
  if (typeof value !== 'string' || !new RegExp(`^(?:0|[1-9][0-9]{0,17})(?:\\.[0-9]{1,${decimals}})?$`).test(value))
    throw new Error(`Use a non-negative plain decimal string with at most ${decimals} decimal places.`);
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole + fraction.padEnd(decimals, '0'));
}
export function decimal(value, decimals) {
  const text = value.toString().padStart(decimals + 1, '0');
  const fraction = text.slice(-decimals).replace(/0+$/, '');
  return text.slice(0, -decimals) + (fraction ? '.' + fraction : '');
}
function httpsUrl(value) {
  if (typeof value !== 'string' || value.length > 4096) throw new Error('Invalid resource URL.');
  let u;
  try { u = new URL(value); } catch { throw new Error('Invalid resource URL.'); }
  if (u.protocol !== 'https:' || u.username || u.password || u.hash) throw new Error('Resource URL must be HTTPS without credentials or a fragment.');
  return u.href;
}
function address(value) {
  if (typeof value !== 'string' || !ADDRESS.test(value) || /^0x0{40}$/i.test(value)) throw new Error('Invalid non-zero EVM recipient address.');
  return value.toLowerCase();
}
export function inspect(args) {
  const n = settings(args.network);
  const ceiling = atomic(args.maximum_usdc, n.decimals);
  const recipient = address(args.expected_recipient);
  const expected = httpsUrl(args.expected_resource_url);
  let challenge;
  if (typeof args.challenge !== 'string' || Buffer.byteLength(args.challenge, 'utf8') > 65536) throw new Error('Challenge exceeds 64 KiB.');
  try {
    const text = args.challenge.trim();
    if (text.startsWith('{')) challenge = JSON.parse(text);
    else {
      if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(text) || !text) throw new Error();
      challenge = JSON.parse(Buffer.from(text, 'base64').toString('utf8'));
    }
  } catch { throw new Error('Provide unsigned x402 v2 JSON or a base64 PAYMENT-REQUIRED header.'); }
  if (!object(challenge) || challenge.x402Version !== 2 || !Array.isArray(challenge.accepts) || challenge.accepts.length < 1 || challenge.accepts.length > 32)
    throw new Error('Expected an x402 v2 challenge with 1–32 offers.');
  if (!object(challenge.resource) || httpsUrl(challenge.resource.url) !== expected) throw new Error('Challenge resource does not match the expected HTTPS resource.');
  const matches = challenge.accepts.flatMap((offer, index) => {
    if (!object(offer) || offer.scheme !== 'exact' || offer.network !== n.network || typeof offer.asset !== 'string' || offer.asset.toLowerCase() !== n.asset) return [];
    if (typeof offer.payTo !== 'string' || offer.payTo.toLowerCase() !== recipient) return [];
    if (typeof offer.amount !== 'string' || !/^[1-9][0-9]{0,77}$/.test(offer.amount)) return [];
    const amount = BigInt(offer.amount);
    if (amount > ceiling || amount >= 2n ** 256n || !Number.isInteger(offer.maxTimeoutSeconds) || offer.maxTimeoutSeconds < 1 || offer.maxTimeoutSeconds > 86400) return [];
    if (args.network === 'bnb' && offer.extra?.assetTransferMethod !== 'permit2') return [];
    return [{ offer_index: index, amount_atomic: offer.amount, amount_usdc: decimal(amount, n.decimals), recipient }];
  });
  return { status: matches.length ? 'matching_unsigned_requirements' : 'no_matching_offer', network: n.network,
    asset: n.asset, decimals: n.decimals, resource: expected, matches, payment_executed: false,
    scope: 'Terms comparison only. Resource/provider authenticity, signature validity, settlement and service delivery are not established. Ceiling excludes gas and additional fees.' };
}

export function allowedReadUrl(url) {
  if (typeof url !== 'string') return false;
  return [ORIGIN + '/supported', ORIGIN + '/bsc/supported', ORIGIN + '/facilitator/status', ORIGIN + '/bsc/facilitator/status'].includes(url)
    || new RegExp('^https://facilitator-xpay\\.llc/transactions/0x[0-9a-fA-F]{64}$').test(url);
}
export async function readPublicJson(url) {
  if (!allowedReadUrl(url)) throw new Error('Endpoint is outside the XPay read-only allowlist.');
  const response = await fetch(url, { method: 'GET', redirect: 'error', headers: { Accept: 'application/json', 'User-Agent': 'XPay-Payments-Connector/' + VERSION }, signal: AbortSignal.timeout(15000), cf: { cacheTtl: 30, cacheEverything: true } });
  if (response.status !== 200) { await response.body?.cancel(); throw new Error('XPay returned HTTP ' + response.status + '; status is unconfirmed.'); }
  const declared = Number(response.headers.get('content-length'));
  if (declared > READ_LIMIT) { await response.body?.cancel(); throw new Error('XPay response exceeds 128 KiB.'); }
  const reader = response.body?.getReader();
  if (!reader) throw new Error('XPay returned an empty response; status is unconfirmed.');
  let size = 0; const chunks = [];
  try { while (true) { const {value, done} = await reader.read(); if (done) break; size += value.byteLength; if (size > READ_LIMIT) throw new Error('XPay response exceeds 128 KiB.'); chunks.push(value); } }
  finally { await reader.cancel().catch(() => {}); }
  const bytes = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  let data;
  try { data = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes)); } catch { throw new Error('XPay returned invalid JSON; status is unconfirmed.'); }
  if (!object(data)) throw new Error('XPay returned an invalid JSON object; status is unconfirmed.');
  return data;
}

export function integrationGuide(network) {
  const n = settings(network);
  return { network: n.network, asset: n.asset, decimals: n.decimals, authorization: n.authorization,
    api_base: ORIGIN + n.prefix, capabilities_url: ORIGIN + n.prefix + '/supported',
    steps: [
      'Inspect current advertised capabilities and facilitator status.',
      'This read-only connector needs no credentials. A separate production merchant integration may require credentials; consult the official facilitator documentation and support, and keep any secrets outside this plugin and chat.',
      'Bind server-owned payment requirements to the order/resource, merchant recipient, network, token and exact amount.',
      'Use an established compatible x402 client and the payer’s wallet to authorize the exact terms. This plugin does not sign.',
      'Your server verifies through the matching /verify endpoint and checks isValid. Verification is not settlement.',
      'Your separate payment integration submits settlement only after payer authorization. Pending or timeout is not confirmed payment.',
      'Reconcile the expected on-chain transfer and fulfill each order once. A transaction record alone does not prove order association or delivery.'
    ],
    idempotency: network === 'base' ? 'Persist an order lock, use the documented Base Idempotency-Key mechanism and reconcile pending responses.' : 'Do not assume Base Idempotency-Key behavior. Persist an order lock and reconcile the BNB receipt before retrying.',
    links: { website: 'https://x-pay.llc/', documentation: ORIGIN + '/docs', facilitator: ORIGIN + '/', support: ORIGIN + '/' },
    payment_executed: false };
}

export async function callTool(name, args, read = readPublicJson) {
  const definition = TOOLS.find(t => t.name === name);
  if (!definition) throw new Error('Unknown XPay tool.');
  if (!object(args)) throw new Error('Arguments must be an object.');
  const schema = definition.inputSchema;
  if (schema.required.some(k => !Object.hasOwn(args, k)) || Object.keys(args).some(k => !Object.hasOwn(schema.properties, k))) throw new Error('Missing or unexpected tool argument.');
  for (const [key, value] of Object.entries(args)) {
    const p = schema.properties[key];
    if (p.type === 'string' && typeof value !== 'string') throw new Error(key + ' must be a string.');
    if (p.type === 'integer' && (!Number.isSafeInteger(value) || value < p.minimum || value > p.maximum)) throw new Error(key + ' is outside its integer range.');
    if (p.enum && !p.enum.includes(value)) throw new Error('Choose network base or bnb.');
  }
  if (name === 'xpay_inspect_requirements') return inspect(args);
  if (name === 'xpay_estimate_spend') {
    const n = settings(args.network), total = atomic(args.price_usdc, n.decimals) * BigInt(args.calls), budget = atomic(args.budget_usdc, n.decimals);
    return { network: n.network, estimated_usdc: decimal(total, n.decimals), budget_usdc: decimal(budget, n.decimals), within_budget: total <= budget, excludes: ['gas', 'additional service fees', 'future price changes'], payment_executed: false };
  }
  if (name === 'xpay_integration_guide') return integrationGuide(args.network);
  let url;
  if (name === 'xpay_base_transaction') {
    if (!HASH.test(args.transaction_hash)) throw new Error('Provide a 32-byte hexadecimal transaction hash.');
    url = ORIGIN + '/transactions/' + args.transaction_hash;
  } else url = ORIGIN + settings(args.network).prefix + (name === 'xpay_capabilities' ? '/supported' : '/facilitator/status');
  const data = await read(url);
  if (!object(data)) throw new Error('XPay returned an invalid JSON object.');
  if (name === 'xpay_capabilities' && (!Array.isArray(data.kinds) || !data.kinds.some(k => object(k) && k.x402Version === 2 && k.scheme === 'exact' && k.network === settings(args.network).network)))
    throw new Error('XPay does not currently advertise the expected x402 network.');
  return { source: url, observed_at: new Date().toISOString(), upstream_data: data, payment_executed: false,
    scope: name === 'xpay_base_transaction' ? 'Untrusted XPay Base transaction record; not independently validated and not proof of paid-resource delivery or XPay attribution.' : 'Untrusted point-in-time upstream report; not a settlement test or uptime guarantee.' };
}
