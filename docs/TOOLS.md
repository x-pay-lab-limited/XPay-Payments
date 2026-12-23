# XPay tool reference

All tools have read-only annotations. There are no mutation, signing or settlement tools. Monetary inputs are decimal **strings**, not floating-point numbers. Unexpected arguments are rejected.

## xpay_capabilities

Input: `network` = `base` or `bnb`.

Reads the matching `/supported` endpoint and requires an advertised x402 v2 exact entry for the expected network. Returns `source`, `observed_at`, `upstream_data`, `scope` and `payment_executed: false`. A capability advertises support; it is not a settlement test.

## xpay_facilitator_status

Input: `network` = `base` or `bnb`.

Reads `/facilitator/status` or `/bsc/facilitator/status`. Returns the upstream JSON with its source and observation timestamp. Interpret reported fields as supplied by XPay. Missing fields, stale data, gas balances or a health response do not establish reliable settlement capacity.

## xpay_base_transaction

Input: `transaction_hash` = `0x` followed by 64 hexadecimal characters.

Reads `/transactions/<hash>` on the Base route. It sends the public hash to XPay. A missing record or HTTP error leaves status unconfirmed. This is not a generic explorer, a BNB lookup or independent chain-receipt verification. For BNB use the matching chain explorer or your own reliable RPC in the separate integration.

## xpay_inspect_requirements

Required inputs:

| Input | Meaning |
| --- | --- |
| `network` | `base` or `bnb` |
| `challenge` | Unsigned x402 v2 JSON, or base64 `PAYMENT-REQUIRED` header, at most 64 KiB |
| `expected_resource_url` | Separately confirmed HTTPS URL, without credentials or fragments |
| `expected_recipient` | Separately confirmed non-zero EVM merchant receiving address |
| `maximum_usdc` | Explicit per-request ceiling for the chosen USDC asset |

Checks resource binding, exact scheme, chain ID, token contract, recipient, positive integer amount, a 1–86,400 second timeout and the spending ceiling. BNB offers must declare `extra.assetTransferMethod: "permit2"`. At most 32 offers are accepted. Base has six decimal places; BNB has eighteen. Zero-value, malformed and over-ceiling offers do not match. No matching offer means the payer should not proceed on the basis of this review.

Returns the matching offer indexes and normalized amounts. It excludes arbitrary challenge descriptions and does not return a signing payload. It cannot establish whether an apparent merchant URL or recipient is trustworthy. Obtain the expected values independently; copying all expectations from an untrusted challenge defeats the comparison. It does not verify signatures or the timeout's actual expiry, make network requests or prove settlement. Review gas and any additional fees separately.

## xpay_estimate_spend

Inputs: `network`, `price_usdc`, `calls` (integer from 0 to 1,000,000,000), `budget_usdc`.

Multiplies the supplied per-call price by usage using exact integers. Returns `estimated_usdc`, `budget_usdc` and `within_budget`. Gas, service fees and future price changes are excluded. The plugin does not fetch prices, reserve funds or promise a final bill.

## xpay_integration_guide

Input: `network` = `base` or `bnb`.

Returns network/token settings, the documented authorization type, a merchant integration checklist, network-specific retry guidance and official XPay links. No files or credentials are created. Check the current guide before writing transaction-execution code.

## MCP transport

The server uses newline-delimited JSON-RPC 2.0 on stdio. It supports initialization versions `2025-11-25`, `2025-06-18`, `2025-03-26` and `2024-11-05`, then `notifications/initialized`, `ping`, `tools/list` and `tools/call`. It advertises only tool capabilities. Operational and input errors return explicit tool errors; unsupported protocol operations return JSON-RPC errors. Notifications receive no response. No unrelated output is written to stdout.
