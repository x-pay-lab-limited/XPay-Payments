import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

function client(t) {
  const child = spawn(process.execPath, [fileURLToPath(new URL('../src/server.mjs', import.meta.url))], { stdio: ['pipe', 'pipe', 'pipe'] });
  const pending = new Map(); let next = 0, logs = '';
  const lines = createInterface({ input: child.stdout });
  lines.on('line', line => { const msg = JSON.parse(line); pending.get(msg.id)?.(msg); pending.delete(msg.id); });
  child.stderr.on('data', data => { logs += data; });
  t.after(() => { lines.close(); child.kill(); assert.equal(logs, ''); });
  function request(method, params) {
    const id = ++next;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { pending.delete(id); reject(new Error('No protocol response')); }, 5000);
      pending.set(id, value => { clearTimeout(timer); resolve(value); });
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, ...(params === undefined ? {} : { params }) }) + '\n');
    });
  }
  return { request, child, initialize: async () => {
    const response = await request('initialize', { protocolVersion: '2025-11-25', clientInfo: { name: 'xpay-integration-test', version: '1.0.0' }, capabilities: {} });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    return response;
  } };
}
test('real subprocess: initialize, discover and call all local tools', async t => {
  const c = client(t);
  const init = await c.initialize();
  assert.equal(init.result.serverInfo.name, 'xpay'); assert.equal(init.result.protocolVersion, '2025-11-25');
  const list = await c.request('tools/list'); assert.equal(list.result.tools.length, 6);
  assert.deepEqual((await c.request('ping')).result, {});
  const r = await c.request('tools/call', { name: 'xpay_estimate_spend', arguments: { network: 'base', price_usdc: '0.001', calls: 1000, budget_usdc: '1' } });
  assert.equal(r.result.isError, false); assert.equal(JSON.parse(r.result.content[0].text).estimated_usdc, '1');
  const guide = await c.request('tools/call', { name: 'xpay_integration_guide', arguments: { network: 'base' } });
  assert.equal(JSON.parse(guide.result.content[0].text).network, 'eip155:8453');
  const challenge = { x402Version: 2, resource: { url: 'https://merchant.example/data' }, accepts: [{ scheme: 'exact', network: 'eip155:8453', asset: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', amount: '1000', payTo: '0x1111111111111111111111111111111111111111', maxTimeoutSeconds: 60 }] };
  const review = await c.request('tools/call', { name: 'xpay_inspect_requirements', arguments: { network: 'base', challenge: JSON.stringify(challenge), expected_resource_url: challenge.resource.url, expected_recipient: challenge.accepts[0].payTo, maximum_usdc: '0.001' } });
  assert.equal(JSON.parse(review.result.content[0].text).status, 'matching_unsigned_requirements');
});
test('protocol rejects uninitialized calls, unknown methods/tools and bad arguments', async t => {
  const c = client(t);
  assert.equal((await c.request('tools/list')).error.code, -32000);
  await c.initialize();
  assert.equal((await c.request('unknown')).error.code, -32601);
  assert.equal((await c.request('tools/call', { name: 'xpay_settle' })).error.code, -32602);
  const bad = await c.request('tools/call', { name: 'xpay_estimate_spend', arguments: { network: 'base', price_usdc: '1', calls: -1, budget_usdc: '1' } });
  assert.equal(bad.result.isError, true);
});
test('protocol recovers after malformed, batch and oversized input', async t => {
  const c = client(t); await c.initialize();
  c.child.stdin.write('not JSON\n[]\n' + 'x'.repeat(131073) + '\n');
  assert.deepEqual((await c.request('ping')).result, {});
});
