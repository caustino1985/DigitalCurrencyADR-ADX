---
title: Americana Digital Reserve & Exchange
emoji: 🏛️
colorFrom: yellow
colorTo: blue
sdk: gradio
sdk_version: 5.9.1
python_version: "3.11"
app_file: app.py
pinned: false
license: mit
short_description: Institutional Reserve, Order Book Exchange, Google Wallet Xfer & Gemini KYC
---

# Americana Digital Reserve & Exchange (ADR / ADX) — Hugging Face Space

Institutional blockchain reserve, pro rata claim allocation, continuous limit order book (CLOB) exchange, **Google Wallet Transfer (`xfer`) Pass Issuer**, custody proof-of-reserve reconciliation, and Gemini AI KYC & Reserve Document Scanner packaged as a Hugging Face Spaces Gradio 5 application.

## Features

1. **Portfolio & Reserve Valuation Curve**: Interactive Plotly time-series valuation across `24H`, `7D`, `30D`, `90D`, `1Y`, and `ALL` horizons with consolidated and reserve-bucket breakdown views (`tADR`, Stablecoins, Tokenized Treasuries / RWA, BTC/ETH Crypto Reserves).
2. **Multi-Asset Custody Wallets & Google Wallet Transfer (`xfer`)**:
   - Segregated 95% Cold Vault / 5% Hot Liquidity Buffer architecture for `BTC`, `ETH`, `USDC`, `USDT`, and `tADR`.
   - **Create Xfer with Google Wallet**: Issue outbound **Google Wallet Generic Pass** reserve vouchers (`https://pay.google.com/gp/v/save/<jwt>`) or process inbound Google Wallet / Google Pay funding transfers with RS256 JWT signing (or structured sandbox preview when service account credentials are omitted).
3. **ADX Continuous Limit Order Book (CLOB)**: Price-time priority matching engine supporting `tADR/USDC`, `tADR/BTC`, `tADR/ETH`, `BTC/USD`, and `ETH/USD`.
4. **Three Conversion Pathways & 60s RFQ Engine**: Direct Pro Rata Allocation, Exchange Liquidity, and Tokenized Yield Bonds (`tBOND`).
5. **Gemini AI KYC & Proof-of-Reserve Scanner**: Multimodal image analysis powered by the `google-genai` SDK (`gemini-4-argon` / `gemini-4-hydrogen`).
6. **Custody Reconciliation & CSV Audit Exports**: Automated invariant checks (`<= 0.10%` variance tolerance) and downloadable CSV statements/transaction histories.

## Hugging Face Space Secrets Configuration

Configure the following secrets in your Hugging Face Space (**Settings -> Variables and secrets**):

| Secret Name | Required | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Recommended | Google Gemini API key for the KYC & Proof-of-Reserve Image Scanner |
| `GOOGLE_WALLET_ISSUER_ID` | Optional | Google Pay & Wallet Console Issuer ID (e.g. `3388000000012345678`) |
| `GOOGLE_WALLET_CLASS_ID` | Optional | Google Wallet Generic Pass Class suffix (default: `adr_reserve_xfer_v1`) |
| `GOOGLE_WALLET_SERVICE_ACCOUNT_JSON` | Optional | Full JSON contents of your Google Cloud Service Account key for RS256 Google Wallet JWT signing |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Optional | Firebase Admin service account JSON for persisting transfers to Firestore |

## Local Execution

```bash
pip install -r requirements.txt
python app.py
```

The Gradio server binds to `0.0.0.0:7860` (or `$PORT` when specified by the container runtime).
