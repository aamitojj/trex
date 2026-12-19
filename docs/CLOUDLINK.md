# TREX CloudLink — personal server
This is a single-owner remote paper engine with optional experimental live order routing and account sync. Live routing is disabled by default. Do not use a shared/public proxy or sell access. Confirm your own eligibility and registered static IP with Zerodha before enabling it.

## Linux VPS (Ubuntu/Debian, AMD64 or ARM64)
Use an existing server that you own/control, Node.js 24, a reserved public IP, and SSH key access. No cloud resources are created by TREX.
1. Copy the repository into /opt/trex using your normal SSH administration workflow. Install Node 24 yourself from a trusted distribution. No npm dependencies are needed for the server.
2. Create a dedicated system user: `sudo useradd --system --home /var/lib/trex --shell /usr/sbin/nologin trex`. Ensure /opt/trex is readable by trex, not writable by it.
3. Create /etc/trex (root only) and /etc/trex/cloud.env (root, chmod 600). Generate two random values locally: `openssl rand -hex 32` (token) and `openssl rand -hex 16` (server ID). Do not share or commit them. Set:
```
TREX_CLOUD_TOKEN=YOUR_64_HEX_TOKEN
TREX_SERVER_ID=YOUR_SERVER_ID
TREX_ROLE=primary
TREX_PORT=8787
TREX_DATA_DIR=/var/lib/trex
TREX_EXPECTED_IP=YOUR_RESERVED_IP
```
4. Copy cloud/trex-cloud.service to /etc/systemd/system/trex-cloud.service. Run `sudo systemctl daemon-reload && sudo systemctl enable --now trex-cloud`. Check `sudo systemctl status trex-cloud`. Node binds only 127.0.0.1. Do not open port 8787 on a public firewall.
5. From Windows PowerShell, use OpenSSH with verified host key: `ssh -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -L 18787:127.0.0.1:8787 YOUR_USER@YOUR_STATIC_IP`. Keep this terminal open. In TREX enter http://127.0.0.1:18787, the server ID and token. Re-run the tunnel from any permitted network after a disconnect. Do not disable SSH host-key checks.
6. Optional HTTPS: configure your own trusted TLS endpoint (e.g. Caddy reverse proxy with a valid DNS name to 127.0.0.1:8787) and firewall/access restrictions. Never expose plain HTTP on a non-loopback address. Prefer private SSH or VPN access over public exposure.
7. Click Check egress IP to explicitly call api.ipify.org from the server; compare with the expected IP and manually check Zerodha's developer console. This test does not prove broker whitelisting, permanent allocation, or IPv6 routing.
8. Optional second server: separate server ID, separate token, TREX_ROLE=standby. Read-only health monitoring, no state replication or automatic promotion. Never run two primary writers for one ledger. Manually reconcile and recover with operator supervision.
## Recovery
State, revision and receipts are in one atomically replaced ledger.json (Linux fsync). Back up when the service is stopped. Stale server.lock after an abnormal termination must be removed only after verifying no process is using the ledger; never delete it automatically. A failed persistence operation fences further writes. On network loss no write retry or automatic fallback: reconnect, check the recorded receipt and current revision. No live stops or autonomous trading are implemented.

## Managed tunnel in TREX
After verifying the SSH host fingerprint and setting up key/agent authentication outside TREX, open CloudLink → Managed SSH tunnel. Enter hostname/IPv4, SSH user and ports (22, 18787, 8787 defaults). Start tunnel, then apply the same server ID/token in connection settings. The tunnel uses strict host-key checking, loopback-only forwarding, batch mode, keepalive and bounded reconnect. Process-active status does not prove the port or server is healthy; refresh CloudLink. Host-key/auth/local-port errors stop retries. No passwords or private keys are stored. OpenSSH must be installed at the system path. If using non-default key files, load them in the SSH agent before use. The manual SSH command remains supported.

## Experimental live order module (disabled by default)
This is personal self-hosted manual order routing, not an automatic strategy or a service for others. Confirm Kite eligibility, static IPv4 registration, and broker permissions before enabling. Do not enable before independent review and demo/acceptance testing. Uses direct IPv4 TLS for broker and egress checks; an IP check cannot establish broker acceptance. In the root-only server environment, additionally set:
```
TREX_LIVE_ENABLE=YES_I_ACCEPT_LIVE_ORDERS
TREX_LIVE_TOKEN=<separate 64 hex random token>
TREX_KITE_KEY=<your key>
TREX_KITE_ACCESS=<current access token from official login>
TREX_KITE_ACCOUNT=<your broker client ID>
TREX_LIVE_MAX_ORDER=<maximum rupee notional per order>
TREX_LIVE_MAX_DAY=<maximum gross submitted rupee notional per day>
TREX_LIVE_MAX_COUNT=<maximum orders per day, 1–100>
```
Do not share credentials in chat or commit them. Restart service after rotating the short-lived access token. Only NSE/BSE MIS DAY LIMIT, manual exact confirmation, separate live token, account and margin revalidation, 60-second preview, persistent unique tag and unresolved-submission fence. No automatic exits, no automatic retry, no leverage sizing or guaranteed loss limit. Gross submission caps are not loss limits; manage positions and stop orders in official Kite, including when TREX is disconnected. Halt blocks new orders, not existing orders or positions. Cancellation only for reconciled open TREX-tagged orders. Unresolved requests may require manual broker support and offline ledger recovery; never delete ledger to bypass the fence. No automatic failover. Broker timestamps, holidays, intraday cutoff and partial fills are not automatically managed. Live server never delegates order decisions to AI. Use the separate live section in TREX after connecting the verified primary. Do not expose the server directly to public internet.

## Beta 7 — TREX Identity and Cloud Sync
The optional account-enabled server replaces shared-token CloudLink access with approved Google-authenticated device sessions. See [Identity setup](IDENTITY.md) for enrollment, workspace storage, backups, encrypted credential vault, device-bound order previews and important recovery limits. Existing legacy mode is still available only when account mode is not enabled.
