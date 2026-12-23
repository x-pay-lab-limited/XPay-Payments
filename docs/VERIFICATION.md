# Verification record

Version: **1.1.0**. Checked **23 December 2026**, including actual host execution at approximately 08:37 UTC.

## Automated functional checks

`node --test`: **34 passed, 0 failed** on Node.js 24.24.0.

Coverage includes:

- Actual server subprocess initialization, tool discovery and calls.
- Unknown methods/tools, malformed JSON, oversized input and recovery.
- Both USDC decimal formats and exact integer budgeting.
- Chain, token, resource, recipient, amount and spending-ceiling checks.
- Rejection of HTTP resources, embedded credentials, unsupported offers and invalid inputs.
- Fixed endpoint allowlisting and error handling without payment-success claims.

## Independent MCP client

The official **Python MCP SDK 1.30.0** connected to the packaged Node server over stdio, negotiated **2025-11-25**, discovered all six tools and completed eight successful calls:

| Check | Result |
| --- | --- |
| Base capabilities | Live read passed; advertised `exact`, `eip155:8453` |
| BNB capabilities | Live read passed; advertised `exact`, `eip155:56`, Permit2 |
| Base facilitator status | Live read returned JSON |
| BNB facilitator status | Live read returned JSON |
| Existing Base transaction record | Live read returned a confirmed/SETTLED upstream record |
| BNB integration guide | Returned BNB settings and eighteen-decimal USDC |
| API spend estimate | 10,000 calls × 0.001 USDC = 10 USDC, within a 15 USDC ceiling |
| Unsigned requirement review | Synthetic, resource-bound Base challenge matched the explicit expected terms |

The Base transaction hash used was `0xc39d61e8b9448a3f3a12df5201b6b22b8ce10d0919ceafb7724e75a20bb22ef2`, already published in XPay's developer guide. Its XPay record was read, not independently verified on-chain. Live service status can change.

## Boundaries

No customer credentials, private keys, signed payment authorizations or production merchant records were used. No payments, settlements or refunds were initiated. The local fixtures are synthetic, and no new sales or transaction volume is claimed.

## Actual host execution

The official Cursor CLI / Grok Build legacy host **2026.12.15-99da7c2** loaded the production package and executed all six tools across **nine successful checks**:

| Check | Result |
| --- | --- |
| Base capabilities | Passed; returned Base exact capabilities |
| BNB capabilities | Passed; returned BNB exact/Permit2 capabilities |
| Base facilitator status | Passed; live upstream reported healthy |
| BNB facilitator status | Passed; live upstream reported healthy |
| Existing Base transaction record | Passed; returned the existing confirmed record described above |
| BNB integration guidance | Passed; eighteen-decimal USDC and Permit2 settings |
| Spend estimate | Passed; 10 USDC estimate within 15 USDC budget |
| Unsigned requirements at 0.001 USDC ceiling | Passed; matching_unsigned_requirements |
| Same requirements at 0.0009 USDC ceiling | Passed; no_matching_offer |

All actual tool outputs reported `payment_executed: false`. Only these six read-only plugin tools were approved in an isolated host workspace. Earlier attempts were blocked by missing execution approval; they are not counted as passing checks.

Grok Bot’s separate interface was not exercised, and its runtime compatibility was disclosed to the marketplace reviewers. These are functional checks, not an independent security audit or marketplace approval. The submitted production package is **in review**; publication is pending.
