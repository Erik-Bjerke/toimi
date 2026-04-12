# Push Notifications Setup

Toimi supports push notifications via two channels:

1. **FCM (Firebase Cloud Messaging)** — delivers to Android, iOS (via Capacitor), and web browsers via the [FCM HTTP v1 API](https://firebase.google.com/docs/cloud-messaging/send/v1-api).
2. **Web Push (VAPID)** — browser-native push subscriptions using the Push API and a service worker, used by the PWA.

Both channels coexist. FCM handles server-to-device delivery, while VAPID handles the browser subscription handshake.

---

## Table of Contents

- [Prerequisites](#prerequisites)
- [1. Firebase Project Setup](#1-firebase-project-setup)
- [2. Service Account Credentials (FCM HTTP v1)](#2-service-account-credentials-fcm-http-v1)
- [3. VAPID Keys (Web Push)](#3-vapid-keys-web-push)
- [4. Environment Variables](#4-environment-variables)
- [5. Service Worker Configuration](#5-service-worker-configuration)
- [6. Nuxt Runtime Config](#6-nuxt-runtime-config)
- [7. Testing Locally](#7-testing-locally)
- [8. Capacitor (Future Native Builds)](#8-capacitor-future-native-builds)
- [How It Works Internally](#how-it-works-internally)
- [Troubleshooting](#troubleshooting)
- [References](#references)

---

## Prerequisites

- A [Firebase](https://console.firebase.google.com/) project (free tier is fine)
- Node.js 22+ (already required by Toimi)
- HTTPS in any environment where you test web push (service workers require a secure context; `localhost` is exempt)

---

## 1. Firebase Project Setup

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a project (or use an existing one).
2. Navigate to **Project Settings → General** and note your **Project ID** (e.g. `toimi-prod-abc12`).
3. Go to **Project Settings → Cloud Messaging** and confirm that **Firebase Cloud Messaging API (V1)** is **Enabled**. If it shows "Disabled", click the three-dot menu and enable it.

> The old "Cloud Messaging API" in the Firebase Console should show as disabled — that's expected. Toimi uses the HTTP v1 API exclusively.

---

## 2. Service Account Credentials (FCM HTTP v1)

The v1 API authenticates via OAuth 2.0 using a **service account**. The `google-auth-library` package handles token acquisition and refresh automatically.

### Download the service account key

1. In the Firebase Console, go to **Project Settings → Service accounts**.
2. Click **Generate new private key** and confirm. A JSON file downloads.
3. Rename it to `fcm-service-account.json` and place it in the project root.

This file is already in `.gitignore` — it must never be committed.

### How authentication works

The notification service (`server/services/notificationService.js`) sends messages to:

```
POST https://fcm.googleapis.com/v1/projects/{FCM_PROJECT_ID}/messages:send
```

Each request includes a short-lived OAuth 2.0 bearer token:

```
Authorization: Bearer {ACCESS_TOKEN}
```

The `google-auth-library` obtains and caches this token from the service account credentials. It refreshes the token automatically before expiry.

### Providing credentials

There are two ways to provide the service account credentials:

**Option A — File path (recommended for local dev):**

```bash
GOOGLE_APPLICATION_CREDENTIALS=./fcm-service-account.json
```

The `google-auth-library` reads this environment variable automatically.

**Option B — Inline JSON (recommended for Docker / CI):**

```bash
FCM_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"...","private_key":"-----BEGIN PRIVATE KEY-----\n...","client_email":"..."}
```

The notification service checks for this variable and passes it directly to `GoogleAuth` as `credentials`. Use this when mounting files into a container is inconvenient.

If both are set, `FCM_SERVICE_ACCOUNT_JSON` takes precedence.

---

## 3. VAPID Keys (Web Push)

VAPID (Voluntary Application Server Identification) keys authenticate your server with browser push services (Google, Mozilla, Apple). They're a separate concern from FCM credentials.

### Generate a VAPID key pair

```bash
npx web-push generate-vapid-keys
```

Output:

```
=======================================

Public Key:
BNBnYTHlMDZRGlNOW3ulm...

Private Key:
abc123def456...

=======================================
```

- The **public key** goes to the client (exposed via Nuxt runtime config).
- The **private key** stays on the server (used to sign push payloads).

### Store the keys

Add both to your `.env`:

```bash
NUXT_PUBLIC_VAPID_PUBLIC_KEY=BNBnYTHlMDZRGlNOW3ulm...
VAPID_PRIVATE_KEY=abc123def456...
```

---

## 4. Environment Variables

Add these to your `.env` (see `.env.example` for the full template):

```bash
# ─── FCM HTTP v1 API ─────────────────────────────────────────────────────────

# Firebase project ID (from Firebase Console → Project Settings → General)
FCM_PROJECT_ID=your-firebase-project-id

# Path to the service account JSON key file
GOOGLE_APPLICATION_CREDENTIALS=./fcm-service-account.json

# OR inline the service account JSON (for Docker / CI):
# FCM_SERVICE_ACCOUNT_JSON={"type":"service_account","project_id":"...","private_key":"...","client_email":"..."}

# ─── VAPID (Web Push) ────────────────────────────────────────────────────────

# Public key — exposed to the browser via Nuxt runtimeConfig
NUXT_PUBLIC_VAPID_PUBLIC_KEY=BNBnYTHlMDZRGlNOW3ulm...

# Private key — server-only, used to sign push payloads
VAPID_PRIVATE_KEY=abc123def456...
```

| Variable | Where it's used | Required for |
|---|---|---|
| `FCM_PROJECT_ID` | `notificationService.js` — builds the v1 API URL | All push notifications |
| `GOOGLE_APPLICATION_CREDENTIALS` | `google-auth-library` — loads the service account from a file | All push notifications |
| `FCM_SERVICE_ACCOUNT_JSON` | Alternative to the file path above (inline JSON) | Containerised deployments |
| `NUXT_PUBLIC_VAPID_PUBLIC_KEY` | `useNotifications.js` — passed to `pushManager.subscribe()` | Web Push (PWA) |
| `VAPID_PRIVATE_KEY` | Server-side push payload signing | Web Push (PWA) |

---

## 5. Service Worker Configuration

Toimi uses `@vite-pwa/nuxt` which generates a service worker via Workbox. To handle incoming push events, you need a custom service worker snippet.

Create `public/custom-sw.js`:

```javascript
// custom-sw.js — push event handler for the PWA service worker

self.addEventListener('push', (event) => {
  if (!event.data) return

  const payload = event.data.json()
  const { title, body, data } = payload

  event.waitUntil(
    self.registration.showNotification(title || 'Toimi', {
      body: body || '',
      icon: '/icon-192x192.png',
      badge: '/badge-72x72.png',
      data: data || {},
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  const data = event.notification.data || {}
  const url = data.sessionId
    ? `/bookings/${data.sessionId}`
    : '/'

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(url) && 'focus' in client) {
          return client.focus()
        }
      }
      return clients.openWindow(url)
    })
  )
})
```

Then reference it in `nuxt.config.ts` under the PWA module options:

```typescript
pwa: {
  strategies: 'injectManifest',
  srcDir: 'public',
  filename: 'custom-sw.js',
  // ... other PWA options
}
```

If you're using the default `generateSW` strategy instead, inject the push handler via Workbox's `importScripts`:

```typescript
pwa: {
  workbox: {
    importScripts: ['/push-sw.js'],
  },
}
```

---

## 6. Nuxt Runtime Config

The VAPID public key is exposed to the client via Nuxt's auto-mapped runtime config. Any env var prefixed with `NUXT_PUBLIC_` is automatically available at `useRuntimeConfig().public.*`.

For `NUXT_PUBLIC_VAPID_PUBLIC_KEY`, the mapping is:

```
process.env.NUXT_PUBLIC_VAPID_PUBLIC_KEY  →  useRuntimeConfig().public.vapidPublicKey
```

No changes to `nuxt.config.ts` are needed — Nuxt handles this automatically. The composable `useNotifications.js` already reads it:

```javascript
applicationServerKey: useRuntimeConfig().public.vapidPublicKey
```

---

## 7. Testing Locally

### Quick test with cURL (FCM HTTP v1)

1. Get an access token from your service account:

```bash
node -e "
  import('google-auth-library').then(({ GoogleAuth }) => {
    const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/firebase.messaging'] });
    auth.getAccessToken().then(t => console.log(t));
  });
"
```

2. Send a test message:

```bash
curl -X POST \
  "https://fcm.googleapis.com/v1/projects/YOUR_PROJECT_ID/messages:send" \
  -H "Authorization: Bearer ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "message": {
      "token": "DEVICE_FCM_TOKEN",
      "notification": {
        "title": "Test from Toimi",
        "body": "Push notifications are working!"
      }
    }
  }'
```

### Browser testing

1. Start the dev server (`npm run dev`).
2. Open the app in Chrome and allow notifications when prompted.
3. Check the browser console for `[notifications] Push registration` logs.
4. Use the cURL command above with the token logged by the service worker registration.

> `localhost` is treated as a secure context by browsers, so HTTPS is not required for local testing.

---

## 8. Capacitor (Native Builds)

The `useNotifications.js` composable has full Capacitor support built in. It detects the native environment via `Capacitor.isNativePlatform()` and dynamically imports `@capacitor/push-notifications` — no conditional build steps needed.

### Setup

1. Install the Capacitor push plugin (compatible with Capacitor 8):

```bash
npm install @capacitor/push-notifications
npx cap sync
```

2. On iOS, upload an APNs key to Firebase (Firebase Console → Project Settings → Cloud Messaging → iOS app configuration → APNs Authentication Key).

3. On Android, place the `google-services.json` file from Firebase in the `android/app/` directory.

### How it works

- `checkSupport()` detects the Capacitor native shell and returns `true`.
- `registerPush()` calls `checkPermissions()` → `requestPermissions()` → `register()` using the official `@capacitor/push-notifications` API.
- `initListeners()` sets up `registration`, `registrationError`, `pushNotificationReceived`, and `pushNotificationActionPerformed` listeners.
- The `registration` listener sends the FCM/APNs token to the server via `POST /api/push/register`.

No server-side changes are needed — FCM handles the routing to APNs / Android push services transparently.

### Capacitor 8 compatibility

The composable uses the stable `@capacitor/push-notifications` API surface that is unchanged in Capacitor 8:

- `checkPermissions()` / `requestPermissions()` / `register()` / `unregister()`
- `addListener('registration', ...)` / `addListener('registrationError', ...)`
- `addListener('pushNotificationReceived', ...)` / `addListener('pushNotificationActionPerformed', ...)`

Capacitor 8 breaking changes (SPM default on iOS, edge-to-edge on Android, Node.js 22 requirement) do not affect the push notification plugin API.

---

## How It Works Internally

### Server side (`server/services/notificationService.js`)

```
sendToUser(userId, message)
  → fetch all FCM tokens for the user from PostgreSQL
  → for each token, call sendFcmMessage(token, message)
      → GoogleAuth.getAccessToken()  (cached, auto-refreshed)
      → POST https://fcm.googleapis.com/v1/projects/{id}/messages:send
           Authorization: Bearer {access_token}
           Body: { message: { token, notification: { title, body }, data } }
      → on UNREGISTERED / INVALID_ARGUMENT → remove stale token from DB
```

Key details:
- The `GoogleAuth` client is lazy-initialised once and reused across requests.
- Access tokens are cached by `google-auth-library` and refreshed ~5 minutes before expiry.
- All `data` values are coerced to strings (FCM v1 requirement).
- `null`/`undefined` data values are filtered out before sending.

### Client side (`app/composables/useNotifications.js`)

```
registerPush()
  → isNative()?
    YES → import('@capacitor/push-notifications')
        → checkPermissions() → requestPermissions() → register()
        → token delivered via 'registration' listener
    NO  → Notification.requestPermission()
        → navigator.serviceWorker.ready
        → pushManager.subscribe({ applicationServerKey: VAPID_PUBLIC_KEY })
        → extract token from subscription endpoint
  → POST /api/push/register { token, deviceInfo }
```

### Service worker (`public/custom-sw.js`)

```
push event → parse JSON payload → showNotification()
notificationclick → navigate to /bookings/{sessionId} or /
```

---

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `FCM_PROJECT_ID not configured` in server logs | Missing env var | Set `FCM_PROJECT_ID` in `.env` |
| `401 Unauthorized` from FCM v1 API | Bad or expired service account credentials | Re-download the service account JSON from Firebase Console. Verify `GOOGLE_APPLICATION_CREDENTIALS` points to the correct file. |
| `403 Forbidden` — "Cloud Messaging API has not been used" | FCM v1 API not enabled | Go to Firebase Console → Project Settings → Cloud Messaging → enable "Firebase Cloud Messaging API (V1)" |
| `UNREGISTERED` error | Device token is stale | The service automatically removes invalid tokens — no action needed |
| Browser never shows permission prompt | Not a secure context | Use HTTPS or `localhost` |
| `applicationServerKey` error in browser console | Missing or invalid VAPID public key | Check `NUXT_PUBLIC_VAPID_PUBLIC_KEY` is set and is a valid base64url string |
| Push works in Chrome but not Safari | Safari requires `userVisibleOnly: true` | Already set in `useNotifications.js` |
| Notifications arrive but no click action | Service worker missing `notificationclick` handler | Add `custom-sw.js` as described in [section 5](#5-service-worker-configuration) |
| `Could not load the default credentials` | No service account configured | Set `GOOGLE_APPLICATION_CREDENTIALS` or `FCM_SERVICE_ACCOUNT_JSON` |

---

## References

- [FCM HTTP v1 API — Send a message](https://firebase.google.com/docs/cloud-messaging/send/v1-api) (Firebase docs)
- [FCM HTTP v1 API — Authorize send requests](https://firebase.google.com/docs/cloud-messaging/auth-server) (Firebase docs)
- [google-auth-library for Node.js](https://github.com/googleapis/google-auth-library-nodejs) (GitHub)
- [Web Push — VAPID](https://web.dev/articles/push-notifications-web-push-protocol#vapid) (web.dev)
- [@vite-pwa/nuxt](https://vite-pwa-org.netlify.app/frameworks/nuxt) (Vite PWA docs)
- [Capacitor Push Notifications](https://capacitorjs.com/docs/apis/push-notifications) (Capacitor docs)
