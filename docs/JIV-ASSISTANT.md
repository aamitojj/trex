# Jiv unified assistant — Beta 10

Open the floating Jiv button and choose Assistant. Ask naturally, for example:
- “What is my risk?” reads the current local paper session.
- “Study Bank of Baroda for five years daily” prepares a broker history collection.
- “Analyse the same stock for three years” prepares local archive analysis.
- “Add SBI to my watchlist” prepares a local watchlist change.
- “Get a quote for NSE:INFY” prepares a read-only broker request.
- “Search online for Bank of Baroda's latest announcements” prepares research.
- “Open account and sync” opens the relevant screen after selecting Open section.

## Shared workspace
The main process derives a typed, field-selected view from authoritative local state, the latest verified broker/CloudLink snapshots, setup, device approval, sync and backup status, sandbox state, history archive and schedule, draft, model settings and research metadata. Market Lab shares its displayed candle summary with explicit synthetic/imported labels. Focus and revisions are shared across sections; use the workspace stock selector and handoff buttons. Handoffs are explicit and never silently overwrite live order fields. Private broker credentials, server tokens, account identities, SSH paths, free-text notes, raw chart history and research chat are not copied into this hub. It is read-only except for focus. Broker snapshots include receipt times, not freshness guarantees.

## Language and actions
Local rules correct common misspellings and resolve supported stock aliases, exchange-qualified symbols, watchlist names and selected stock references. Conversation memory is local and bounded to 12 exchanges in the current run; use New chat to clear it. If unclear, Jiv asks for details or offers public search. Enable configured AI under Research options if needed; after native confirmation, only the public question is submitted to the configured model for enum-based classification. It does not receive the app snapshot. Understanding is not universal; unsupported requests require clarification. Model classifications can only return status/help/navigation/search, never arbitrary tools or order actions.

Collection, analysis, pause, watchlist changes, briefings, quotes, account refresh and explicit paper scenarios use fixed main-process methods. Proposals expire after two minutes, cannot be replayed, and require a native approval. The request's arguments are held in the main process; changing renderer arguments does not change the approved request. Jiv cannot directly submit, cancel, modify or retry a real order, run arbitrary shell commands, or purchase resources. Existing real-order controls remain separately gated. No profit guarantee.

## Web research
Search uses Firecrawl's v2 search endpoint with bounded limits and optional page Markdown. Choose Search web to review the exact public question; News is a stock-specific public search. The app attempts limited keyless search; quotas or availability may require a Firecrawl key in AI Research. If blocked, configure a key or use Open browser for public search (browser results are not imported automatically). Search sends no private TREX state or credentials as query text; obvious sensitive identifiers are rejected. Do not type passwords, account numbers, tokens or private portfolio details into a research question.

Standard mode selects relevant extracts and attaches numeric source references. Deep mode requests page excerpts, which may incur credits. Optional AI mode sends the approved public question and bounded untrusted source excerpts to the configured model; the source ID format is validated and invalid output falls back to extractive mode. No source text can invoke an action. Source links are restricted to public-looking HTTP(S) URLs, opened only on explicit click. Source summaries are not independent fact verification; dates may be missing, links may change, and news is not live broker pricing.

Research: https://docs.firecrawl.dev/api-reference/endpoint/search ; https://docs.firecrawl.dev/features/search ; https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html

## Verification
Automated tests mock provider responses and cover approved action arguments, replay/expiry/denial, privacy, trusted same-page navigation, malformed links, invalid citations, unavailable/empty search results, keyless path, natural-language commands and existing TREX features. Windows packaged smoke exercises the workspace IPC, local question and an actual historical worker using an isolated synthetic fixture, without using real broker credentials. Real Firecrawl quota and connectivity, local model behavior, broker entitlement, personal server/Google configuration and manual Windows acceptance must be verified by the owner.


## Beta 12 chat interface
The compact floating Jiv icon defaults to bottom left. Drag the launcher or header, or focus the grip and use arrow keys (Shift for larger steps). Click minus to minimize; use the three-dot menu to reset position, choose AI mode, start a new chat, or reveal the existing setup and trading tools. Only the position is stored on this device; the conversation is session-bound. Auto uses local TREX intents first, then connected AI where needed. AI chat answers general questions using the configured provider priority list, including failover if a provider fails. Local status/action routes and live-order safeguards are unchanged. Before transmitting to the AI, Jiv confirms the current public question and any recent AI-only chat context; private TREX status, model keys, and broker details are not supplied. No web access is assumed for AI chat; use Web search for current information.
