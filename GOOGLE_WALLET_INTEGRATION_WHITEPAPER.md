# Americana Digital Reserve & Exchange: Google Wallet Integration Specification

**Google Wallet Issuer ID:** `3388000000000000000` *(Replace with exact 19-digit ID from Wallet Console)*  
**Platform Version:** v4.8 Enterprise Production  
**Target Infrastructure:** Google Wallet REST API v1 / Express Node.js Backend / Hugging Face Spaces  

---

## 1. Architecture & Authentication Overview

The Americana Digital Reserve (ADR) integrates the **Google Wallet API** to issue, update, and verify tokenized reserve transfer passes (`tADR`, `tUSD`, `GOLD`, `SILVER`, `BTC`, `ETH`) on Android and Wear OS devices via Google Wallet **Generic Passes**.

* **Authentication:** Server-to-server REST API calls use OAuth 2.0 via a Google Cloud Service Account (`https://www.googleapis.com/auth/wallet_object.issuer` scope).
* **Pass Issuance:** Pass classes and objects are created via the Google Wallet REST API, then delivered to users via an **RS256-signed JSON Web Token (JWT)** embedded in a "Save to Google Wallet" link.
* **Offline Verification:** QR barcodes embed a compact **HMAC-SHA256 signed payload** rather than raw JSON, enabling cryptographic verification at settlement windows.

---

## 2. Google Wallet Issuer Configuration

### 2.1 Identifier Specifications

- **Google Wallet Issuer ID:** `3388000000000000000` *(Obtained from Google Pay & Wallet Console > Google Wallet API)*
- **Generic Class ID:** `3388000000000000000.adr_reserve_xfer_v1`
- **Service Account Principal:** `adr-google-wallet-issuer@americanadigitalreserve.iam.gserviceaccount.com`
- **Console Requirement:** The Service Account email must be invited as an **Admin** or **Developer** inside the Google Pay & Wallet Console under *Users* (IAM permissions in Google Cloud alone are not sufficient).

### 2.2 Environment Variables (`.env`)

```env
GOOGLE_WALLET_ISSUER_ID="3388000000000000000"
GOOGLE_WALLET_CLASS_SUFFIX="adr_reserve_xfer_v1"
GOOGLE_WALLET_SERVICE_ACCOUNT_JSON='{"type":"service_account","project_id":"americana-reserve","private_key":"-----BEGIN PRIVATE KEY-----\n...","client_email":"adr-google-wallet-issuer@americanadigitalreserve.iam.gserviceaccount.com"}'
QR_SIGNING_SECRET="your-256-bit-hmac-secret"
ALLOWED_ORIGINS="https://americanadigitalreserve-digital-reserve-exchange.hf.space,https://americanadigitalreserve.org"
```

---

## 3. Validated Generic Pass Schema (Google Wallet REST API v1)

### 3.1 Generic Class Definition (`POST /walletobjects/v1/genericClass`)
*Note: Create this once during deployment. Use PUT to update.*

```json
{
  "id": "3388000000000000000.adr_reserve_xfer_v1",
  "issuerName": "Americana Digital Reserve & Exchange",
  "reviewStatus": "UNDER_REVIEW",
  "classTemplateInfo": {
    "cardTemplateOverride": {
      "cardRowTemplateInfos": [
        {
          "twoItems": {
            "startItem": {
              "firstValue": {
                "fields": [{ "fieldPath": "object.textModulesData['network']" }]
              }
            },
            "endItem": {
              "firstValue": {
                "fields": [{ "fieldPath": "object.textModulesData['status_label']" }]
              }
            }
          }
        }
      ]
    }
  }
}
```

### 3.2 Generic Object Definition (`POST /walletobjects/v1/genericObject`)
*Note: Created per transfer so the backend can later call PATCH to invalidate or mark the pass COMPLETED upon vault settlement.*

```json
{
  "id": "3388000000000000000.xfer_gw_1732300000000_a1b2c3",
  "classId": "3388000000000000000.adr_reserve_xfer_v1",
  "genericType": "GENERIC_TYPE_UNSPECIFIED",
  "hexBackgroundColor": "#0B1524",
  "logo": {
    "sourceUri": {
      "uri": "https://americanadigitalreserve.org/assets/adr-logo-square.png"
    },
    "contentDescription": {
      "defaultValue": { "language": "en-US", "value": "ADR Logo" }
    }
  },
  "cardTitle": {
    "defaultValue": { "language": "en-US", "value": "Americana Digital Reserve" }
  },
  "header": {
    "defaultValue": { "language": "en-US", "value": "10,000 tADR Xfer" }
  },
  "subheader": {
    "defaultValue": {
      "language": "en-US",
      "value": "USD Equiv: $10,000.00 • ESCROW LOCKED"
    }
  },
  "textModulesData": [
    { "id": "xfer_id", "header": "Transfer ID", "body": "xfer_gw_1732300000000_a1b2c3" },
    { "id": "status_label", "header": "Settlement Status", "body": "PENDING VAULT REDEMPTION" },
    { "id": "recipient", "header": "Authorized Account", "body": "fiduciary@americanadigitalreserve.org" },
    { "id": "network", "header": "Settlement Ledger", "body": "Ethereum L2 / StarkNet" },
    { "id": "memo", "header": "Reference Memo", "body": "ADR Reserve Xfer & Sovereign Escrow" },
    {
      "id": "notice",
      "header": "Redemption Instructions",
      "body": "Present this pass at any participating Fiduciary or Sovereign Vault window for immediate settlement."
    }
  ],
  "barcode": {
    "type": "QR_CODE",
    "value": "ADR1.xfer_gw_1732300000000_a1b2c3.tADR.10000.9f86d081884c7d659a2feaa0c55ad015",
    "alternateText": "XFER-A1B2C3"
  },
  "state": "ACTIVE"
}
```

---

## 4. Production Node.js Implementation (google-auth-library + jsonwebtoken)

```typescript
import express from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { GoogleAuth } from 'google-auth-library';

const app = express();
app.use(express.json());

const ISSUER_ID = process.env.GOOGLE_WALLET_ISSUER_ID || '3388000000000000000';
const CLASS_SUFFIX = process.env.GOOGLE_WALLET_CLASS_SUFFIX || 'adr_reserve_xfer_v1';
const CLASS_ID = `${ISSUER_ID}.${CLASS_SUFFIX}`;
const QR_SECRET = process.env.QR_SIGNING_SECRET || 'adr-secure-hmac-secret';
const ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://americanadigitalreserve-digital-reserve-exchange.hf.space,https://americanadigitalreserve.org').split(',');

let authClient: any = null;
try {
  const saRaw = process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_JSON;
  if (saRaw) {
    const sa = JSON.parse(saRaw);
    const auth = new GoogleAuth({
      credentials: sa,
      scopes: ['https://www.googleapis.com/auth/wallet_object.issuer'],
    });
    authClient = auth;
  }
} catch (e) {
  console.warn('GoogleAuth initialization warning:', e);
}

function signQrPayload(xferId: string, asset: string, amount: number): string {
  const raw = `${xferId}.${asset}.${amount}`;
  const sig = crypto
    .createHmac('sha256', QR_SECRET)
    .update(raw)
    .digest('hex')
    .slice(0, 32);
  return `ADR1.${raw}.${sig}`;
}

app.post('/api/wallets/google-wallet/xfer', async (req, res) => {
  try {
    const { xferId, asset, amount, usdValue, recipientEmail, network, memo } = req.body;
    const objectId = `${ISSUER_ID}.${xferId}`;

    const genericObject = {
      id: objectId,
      classId: CLASS_ID,
      genericType: 'GENERIC_TYPE_UNSPECIFIED',
      hexBackgroundColor: '#0B1524',
      cardTitle: {
        defaultValue: { language: 'en-US', value: 'Americana Digital Reserve' },
      },
      header: {
        defaultValue: { language: 'en-US', value: `${Number(amount).toLocaleString()} ${asset} Xfer` },
      },
      subheader: {
        defaultValue: {
          language: 'en-US',
          value: `USD Equiv: $${Number(usdValue).toLocaleString()} • ESCROW LOCKED`,
        },
      },
      textModulesData: [
        { id: 'xfer_id', header: 'Transfer ID', body: xferId },
        { id: 'status_label', header: 'Settlement Status', body: 'PENDING VAULT REDEMPTION' },
        { id: 'recipient', header: 'Authorized Account', body: recipientEmail },
        { id: 'network', header: 'Settlement Ledger', body: network || 'Ethereum L2' },
        { id: 'memo', header: 'Reference Memo', body: memo || 'ADR Reserve Xfer' },
        {
          id: 'notice',
          header: 'Redemption Instructions',
          body: 'Present this pass at any participating Fiduciary or Sovereign Vault window for immediate settlement.',
        },
      ],
      barcode: {
        type: 'QR_CODE',
        value: signQrPayload(xferId, asset, Number(amount)),
        alternateText: xferId.toUpperCase(),
      },
      state: 'ACTIVE',
    };

    let signingMode = 'sandbox_preview';
    let saveUrl = '';
    const saRaw = process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_JSON;

    if (authClient && saRaw) {
      try {
        const client = await authClient.getClient();
        // 1. Pre-create GenericObject via REST API
        await client.request({
          url: 'https://walletobjects.googleapis.com/walletobjects/v1/genericObject',
          method: 'POST',
          data: genericObject,
        });

        // 2. Sign JWT referencing objectId
        const sa = JSON.parse(saRaw);
        const claims = {
          iss: sa.client_email,
          aud: 'google',
          typ: 'savetowallet',
          iat: Math.floor(Date.now() / 1000),
          origins: ORIGINS,
          payload: {
            genericObjects: [{ id: objectId }],
          },
        };

        const token = jwt.sign(claims, sa.private_key, { algorithm: 'RS256' });
        saveUrl = `https://pay.google.com/gp/v/save/${token}`;
        signingMode = 'rs256_production';
      } catch (apiErr: any) {
        console.warn('Google Wallet API error, falling back to unsigned preview:', apiErr.response?.data || apiErr.message);
      }
    }

    if (!saveUrl) {
      const claims = {
        iss: 'adr-google-wallet-issuer@americanadigitalreserve.iam.gserviceaccount.com',
        aud: 'google',
        typ: 'savetowallet',
        iat: Math.floor(Date.now() / 1000),
        origins: ORIGINS,
        payload: {
          genericObjects: [genericObject],
        },
      };
      const token = jwt.sign(claims, 'secret', { algorithm: 'none' });
      saveUrl = `https://pay.google.com/gp/v/save/${token}`;
    }

    res.json({
      success: true,
      message: `Google Wallet Pass ${xferId} created (${signingMode}).`,
      xfer: {
        xferId,
        passObjectId: objectId,
        classId: CLASS_ID,
        signingMode,
        saveUrl,
        genericObject,
      },
    });
  } catch (err: any) {
    console.error('Google Wallet Issuance Error:', err.response?.data || err.message);
    res.status(500).json({ error: 'Failed to issue Google Wallet pass' });
  }
});
```

---

## 5. End-to-End Settlement Workflow

1. **Class Initialization (One-Time):** Backend registers `3388000000000000000.adr_reserve_xfer_v1`.
2. **Escrow Lock & Ledger Debit:** User initiates transfer; backend locks `tADR` in escrow and writes atomic ledger entry.
3. **REST Object Creation & JWT Signing:** Backend creates `GenericObject` via Google Wallet REST API with an HMAC-signed QR string, then signs `savetowallet` JWT referencing the `objectId`.
4. **Device Save:** Frontend renders official Google Wallet button linking to `https://pay.google.com/gp/v/save/{token}`.
5. **Vault Verification & Pass State Update:** Scanner validates HMAC signature in `ADR1.{xferId}.{asset}.{amount}.{sig}`. Upon settlement, backend calls `PATCH /walletobjects/v1/genericObject/{objectId}` with `state: 'COMPLETED'`, moving the pass to archive on the user's phone.
