# Payment Gateways

Toimi uses a modular payment gateway interface. Two implementations are included: Stripe (Custom accounts) and Mollie (Connect). Gateway credentials are stored in the database and managed via the Super Admin dashboard — zero payment-related env vars.

## Key Principles

- All payment operations go through the provider's API exclusively — no hosted payment pages, no provider widgets, no embedded components.
- Card details are tokenized client-side by the provider's JS library (Stripe.js / Mollie.js) and passed as a `cardToken` to the server. The user only sees the Toimi UI.
- Connected account onboarding is fully API-driven — admins fill in business details, identity, and bank account info within Toimi.
- Each gateway module declares a `configSchema` — the Super Admin dashboard renders a settings form from it, with separate test and live credential tabs.
- Each gateway module declares an `onboardingSchema` — the frontend renders the KYC form dynamically from this schema, enforcing required fields per provider.
- The only external redirect is 3DS authentication (card issuer's bank page) — a regulatory requirement, not a provider UI.

## Configuration

All gateway settings are managed in Super Admin → Payment Gateways. Each gateway has:

- Separate test and live credential tabs
- An active mode selector (test/live) controlling which credentials are used at runtime
- Enable/disable toggle — validation ensures required fields are filled before enabling
- Default toggle — only one gateway can be the default

Webhook URLs are displayed on each gateway card for easy copy-paste into the provider's dashboard:
- Platform: `POST /api/gateway/webhook/:name`
- Connect: `POST /api/gateway/webhook-connect/:name`

## Architecture

```
server/gateways/
├── paymentGateway.js       # Interface (JSDoc contract)
├── gatewayRegistry.js      # Registry: register, select, get gateway
├── configStore.js          # DB-backed config store
├── webhookHandlers.js      # Shared normalized webhook event handlers
├── stripe/
│   ├── stripeModule.js     # PaymentGateway implementation
│   ├── helpers.js          # SDK init, status mapping, account normalization
│   └── onboardingSchema.js # KYC field schema
└── mollie/
    ├── mollieModule.js     # PaymentGateway implementation
    ├── helpers.js          # SDK init, amount formatting
    └── onboardingSchema.js # KYC field schema
```

## Gateway Interface

Key methods on every gateway module:

| Method | Purpose |
|---|---|
| `configSchema` | Settings the gateway needs (rendered in Super Admin) |
| `onboardingSchema` / `getOnboardingSchema()` | KYC field schema for connected account onboarding |
| `webhookSignatureHeader` | HTTP header name for webhook signature verification |
| `createPaymentIntent` / `createSetupIntent` | Accept `cardToken` for API-only card payments |
| `createAccount` / `updateAccount` | Full connected account management via API |
| `upsertAccountPerson` / `listAccountPersons` | KYC person management (owners, directors) |
| `uploadAccountDocument` / `submitAccountDocument` | Identity verification documents |
| `getAccountRequirements` | Outstanding KYC requirements from the provider |
| `handleWebhook` / `handleConnectWebhook` | Normalize provider events into generic types |

## Adding a New Gateway

1. Create `server/gateways/<provider>/` with `<provider>Module.js`, `helpers.js`, and `onboardingSchema.js`
2. Implement all methods from `paymentGateway.js`
3. Declare `configSchema`, `onboardingSchema`, and `webhookSignatureHeader` on the module
4. Call `registerGateway('<provider>', module)` at the bottom of the module file
5. Import the module in `server/plugins/gateways.js`
6. Add the provider's SDK to `nitro.rollupConfig.external` in `nuxt.config.ts`
7. No other code changes needed — configure in Super Admin → Payment Gateways
