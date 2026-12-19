# TREX | Intelligent Trading Terminal
Original standalone rebuild. Beta 0.1.0-beta.12 is a **paper-first** prototype with optional experimental personal-server live routing, not a production trading terminal. No JivBrowser source files are transferred.

## Run
Install Node.js 24 and npm; run `npm install`, `npm run check`, then `npm start`. Electron is pinned to 45.8.1. GitHub Actions builds and smoke-tests unsigned Windows packages. Local Kite access is read-only; CloudLink optionally supports separately authorized experimental live routing on the private server. Historical files can be imported locally.

## Available
Deterministic integer-paise planner, cost-adjusted sizing with no leverage assumed, session capital/risk checks, single simulated position, manually supplied ticks and exits, loss halt, watchlist, session journal, local persistence, simple red/dark desktop UI. Simulation ignores liquidity and assumes fills at manually supplied prices. Risk thresholds are not guaranteed losses; gaps may exceed them. A halted session cannot be reset through the current UI.

## Roadmap
- Licensed market data and read-only broker connection, then tested and explicitly enabled order routing.
- Pre-open and next-day planning, session calendar, charts, stock research, historical replay, realistic paper execution.
- Separate research process (Firecrawl), provider failover and token accounting, local models, source attribution.
- Persistent event journal, reconciliation, idempotency, multi-position risk, verified quote age, authenticated credentials and protected exits.
- Dependency lockfile, CI, security review, benchmark p50/p95/p99, signed Windows installer and portable build.

## Design references
- https://kite.trade/docs/connect/v3/orders/ (acknowledgement not a fill)
- https://kite.trade/docs/connect/v3/websocket/ (market and order events)
- https://kite.trade/docs/connect/v3/exceptions/ (broker rate limits and failures)
- https://support.zerodha.com/category/trading-and-markets/general-kite/kite-api/articles/static-ip (static IP requirements)
- https://www.electronjs.org/docs/latest/tutorial/security/ (isolated renderer, sandbox and restrictive CSP)
- https://releases.electronjs.org/release/v45.8.0 (runtime version)
No guaranteed returns or broker execution latency. Do not use for live trading.

## Alpha 2 visual identity
Custom bevelled metallic red/silver SVG icon family, original TX artwork cropped as a local window icon, angular vector wordmark, local Bahnschrift/Segoe UI typography, simplified three-step workspace and collapsible session settings. No icon libraries, web fonts, animations, or external asset downloads. Extra icons for future modules are assets only. Windows installer icon and runtime validation remain pending.

## Alpha 3 — market lab
Native canvas OHLC candlesticks, optional volume and SMA20, Wilder RSI14, candle inspection, 30–240 candle viewport, deterministic synthetic dataset, strict local CSV/Kite-style JSON import and chronological replay (start, previous, next, play/pause, speed and scrub). ISO timestamps shown in India time. Imported files are unverified and kept in renderer memory only. The market lab is view-only and cannot submit paper or live orders. Broker authentication, market WebSocket, licensed live feed, order routing and Windows packaging remain pending. Reference: https://kite.trade/docs/connect/v3/historical/ . No chart libraries or network calls added.

## Alpha 4 — TREX Connect
Read-only personal Kite login using existing access token or request-token exchange. The API secret and access token are never persisted. Windows OS-encrypted API key storage is optional and fails closed. Account snapshots (funds, positions, orders) and manually refreshed equity quotes, timeout, throttle, session expiry, 429 backoff. No live order write methods, automatic feed, or quote-to-order integration. Real broker authentication and Windows runtime remain untested. Documentation: https://kite.trade/docs/connect/v3/user/ and https://kite.trade/docs/connect/v3/exceptions/ .

## Alpha 5 — TREX Execute (paper)
Persistent single-position order lifecycle, simulated limit entries triggered by manually supplied quotes, cancel, kill, existing protective exits, request-ID deduplication, ledger consistency checks and local transition p50/p95/p99 (last 256 samples). No broker order submissions, partial fills, liquidity modelling, margin API check, streaming feed or live reconciliation. Broker acknowledgement and execution are distinct: https://kite.trade/docs/connect/v3/orders/ . Mock engine checks ran; Electron and Windows tests pending.

## Alpha 7 — Intelligence and Tomorrow
Session-only OpenAI/Groq/Ollama credentials and model selection, opt-in fallback on rate limits or service/network errors, bounded in-memory chat context, successful response token counts, Firecrawl v2 search excerpts with URLs and retrieval times. No order tools. Cloud providers may charge; keys are not persisted. Local model must already be installed; no auto download, background task resume or cancellation. Provider APIs mocked, not live verified. Docs: https://docs.firecrawl.dev/api-reference/endpoint/search and https://docs.ollama.com/api/chat and https://console.groq.com/docs/openai .
Tomorrow compares up to 20 manually supplied candidate scenarios, using current paper session capital/risk, estimated net reward/risk ordering, duplicate checks, local draft save/load and explicit copy to planner. No calendar validation, automated scanner, scheduling, order execution, or guaranteed profits. Independent scenarios must not be combined as simultaneous trades.

## Alpha 8 — TREX Learn
Long-only SMA crossover backtest on imported or synthetic history; next-bar entry, stop-first ambiguity, costs/slippage, equity and drawdown, recent candle metrics and paper-journal review. No liquidity simulation or trading forecast.

## Beta 1 — performance and release gate
Use Node 24: npm install, npm run check, npm run bench, npm run dist:win. Windows x64 NSIS installer and portable ZIP configured; unsigned. Tests, benchmark, isolated packaged smoke and SHA256 checksums are required before publication. No installed runtime or real-account verification in source-only development. Build does not enable production trading. See docs/RELEASE-GATE.md.

## Read-only market feed
Kite LTP WebSocket subscribes to the last verified NSE/BSE equity quote token. Bounded binary parser, receipt-age stale label, manual reconnect. No order routes, no automatic trading, and no claim that a recent receipt proves exchange freshness. Actual feed requires account entitlement and testing. https://kite.trade/docs/connect/v3/websocket/ .

## Beta 2 — broker sandbox
Separate Kite sandbox host with demo credentials (public demo app), request-token login, manual limit orders, explicit order refresh and cancellation of TREX-tagged open demo orders. Acknowledgement is not a fill; refresh after any submission. No production order writes. Actual sandbox login and real account tests pending. https://kite.trade/docs/connect/v3/sandbox/ .

## Beta 3 — margin preview and key fix
Uses /margins/orders calculation endpoint to estimate margin and charges for current paper scenario. No production order write route. Corrects Windows async key restoration. Real credentials remain untested.

## Beta 4 — CloudLink
Self-hosted remote paper engine over SSH tunnel or trusted HTTPS. Persistent revision and command receipts, client recovery across restart, egress IP diagnostics, round-trip latency, read-only standby health; no automatic write retries or promotion. [Deployment guide](docs/CLOUDLINK.md). No server provisioned or live-order routing. Windows and VPS runtime pending.

## Beta 5 — Managed SSH transport
Optional system OpenSSH tunnel with strict host-key checking, bounded reconnect, loopback binding, explicit health checks, and improved receipt-expiry race handling. No auto-retry of remote commands. HTTP auth and route regression tests added. No real VPS deployment or production order routes.

## Beta 6 — optional personal-server live order routing
Experimental, disabled-by-default live NSE/BSE MIS limit order module. Direct IPv4 broker requests originate on the user-controlled primary server. Separate authorization, explicit per-order confirmation, margin and account rechecks, gross notional/count caps, durable unique tags, unknown-result fencing, manual reconciliation and cancellation. No automatic protective exits, autonomous trading, or automatic failover. No live broker credentials used in development; deployment and live acceptance pending. See docs/CLOUDLINK.md.

## Beta 7 — identity, shared workspace and encrypted recovery

Google desktop OAuth (PKCE, nonce, signature and pinned owner identity), recovery-token enrollment, explicit device approval/revocation and expiring sessions, encrypted Windows remembered session, automatic revision-checked shared workspace sync and explicit conflict resolution, read-only archived paper journals, optional encrypted server-side broker vault, daily encrypted backup/status and supervised workspace-only recovery. Account-enabled servers reject the legacy shared CloudLink token. Live previews are bound to the device session with authorization and halt rechecks before submission. [Identity setup and limits](docs/IDENTITY.md). No real Google credentials, VPS deployment, broker acceptance, automatic protective orders, or production readiness claimed. Existing local paper and live ledgers remain separate.

## Beta 8 — Jiv Setup Assistant
Guided local/personal-server onboarding, native Google OAuth JSON and SSH key import, independently verified host trust, read-only server preflight and IPv4 check, approved fresh Ubuntu/Debian installation with generated server encryption/recovery configuration, secure remembered connection, bounded transport recovery, account attachment, device connection-profile sharing, backup/status strip, release checks, and an offline intent-based setup helper. No paid cloud provisioning or arbitrary command agent. Existing server upgrades require supervision. [Setup guide](docs/SETUP.md). Live routing remains off by default; real Google, VPS and broker acceptance pending.

## Jiv trading desk (Beta 9)

The compact floating Jiv bot now switches between Trading and Setup. Collect authenticated multi-year equity candles into a resumable local archive, study complete session statistics in an analysis worker, retrieve a quote briefing, explicitly search news with Firecrawl, and transfer user-entered scenarios into the planner or Tomorrow editor. Optional desktop-only pre/after-market refresh is read-only. See [Jiv guide](docs/JIV.md) for data permissions, schedules, storage and limitations. No order submission is exposed to Jiv.


## Unified Jiv workspace (Beta 10)
The floating Assistant uses a strictly field-selected workspace hub, selected stock handoffs, local English intent routing and bounded conversation memory. It understands common stock names, misspellings, numbers written in words and follow-up study requests. Optional configured models classify uncertain questions without receiving the app's private data. Public web search yields cited extractive answers, with optional page excerpts and model synthesis using only the approved public question and retrieved source text. Every action proposal is single-use, expires after two minutes, and requires native confirmation. No Jiv route submits, cancels or modifies live orders. See [JIV-ASSISTANT](docs/JIV-ASSISTANT.md) for capability, data and safety details.

Beta 11 includes the Beta 10 unified assistant and a same-document navigation IPC fix; the packaged test now navigates to Watchlist before checking the shared context.


## Beta 12 — Jiv Chat
Compact, original TREX chat widget starts in the bottom-left corner and can be moved by dragging the launcher or chat header, or with the keyboard arrow keys. The last position is stored locally and clamped to the available window. The chat has an independent scrolling conversation, persistent composer, minimized state, and a settings/tools drawer. Auto mode uses deterministic TREX commands first and the configured AI providers for other questions. AI Chat mode requests a general response from connected providers, with public conversational context and failover. TREX-only mode uses no AI model; live order controls remain independently gated. The custom bot avatar is bundled locally.
