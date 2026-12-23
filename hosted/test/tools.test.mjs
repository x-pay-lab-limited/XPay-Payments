import test from 'node:test';
import assert from 'node:assert/strict';
import { atomic, decimal, inspect, NETWORKS, TOOLS, callTool, allowedReadUrl, readPublicJson } from '../src/tools.mjs';

const recipient = '0x1111111111111111111111111111111111111111';
const url = 'https://merchant.example/paid-data';
function args(network = 'base', change = {}) {
  const n = NETWORKS[network];
  const offer = { scheme: 'exact', network: n.network, asset: n.asset, amount: atomic('0.10', n.decimals).toString(), payTo: recipient, maxTimeoutSeconds: 300, ...(network === 'bnb' ? { extra: { assetTransferMethod: 'permit2' } } : {}), ...change };
  return { network, challenge: JSON.stringify({ x402Version: 2, resource: { url }, accepts: [offer] }), expected_resource_url: url, expected_recipient: recipient, maximum_usdc: '0.10' };
}
for (const network of ['base', 'bnb']) {
  test(network + ': exact decimal conversions and matching requirements', () => {
    const n = NETWORKS[network];
    assert.equal(decimal(atomic('0.100', n.decimals), n.decimals), '0.1');
    assert.equal(inspect(args(network)).status, 'matching_unsigned_requirements');
    assert.equal(inspect(args(network)).matches[0].amount_atomic, network === 'base' ? '100000' : '100000000000000000');
  });
  for (const [label, change] of Object.entries({ asset: { asset: recipient }, chain: { network: 'eip155:1' }, recipient: { payTo: '0x2222222222222222222222222222222222222222' }, amount: { amount: '0' }, overbudget: { amount: atomic('0.1001', NETWORKS[network].decimals).toString() }, scheme: { scheme: 'upto' }, timeout: { maxTimeoutSeconds: 0 }, negative: { amount: '-1' }, float: { amount: '1.5' } })) {
    test(network + ': rejects wrong ' + label, () => assert.equal(inspect(args(network, change)).status, 'no_matching_offer'));
  }
  test(network + ': base64 PAYMENT-REQUIRED', () => {
    const a = args(network); a.challenge = Buffer.from(a.challenge).toString('base64');
    assert.equal(inspect(a).matches.length, 1);
  });
}
test('rejects a BNB offer without the Permit2 method', () => assert.equal(inspect(args('bnb', { extra: {} })).matches.length, 0));
test('rejects a resource mismatch, missing resource, credentials, fragments and HTTP', () => {
  const a = args();
  for (const next of ['https://other.example/paid-data', 'https://user:pass@merchant.example/paid-data', 'http://merchant.example/paid-data', url + '#fragment']) assert.throws(() => inspect({ ...a, expected_resource_url: next }));
  const c = JSON.parse(a.challenge); delete c.resource;
  assert.throws(() => inspect({ ...a, challenge: JSON.stringify(c) }));
});
test('rejects invalid challenge formats, oversized lists and oversized text', () => {
  for (const challenge of ['null', '[]', 'not base64', '{}', 'x'.repeat(65537), JSON.stringify({ x402Version: 1, accepts: [] })]) assert.throws(() => inspect({ ...args(), challenge }));
  const a = args(); const c = JSON.parse(a.challenge); c.accepts = Array(33).fill(c.accepts[0]);
  assert.throws(() => inspect({ ...a, challenge: JSON.stringify(c) }));
});
test('returns only matching offers and does not echo arbitrary challenge instructions', () => {
  const a = args(); const c = JSON.parse(a.challenge);
  c.accepts.unshift({ ...c.accepts[0], network: 'eip155:1' });
  c.resource.description = 'untrusted merchant text';
  const r = inspect({ ...a, challenge: JSON.stringify(c) });
  assert.equal(r.matches[0].offer_index, 1);
  assert.equal(JSON.stringify(r).includes('untrusted merchant text'), false);
});
test('exact arithmetic does not round tiny or large costs', async () => {
  const r = await callTool('xpay_estimate_spend', { network: 'bnb', price_usdc: '0.000000000000000001', calls: 1000000000, budget_usdc: '0.000000001' });
  assert.equal(r.estimated_usdc, '0.000000001'); assert.equal(r.within_budget, true);
  const large = await callTool('xpay_estimate_spend', { network: 'base', price_usdc: '999999999999999999.999999', calls: 1000000000, budget_usdc: '999999999999999999' });
  assert.equal(large.estimated_usdc, '999999999999999999999999000'); assert.equal(large.within_budget, false);
});
test('rejects invalid decimals and unexpected arguments before network access', async () => {
  for (const value of ['1e-6', '-1', '+1', '01', 'NaN', '1.0000001', '', 1]) assert.throws(() => atomic(value, 6));
  for (const calls of [-1, 1.5, 1000000001, '3', true]) await assert.rejects(callTool('xpay_estimate_spend', { network: 'base', price_usdc: '1', calls, budget_usdc: '3' }));
  await assert.rejects(callTool('xpay_capabilities', { network: 'base', url: 'https://example.com' }));
  await assert.rejects(callTool('xpay_capabilities', { network: '__proto__' }));
  await assert.rejects(callTool('xpay_capabilities', {}));
});
test('network calls are restricted to XPay GET discovery/status and validated Base hashes', async () => {
  for (const invalid of ['https://evil.example/supported', 'http://facilitator-xpay.llc/supported', 'https://facilitator-xpay.llc/settle', 'https://facilitator-xpay.llc/supported?key=secret', 'https://facilitator-xpay.llc/bsc/transactions/0x' + '1'.repeat(64)]) {
    assert.equal(allowedReadUrl(invalid), false); await assert.rejects(readPublicJson(invalid));
  }
  const seen = [];
  const read = async u => { seen.push(u); return { kinds: [{ x402Version: 2, scheme: 'exact', network: u.includes('/bsc/') ? 'eip155:56' : 'eip155:8453' }] }; };
  for (const network of ['base', 'bnb']) {
    await callTool('xpay_capabilities', { network }, read);
    await callTool('xpay_facilitator_status', { network }, read);
  }
  await callTool('xpay_base_transaction', { transaction_hash: '0x' + 'a'.repeat(64) }, read);
  assert.equal(seen.length, 5); assert.ok(seen.every(allowedReadUrl));
  await assert.rejects(callTool('xpay_base_transaction', { transaction_hash: '../settle' }, read));
});
test('capability schema drift and upstream errors do not produce success', async () => {
  await assert.rejects(callTool('xpay_capabilities', { network: 'base' }, async () => ({ kinds: [] })));
  await assert.rejects(callTool('xpay_capabilities', { network: 'base' }, async () => ({ kinds: [{ network: 'eip155:56' }] })));
  await assert.rejects(callTool('xpay_facilitator_status', { network: 'bnb' }, async () => { throw new Error('upstream unavailable'); }));
});
test('guide describes separate authorization, verify, settle and order reconciliation', async () => {
  const r = await callTool('xpay_integration_guide', { network: 'bnb' });
  assert.equal(r.decimals, 18); assert.equal(r.authorization, 'Permit2'); assert.equal(r.payment_executed, false);
  assert.match(r.idempotency, /Do not assume/); assert.equal(TOOLS.length, 6);
  assert.ok(TOOLS.every(t => t.annotations.readOnlyHint && !t.annotations.destructiveHint));
});
