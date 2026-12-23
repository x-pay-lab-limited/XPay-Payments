---
description: Compare an unsigned XPay-compatible x402 challenge with the user's expected payment terms.
---

Obtain the unsigned payment challenge, intended network, independently confirmed resource URL and recipient, and the user's explicit USDC ceiling. Do not ask for a private key, seed, facilitator key or signed authorization. Use `xpay_inspect_requirements` and explain any missing or mismatched fields. Do not derive the entire expected policy from the challenge itself. A match is a local comparison, not authorization, provider verification or payment success. No funds can move through this command.
