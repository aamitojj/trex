# Beta release verification
The beta remains a paper terminal with read-only real broker connectivity. No production order submissions.
- Node syntax and all regression tests, local p50/p95/p99 benchmark, Windows build and packaged startup smoke.
- Verify SHA256 and unsigned status. Windows SmartScreen may warn. Code signing and reviewed committed dependency lock remain required for production.
- Real account and demo broker credentials are not included. Validate with read-only or sandbox sessions, never real-money tests.
- Prior to production: broker/exchange permissions and static IP, quote freshness, margin and charge validation, exchange calendar, idempotency/reconciliation, partial-fill protective exits, rate budgets, independent kill/exit workflow, security review, Windows acceptance and signed binaries.
- AI endpoint/account testing, automated discovery, model installation and resumable research remain pending.
