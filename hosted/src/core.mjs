import { TOOLS, VERSION, callTool } from './tools.mjs';

const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26'];
const MAX_BYTES = 131072;
const ORIGINS = new Set(['https://grok.com', 'https://cursor.com', 'https://www.cursor.com', 'https://app-x-pay.llc', 'https://mcp.app-x-pay.llc']);
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const goodId = id => typeof id === 'string' || (typeof id === 'number' && Number.isSafeInteger(id));
const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
function reply(body, status = 200, extra = {}) { return new Response(body === null ? null : JSON.stringify(body), { status, headers: { ...headers, ...extra } }); }
function fail(id, code, message, status = 200) { return reply({ jsonrpc: '2.0', id, error: { code, message } }, status); }

async function boundedBody(request) {
  if (Number(request.headers.get('content-length')) > MAX_BYTES) throw Object.assign(new Error('Request exceeds 128 KiB.'), {status:413});
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Request body required.');
  let timer, size = 0; const chunks = [];
  const read = async () => {
    while (true) {
      const {value, done} = await reader.read(); if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) throw Object.assign(new Error('Request exceeds 128 KiB.'), {status:413});
      chunks.push(value);
    }
    const bytes = new Uint8Array(size); let at = 0;
    for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.byteLength; }
    return JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes));
  };
  try {
    return await Promise.race([read(), new Promise((_, reject) => { timer = setTimeout(() => reject(Object.assign(new Error('Request timed out.'), {status:408})), 5000); })]);
  } finally { clearTimeout(timer); await reader.cancel().catch(() => {}); }
}

export async function serve(request, { landing = '', logo = '', invoke = callTool } = {}) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (origin && !ORIGINS.has(origin)) return fail(null, -32000, 'Origin is not permitted.', 403);
  const cors = origin ? { 'Access-Control-Allow-Origin': origin, 'Vary':'Origin' } : {};
  if (['/', '/xpay-payments', '/xpay-payments/'].includes(url.pathname) && request.method === 'GET') return new Response(landing, {headers:{'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
  if (['/logo.svg', '/xpay-payments/logo.svg'].includes(url.pathname) && request.method === 'GET') return new Response(logo, {headers:{'Content-Type':'image/svg+xml','Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});
  if (['/health', '/mcp/health'].includes(url.pathname) && request.method === 'GET') return reply({service:'XPay Payments', version:VERSION, transport:'streamable-http', tools:TOOLS.length, payment_execution:false, upstream_status:'not_checked'}, 200, cors);
  if (url.pathname !== '/mcp') return reply({error:'Not found.'},404,cors);
  if (url.search) return fail(null,-32600,'Query parameters are not accepted.',400);
  if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Accept, MCP-Protocol-Version','Access-Control-Max-Age':'600'}});
  if (request.method !== 'POST') return reply({error:'Use HTTP POST. This stateless server does not provide an SSE subscription.'},405,{...cors,Allow:'POST, OPTIONS'});
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return fail(null,-32600,'Content-Type must be application/json.',415);
  const accept=request.headers.get('accept')||'';
  if (!accept.includes('application/json') || !accept.includes('text/event-stream')) return fail(null,-32600,'Accept must include application/json and text/event-stream.',406);
  const protocol=request.headers.get('mcp-protocol-version');
  if (protocol && !PROTOCOLS.includes(protocol)) return fail(null,-32600,'Unsupported MCP protocol version.',400);
  let message;
  try { message=await boundedBody(request); }
  catch(e) { return fail(null,-32700,e.status?e.message:'Invalid JSON request.',e.status||400); }
  if (!object(message)||message.jsonrpc!=='2.0'||typeof message.method!=='string'||('id'in message&&!goodId(message.id))) return fail(null,-32600,'Invalid JSON-RPC request.',400);
  if (!('id'in message)) return new Response(null,{status:202,headers:cors});
  const {id,method}=message, params=message.params??{};
  if (!object(params)) return fail(id,-32602,'Parameters must be an object.');
  let result;
  if (method==='initialize') {
    if(typeof params.protocolVersion!=='string'||!object(params.capabilities)||!object(params.clientInfo)) return fail(id,-32602,'Valid MCP initialization parameters required.');
    result={protocolVersion:PROTOCOLS.includes(params.protocolVersion)?params.protocolVersion:PROTOCOLS[0],capabilities:{tools:{listChanged:false}},serverInfo:{name:'xpay-payments',title:'XPay Payments',version:VERSION},instructions:'Public read-only XPay tools. Submitted tool arguments are processed on XPay’s hosted server; do not send secrets or signed authorizations. No signing, payment execution, custody or private account access.'};
  } else if(method==='ping') result={};
  else if(method==='tools/list') result={tools:TOOLS};
  else if(method==='tools/call') {
    if(!TOOLS.some(t=>t.name===params.name)) return fail(id,-32602,'Unknown XPay tool.');
    try { const data=await invoke(params.name,params.arguments??{});result={content:[{type:'text',text:JSON.stringify(data)}],isError:false}; }
    catch(e) { result={content:[{type:'text',text:e instanceof Error?e.message:'Tool failed; status unconfirmed.'}],isError:true}; }
  } else return fail(id,-32601,'Method not found.');
  return reply({jsonrpc:'2.0',id,result},200,cors);
}
