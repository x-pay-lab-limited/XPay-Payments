<div align="center">

<img src="assets/banner.svg" width="100%" alt="XPay x402 developer tools — Payment context. Built for agents. Supporting Base and BNB Chain." />

# XPay Payments

### Bring payment context into your development workflow.

Discover XPay capabilities, inspect x402 payment requirements and plan merchant integrations on **Base** and **BNB Chain**.

[XPay website](https://x-pay.llc/) · [Developer documentation](https://facilitator-xpay.llc/docs) · [Tool reference](docs/TOOLS.md) · [Security and data handling](SECURITY.md)

</div>

## What you can do

| Capability | Example request |
| --- | --- |
| Discover Base and BNB support | “Check XPay’s advertised capabilities on both networks.” |
| Check facilitator status | “What does XPay currently report for its BNB facilitator?” |
| Inspect payment requirements | “Compare this unsigned challenge against this resource, recipient and my 0.10 USDC ceiling.” |
| Read a Base transaction record | “Look up this existing Base transaction in XPay.” |
| Estimate paid API usage | “At 0.001 USDC per call, do 10,000 calls fit a 15 USDC budget?” |
| Plan a merchant integration | “Help me integrate XPay payments on BNB with order reconciliation.” |

Six read-only MCP tools, three slash commands and two focused skills. No account or API key is required for this plugin. Node.js 22 or newer must already be installed. There are no runtime dependencies or install scripts.

## Install

Review this repository and its [permissions](SECURITY.md), then install directly with Grok Build:

```sh
grok plugin install x-pay-lab-limited/XPay-Payments --trust
```

For reproducible installations, replace the repository source with `x-pay-lab-limited/XPay-Payments@<full-commit-sha>` using the exact public commit you reviewed. Installing directly does not imply inclusion or approval in xAI's official catalog.

Start a new Grok session or reload the plugin from `/plugins`. Use `/mcps` to confirm the `xpay` server and its six tools appear. If `node` is not found, install a supported Node.js version from its official distribution and restart the host application.

The bundled `.mcp.json` launches the packaged server using Grok's `${GROK_PLUGIN_ROOT}` path expansion. It contains no machine-specific path or secret. This local stdio installation has no IBM App ID requirement. An optional hosted Streamable HTTP connector is available separately; its source, data handling and connection address are documented below.

## Commands

- `/xpay:discover` — inspect live network capabilities and facilitator reports.
- `/xpay:review` — review an unsigned challenge against explicit expected terms.
- `/xpay:integrate` — plan a network-specific merchant integration.

Commands guide Grok to the bundled tools; they do not execute payments or modify your project automatically.

## Payment flow and scope

```mermaid
flowchart LR
    A[Grok Build] --> B[XPay plugin]
    B --> C[Local requirement review and cost estimates]
    B --> D[Public XPay capability and status reports]
    B --> E[Existing Base transaction record]
    C --> F[Review results and integration guidance]
    D --> F
    E --> F
    F -. separate implementation .-> G[Merchant server and payer wallet]
```

The plugin helps developers understand and integrate XPay. It does **not** sign, authorize, submit, settle, refund or custody funds, create merchant credentials, access private merchant records or fetch paid resources. Authenticated `/verify` and `/settle` belong to the separate merchant payment integration described in the official guide. A valid requirement comparison is not payment approval. A transaction record is not independent on-chain validation, invoice association, proof of XPay attribution or proof of resource delivery.

## Networks

| Setting | Base | BNB Smart Chain |
| --- | --- | --- |
| Network | `eip155:8453` | `eip155:56` |
| Asset | Native USDC | Binance-Peg USDC |
| Token contract | `0x833589fcd6edb6e08f4c7c32d4f71b54bda02913` | `0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d` |
| Decimals | 6 | 18 |
| Documented authorization | EIP-3009 | Permit2 |
| Requirement inspection | Supported | Supported for offers declaring Permit2 |
| XPay transaction-record lookup | Supported | Not exposed by this plugin |

Check live capabilities before integrating. The plugin reports upstream status as untrusted, time-stamped data and fails with an explicit unconfirmed result if a request fails. It never substitutes sample data for a live result.

## Permissions and privacy

For the bundled stdio server, only three tools use the network, all through fixed HTTPS GET routes on `facilitator-xpay.llc`. A transaction lookup transmits its public hash. The bundled stdio requirement and cost tools run locally. When using the optional hosted connector, all submitted tool arguments are sent to XPay’s server for processing. The plugin does not read user files, environment secrets or wallet data; it does not store activity or run background jobs. See [SECURITY.md](SECURITY.md) for the complete endpoint list, limits and data disclosures.

## Test and review

```sh
node --test
```

Tests cover network/token/recipient/resource binding, spending ceilings, Base/BNB decimal differences, exact arithmetic, rejected input, endpoint restrictions, upstream failures and actual MCP subprocess requests. Live read-only checks are recorded separately in [verification](docs/VERIFICATION.md). No funded payment is needed or represented as part of these tests.

## Support and licence

Support: [support@x-pay.llc](mailto:support@x-pay.llc) · [XPay facilitator](https://facilitator-xpay.llc/).

Software is distributed under the [MIT licence](LICENSE). XPay branding identifies the publisher. Grok and xAI are trademarks of their respective owners. This is an XPay-authored third-party integration; catalog review or inclusion does not establish an xAI partnership or endorsement.


## Grok Bot and Cursor marketplace package

Publisher: **X PAY LAB LIMITED**, British Virgin Islands (company 2221444). Support: support@x-pay.llc. The plugin is free, does not require a paid XPay account, and does not call protected or paid API endpoints. There are no wallet keys, signing, payment execution or custody features.

Cursor / Grok Build Agents Window discovers `.cursor-plugin/plugin.json` and `mcp.json`. The existing Grok terminal manifest and `.mcp.json` remain available separately. Node.js 22 or newer is required. This package has no runtime dependencies and no install scripts. The marketplace logo preserves the XPay symbol on a square dark plate.

Version 1.1.0 passed 34 automated tests, eight official MCP SDK checks and nine actual tool checks through the official Cursor CLI / Grok Build legacy host. Grok Bot’s separate interface has not been tested. The production package has been submitted for Grok Bot and Cursor marketplace review; publication is pending. See the [verification record](docs/VERIFICATION.md) for scope and results.

### Review prompts

- Show XPay public capabilities on Base and BNB.
- Check public facilitator status on Base.
- Estimate 10,000 calls at 0.001 USDC each on Base against a 15 USDC budget. Expect cost 10 USDC and 5 USDC remaining, excluding gas and extra fees.
- Explain the BNB and Base integration differences.
- Ask to send funds: the plugin must explain it cannot execute or sign a payment.

For network tools, an upstream failure must be reported as unconfirmed status, not invented data. The only transaction lookup is an existing public Base record, not independent receipt verification or a BNB lookup.

## Optional hosted connector

The community directory uses **https://app-x-pay.llc/mcp**, a public Streamable HTTP server. It does not run the local stdio process. The complete deployed adapter is published in [hosted/](hosted/): [HTTP protocol handler](hosted/src/core.mjs), [six tool implementations](hosted/src/tools.mjs), [Worker entry point](hosted/src/worker.mjs), [landing page](hosted/src/index.html), tests and deployment configuration. The account identifier is omitted from the public configuration; the domain routes identify the deployed service.

```json
{"mcpServers":{"xpay":{"type":"http","url":"https://app-x-pay.llc/mcp"}}}
```

All arguments submitted to the hosted connector, including unsigned challenges, resource URLs, recipient addresses and budgets, are transmitted to XPay’s server. This differs from the bundled stdio server’s local requirement and cost checks. Do not send secrets or signed authorizations. The hosted service has no application database, request-body logging or background tasks; Cloudflare may process operational metadata. Only the fixed public GET routes documented in SECURITY.md are read upstream. It cannot execute payments, create credentials or access private merchant data. Public hosting can change and is not an immutable or independently audited runtime. Review the source and choose local stdio when local processing is preferred.

The connector page is https://app-x-pay.llc/xpay-payments/. Both app-x-pay.llc and the facilitator website are XPay-operated services. The guide links the main XPay website and the facilitator documentation. No credential, account signup or payment is required to use the read-only tools. The publisher’s canonical source is this x-pay-lab-limited repository and questions can be sent to support@x-pay.llc.

The hosted adapter passed 39 automated tests and nine live official MCP SDK checks on 23 December 2026. Tests made no payment or signing request. Hosted source publication makes the adapter reviewable; it does not establish a third-party security audit or marketplace approval.


## Merchant Assistant and developer kit

The separate [XPay Merchant Workspace](https://app-x-pay.llc/merchant/) connects a private merchant project to saved invoice drafts, payment-record creation and retrieval, and a Grok-powered integration assistant. The public plugin keeps its existing six read-only tools; it does not gain merchant credentials or payment permissions.

The [Grok example](https://app-x-pay.llc/merchant/kit/grok-example.mjs) and [merchant API adapter](https://app-x-pay.llc/merchant/kit/merchant-adapter.mjs) are available for developers. The merchant adapter uses the documented project-scoped API at https://www.app-xpay.com/v1, stable order idempotency keys, exact decimal amounts and Base/BNB network mapping. Private credentials stay on the server.

The workspace requires private owner access. Its Grok assistant uses public XPay tools only and cannot sign, transfer funds or read private merchant records. Saved invoice drafts and payment records are separate from payment execution; a reported paid status is not independent settlement proof, and no paid receipt or checkout link is manufactured. The initial model integration is capped to the owner-approved test allowance.

Validation: seven automated workspace/adapter tests, local Cloudflare-runtime access and persistence checks, and a real Grok Responses API call to the public XPay MCP connector. The existing marketplace submission remains in review; integration availability does not imply platform approval or a partnership.


### Completed wallet-payment acceptance test — 23 December 2026

A separate, private [Base payment-test page](https://app-x-pay.llc/merchant/payment-test) completed the owner-approved **0.01 USDC** payment through the existing XPay facilitator. [View the confirmed Base transaction](https://basescan.org/tx/0x35af315748a8e733a6a6c1bc151dbb4171a8ab527a87f0c32664a8eb73a3b23b). The Circle USDC transfer, exact amount/recipient, XPay transaction sender, canonical receipt and confirmations were checked; the XPay public record reports SETTLED. This was an integration test, not customer-adoption or volume evidence.

[Download the complete developer kit](https://app-x-pay.llc/merchant/kit/XPay-Developer-Kit.zip). The wallet flow uses the official x402 client and viem, private receiver-restricted facilitator access, trusted server terms, expiring one-use authorizations, explicit confirmation and a durable settlement lock. Fourteen automated checks cover the workspace, record adapter, payment authorization boundaries, duplicate-submission protection and receipt verification, including RPC fallback with chain validation.

This does not add signing or settlement tools to the six-tool public Grok plugin. The private payment test remains limited to the specifically authorized 0.01 USDC Base transaction. A user-reported MetaMask security warning has been referred to MetaMask Support for human review; no security clearance is claimed. The existing Grok marketplace application is still in review.
