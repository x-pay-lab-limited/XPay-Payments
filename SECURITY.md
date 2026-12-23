# Security and data handling

Report issues privately to support@x-pay.llc. Include a minimal redacted reproduction and affected version. Do not send wallet private keys, recovery phrases, facilitator keys or signed payment authorizations.

The bundled local stdio plugin uses no credentials, runtime dependencies, lifecycle hooks, installer scripts, telemetry, database, wallet connection, signing or settlement code. It reads no environment secrets or user files. Node loads only the packaged application code. No network endpoint or shell command is supplied by tool input.

For upstream data reads in either transport, the only network destination is `https://facilitator-xpay.llc`, using GET on these paths:

- `/supported` and `/bsc/supported`: advertised capabilities.
- `/facilitator/status` and `/bsc/facilitator/status`: facilitator reports.
- `/transactions/<validated 32-byte hexadecimal hash>`: existing Base transaction records only.

For the local stdio transport, a transaction query sends the supplied public transaction hash to XPay. XPay also receives the requesting connection's IP address and standard HTTP headers. Challenges, expected recipients, resource URLs and spending estimates are processed locally; they are not transmitted by those tools. The host assistant and xAI may separately process conversation/tool data under their own policies. No network request occurs merely from starting the server.

Redirects are not followed. Responses have a 128 KiB limit and a 15-second request deadline. MCP input has a 128 KiB message limit and at most eight simultaneous tool calls. The bundled stdio server accepts no incoming network connections. No tool can call `/verify`, `/settle`, arbitrary URLs or BNB transaction-record paths. Upstream reports remain untrusted data, and errors never establish payment success.

Requirement review compares terms against the user's separately supplied expectations; it does not establish provider authenticity, verify cryptographic signatures, authorize a payment or prove settlement. Exact integer arithmetic avoids decimal rounding. Review supports only the configured Base USDC and BNB Binance-Peg USDC assets. All gas and additional fees require separate budgeting.

This package has automated functional tests. They are not an independent security audit or a funded settlement test. Review plugin code and the pinned source before trusting it. Repository updates require a new reviewed version and catalog pin.

## Hosted Streamable HTTP transport

The community listing connects to https://app-x-pay.llc/mcp. Its implementation is in hosted/src/, with Worker routes in hosted/wrangler.jsonc and functional tests in hosted/test/. It accepts HTTPS MCP POST requests and processes all submitted tool arguments on XPay’s Cloudflare-hosted server. Unsigned challenges, resource URLs, expected recipients and budgets therefore leave the client when this transport is used. They do not leave the client in the bundled stdio requirement/cost tools. Never submit API keys, passwords, wallet keys, recovery phrases or signed authorizations.

The hosted implementation uses the same fixed public upstream GET allowlist, rejects redirects, caps request/response sizes, validates an Origin header when present and does not persist application data or request bodies. There is no application database, request-body logging or scheduled collection. Cloudflare may process operational metadata. Incoming connection limits are managed by the hosting platform; the stdio concurrency limit does not describe global hosted concurrency. Public server code and configuration can change; publishing the source is not remote attestation. There is no uptime guarantee or independent security audit claim.

No XPay account, payment credential, IBM App ID or paid subscription is required to call these six public read-only tools. Guidance about separate merchant verification/settlement is not an instruction to give this plugin credentials or authority to pay.
