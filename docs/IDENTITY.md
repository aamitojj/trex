# TREX Identity & Cloud Sync (beta.7)

**Personal, single-owner, self-hosted.** This feature does not create or rent servers, create a Google project, register a broker IP, or enable real orders. It uses Google OpenID Connect and an encrypted, revisioned workspace on the existing private CloudLink server rather than Firebase/Firestore, to keep one authoritative owner and one order gateway. It requires no new npm server dependency. Real Google, VPS and broker acceptance tests have not been performed.

## 1. Configure Google and your existing server

1. Follow [CloudLink](CLOUDLINK.md) to provision a server you already control, verify its SSH host key, install Node 24, and run the loopback-only service. Use a reserved IPv4 that you personally register with your broker if live routing is permitted.
2. In your Google Cloud project, configure the OAuth consent screen and create a **Desktop app** OAuth client. If the project is in testing, add your own Google account as a test user. Only openid and email scopes are requested. See [desktop OAuth documentation](https://developers.google.com/identity/protocols/oauth2/native-app) and [OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect). Enable two-step verification or a passkey on your Google account; TREX cannot assert that Google challenged a second factor on each login.
3. On the server, stop TREX and back up its existing ledger files. In the root-only service environment, add the settings below. Generate each random 64-hex value independently on the server using openssl rand -hex 32. Preserve the original server ID when updating. Do not put actual values in GitHub, notes, or chats.

```
TREX_ACCOUNT_ENABLE=YES
TREX_GOOGLE_CLIENT_ID=<desktop-client-id>
TREX_GOOGLE_CLIENT_SECRET=<desktop-client-secret>
TREX_GOOGLE_OWNER_EMAIL=<your-lowercase-gmail-address>
# For a non-Gmail Google account, use a verified Google subject instead:
# TREX_GOOGLE_OWNER_SUB=<immutable-numeric-Google-subject>
TREX_DEVICE_RECOVERY=<independent-random-64-hex-token>
TREX_DATA_KEY=<independent-random-64-hex-AES-key>
TREX_BACKUP_DIR=/var/lib/trex-backups
TREX_BACKUP_KEY=<independent-random-64-hex-AES-key>
```

Use a separate mount or independently synchronized encrypted storage for the backup directory; the supplied unit creates a local folder, **not** an offsite backup service. Ensure the service user can write to it, and configure on-server monitoring. Back up keys separately in a secure password manager/offline vault; if lost, encrypted data is unrecoverable. Keep the static server identity and all keys private. Replace/reload the service unit when upgrading. Do not expose the Node loopback port publicly.

When identity is enabled, the old shared CloudLink token **no longer authorizes** /v1 requests. The legacy token is still required by configuration for compatibility, but is not a bypass. Approved, unexpired device sessions authorize CloudLink. Live mode still requires separate live authorization, registered IP, manual confirmation and existing caps. Never distribute your server's credentials to other people.

## 2. Sign in and sync

1. On Windows, connect your verified SSH tunnel or use a private trusted HTTPS endpoint. In TREX open **Account & Sync**, enter the endpoint and verified server ID, enter a recognizable device label and choose Sign in with Google. The first login requires the server recovery token; TREX opens the system browser, checks OAuth state, uses server-side PKCE and validates the signed Google identity, and pins the enrolled Google subject. No Google password or OTP is entered in TREX.
2. On a second PC, repeat Google sign-in without the recovery token. It appears as pending. Select its label in the approved PC's device list, verify it is yours, and approve it. Pending requests expire after 15 minutes. Approved sessions expire after seven days; sign in and approve again or use the protected recovery token. A recovery token plus the pinned Google account allows recovery if all devices are lost; keep the token offline.
3. Check **Remember session** for Windows OS-encrypted storage and **Automatically synchronize** for a 20-second background refresh. If secure storage is unavailable, use session-only sign-in. On restart, a remembered session attempts to reconnect; if SSH is needed, start the configured tunnel manually first. No automatic order retries occur.
4. The cloud workspace synchronizes watchlists, saved Tomorrow plans, explicitly saved planner preferences, nonsecret AI model selections, opt-in AI chat history (last 12 entries), saved learning summaries (last 20), and bounded local paper journal archives (up to 200 entries per local installation, up to 20 installations). Archived trade records are read-only, and active local paper orders and positions are **never restored from another device**. Use the remote CloudLink ledger for a common trading state. Drafts are loaded via Tomorrow → Load draft; saved planning preferences can be copied into the planner, not applied to server risk limits. Imported datasets, live broker tokens, provider API keys, Google tokens, SSH keys, and unsaved form fields are not synchronized. Do not put credentials or sensitive personal details in free-form notes or chat.
5. Watchlists are merged additively up to their validated cap; archive snapshots merge per installation. Concurrent edits to other fields require you to review local and cloud values and select a winner. A revision check rejects stale writes, and conflict resolution requires a fresh review if values change again. Signing out revokes the server session; “Forget locally” removes the remembered session but cannot revoke it when offline. Revoke a lost device from another approved device. Revocation cannot undo already transmitted broker orders.
6. **Connect authorized CloudLink** attaches the approved session to the existing shared order ledger; connect/reconcile manually before issuing orders. No local credentials are synchronized. A live preview is now associated with the approved device session; authorization and the halt state are checked again after broker preflight. Halt prevents new submissions, not broker fills or existing positions; manage actual positions in official Kite. Separate deliberately confirmed orders can still execute; deduplication only covers the same server order tag, not every similar-looking trade.

## 3. Encrypted broker vault (optional; live stays off by default)

Set a separate TREX_VAULT_KEY in the root-only service environment. Stop the service and use node cloud/admin.cjs vault-write with JSON on standard input containing **key**, **access**, and **account** values from your official broker session. Use a private local input mechanism and avoid shell history, public files, or chat. The environment must be loaded securely. Ensure broker-vault.enc is readable/writable only by the service owner. Rotate short-lived broker access tokens through the official login and repeat this offline step; no token refresh is automated. With a vault key configured, missing or invalid vault data fails closed; there is no fallback to plaintext credentials. API key/secret/access tokens are not synced. Older environment-variable live configuration remains supported when a vault key is not configured; remove old credential values when migrating.

## 4. Data and backup boundaries

- Account state, session hashes, bounded security activity and the workspace are in /var/lib/trex/account.enc by default. AES-256-GCM encrypts/authenticates them and binds them to the server ID. The broker vault is separate, using another key.
- Existing ledger.json and live-ledger.json remain separate, restrict permissions and use an encrypted disk/volume if available. They are not encrypted by this release at rest. Existing Windows paper-session and Tomorrow files also remain local JSON. Session and extra workspace cache are Windows OS-encrypted where supported; no plaintext fallback for the session. Device sign-out does not erase previously downloaded local data.
- The server attempts an encrypted daily snapshot of account/workspace and existing paper/live ledgers to the configured backup directory; checks hourly, retains roughly 30 daily copies, and reports status in TREX. The first snapshot each day is retained; the newest snapshot can be up to a day old. Failures do not enable orders or overwrite active ledgers. Do not rely on a folder on the same disk for disaster recovery.
- From a stopped, privately administered server with the environment securely loaded, run node cloud/admin.cjs backup-check /path/to/trex-YYYY-MM-DD.enc to authenticate a backup without printing private data. To restore only shared workspace data on the same enrolled server: node cloud/admin.cjs workspace-restore /path/to/backup.enc RESTORE_WORKSPACE_ONLY. This requires matching pinned owner, increments the current revision, and revokes all device sessions. It does not restore credentials, paper or live order ledgers. Re-enroll with the recovery token. Do not restore stale live order state: reconcile actual orders, positions and uncertain submissions in official Kite before any supervised ledger recovery.
- This is a single-writer private server, not a multi-tenant service. There is no automatic cross-region replication or failover. Backup status must be monitored and restore rehearsed before relying on it. Real Google, Windows, VPS, backup mount and live broker acceptance are still required.

## Release tests

Automated tests cover signed Google token verification (synthetic key), callback-state rejection, owner pinning, approval/revocation, legacy token denial, encrypted store tamper detection, backup authentication, multi-client merge/revision conflicts, session expiry, order preview ownership, revocation recheck and halt. No actual access tokens, Google project, broker order or VPS was used in development.

## Beta 8 guided alternative
Use the [Jiv Setup Assistant guide](SETUP.md) for native OAuth file import, fresh-server setup, host verification and remembered connections. Existing installations must not be overwritten by the fresh installer.
