import test from 'node:test';
import assert from 'node:assert/strict';
import { serve } from '../src/core.mjs';
const base='https://mcp.app-x-pay.llc';
const headers={'content-type':'application/json','accept':'application/json, text/event-stream','mcp-protocol-version':'2025-11-25'};
const rpc=(method,params={},id=1)=>({jsonrpc:'2.0',id,method,params});
const request=(body,extra={})=>new Request(base+'/mcp',{method:'POST',headers:{...headers,...extra},body:typeof body==='string'?body:JSON.stringify(body)});
test('HTTP initializes and exposes exactly six read-only tools',async()=>{
 const init=await (await serve(request(rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'xpay-review',version:'1'}})))).json();
 assert.equal(init.result.serverInfo.title,'XPay Payments');
 const list=await (await serve(request(rpc('tools/list')))).json();
 assert.equal(list.result.tools.length,6);assert.ok(list.result.tools.every(t=>t.annotations.readOnlyHint));
});
test('HTTP calls actual local tools and returns exact estimate',async()=>{
 const r=await (await serve(request(rpc('tools/call',{name:'xpay_estimate_spend',arguments:{network:'base',price_usdc:'0.001',calls:10000,budget_usdc:'15'}})))).json();
 const d=JSON.parse(r.result.content[0].text);assert.equal(d.estimated_usdc,'10');assert.equal(d.payment_executed,false);
});
test('HTTP blocks untrusted origins and permits known clients',async()=>{
 assert.equal((await serve(request(rpc('ping'),{origin:'https://untrusted.example'}))).status,403);
 const r=await serve(request(rpc('ping'),{origin:'https://grok.com'}));assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),'https://grok.com');
});
test('HTTP rejects malformed, batch, oversized and wrong-version requests',async()=>{
 for(const body of ['{','[]',JSON.stringify({...rpc('ping'),id:true})])assert.equal((await serve(request(body))).status,400);
 assert.equal((await serve(request(' '.repeat(131073)))).status,413);
 assert.equal((await serve(request(rpc('ping'),{'mcp-protocol-version':'invalid'}))).status,400);
 assert.equal((await serve(request(rpc('ping'),{'accept':'application/json'}))).status,406);
 assert.equal((await serve(request(rpc('ping'),{'content-type':'text/plain'}))).status,415);
});
test('HTTP notifications are accepted without executing tools',async()=>{
 let called=false;const body=rpc('tools/call',{name:'xpay_capabilities',arguments:{network:'base'}});delete body.id;
 const r=await serve(request(body),{invoke:async()=>{called=true;}});assert.equal(r.status,202);assert.equal(called,false);assert.equal(await r.text(),'');
});
test('HTTP refuses payment actions and reports upstream errors honestly',async()=>{
 const a=await (await serve(request(rpc('tools/call',{name:'send_money',arguments:{}})))).json();assert.equal(a.error.code,-32602);
 const b=await (await serve(request(rpc('tools/call',{name:'xpay_facilitator_status',arguments:{network:'base'}})),{invoke:async()=>{throw Error('upstream unavailable');}})).json();assert.equal(b.result.isError,true);assert.match(b.result.content[0].text,/unavailable/);
});
test('HTTP stateless transport declines SSE and query parameters',async()=>{
 assert.equal((await serve(new Request(base+'/mcp'))).status,405);
 assert.equal((await serve(new Request(base+'/mcp?key=example'))).status,400);
 const r=await serve(new Request(base+'/mcp',{method:'OPTIONS',headers:{origin:'https://grok.com'}}));assert.equal(r.status,204);
});
test('Landing and health expose no false live-payment claim',async()=>{
 const r=await serve(new Request(base+'/'),{landing:'XPay Payments'});assert.match(r.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 const h=await (await serve(new Request(base+'/health'))).json();assert.equal(h.tools,6);assert.equal(h.payment_execution,false);assert.equal(h.upstream_status,'not_checked');
});
