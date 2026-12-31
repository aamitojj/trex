'use strict';
/**
 * TREX / JIV in-app guide knowledge base.
 * Paper research terminal. Explains every major function and how to use it.
 * Does not place orders. Preserves BANKBARODA opening strategy constraints.
 */

const guides = {
  overview: {
    title: 'Overview',
    what: 'Workspace dashboard showing paper capital, daily risk, realized P/L, watchlist count, broker connection and CloudLink status.',
    how: [
      'Open TREX. The main panel shows current paper state.',
      'Values update when you change risk, add to watchlist or complete paper trades.',
      'Use it to confirm limits before planning any scenario.'
    ],
    tips: 'Everything shown is local paper state until you explicitly connect broker or CloudLink.'
  },
  planner: {
    title: 'Planner',
    what: 'Calculates position size from your paper capital, daily risk, entry, stop and target.',
    how: [
      'Enter symbol (e.g. NSE:BANKBARODA), side, entry, stop, target, tick size and goal.',
      'TREX computes quantity so the intended loss stays inside your daily risk.',
      'Review the scenario card. Recalculate after any change.',
      'Paper only — no order is sent.'
    ],
    tips: 'Always use realistic costs. The planner does not know live fills.'
  },
  learn: {
    title: 'Stock Study / Historical Archive',
    what: 'Collects and analyzes past candles for research statistics (gaps, range, opening extensions, SMA/ATR/RSI).',
    how: [
      'Choose NSE:SYMBOL, years (1–10) and interval.',
      'Click Collect. Progress shows monthly chunks.',
      'When complete, click Analyze to see observed statistics.',
      'Results are research observations only — not signals or forecasts.'
    ],
    tips: 'BANKBARODA opening research still needs real pre-open auction data before any non-abstain decision.'
  },
  markets: {
    title: 'Market Lab',
    what: 'Displays imported or synthetic candles with replay and basic indicators.',
    how: [
      'Load a symbol from the archive or use the demo.',
      'Scroll or replay candles. Indicators are calculated on the visible series.',
      'Synthetic data is never current market data.'
    ],
    tips: 'Use for visual review of past sessions only.'
  },
  connect: {
    title: 'Broker Connect (Kite)',
    what: 'Optional read-only connection to Zerodha Kite for account snapshot and quotes.',
    how: [
      'Enter your own API key in the official connect screen.',
      'Complete login in the browser.',
      'Use Refresh to pull funds, positions and orders.',
      'Use Quote for a timestamped price.'
    ],
    tips: 'Never type credentials in chat. Connection is for snapshots only.'
  },
  execution: {
    title: 'Paper Execution',
    what: 'Simulates entries and exits from user-supplied prices. No real-money effect.',
    how: [
      'After planning, open Paper Execution.',
      'Confirm the paper order. It is recorded in the local journal.',
      'Use Position panel to see simulated open trade.'
    ],
    tips: 'All fills are simulated. Journal P/L is not verified broker P/L.'
  },
  journal: {
    title: 'Journal',
    what: 'Local record of completed paper trades and realized P/L.',
    how: [
      'Completed paper exits appear automatically.',
      'Review win rate and net for research notes only.'
    ],
    tips: 'Not a substitute for broker contract notes.'
  },
  watch: {
    title: 'Watchlist',
    what: 'Stores symbols you want to study.',
    how: [
      'Add via the Watchlist screen or ask JIV to add a symbol.',
      'Symbols stay local until you sync via Account.'
    ],
    tips: 'Useful for keeping BANKBARODA and related names in view.'
  },
  tomorrow: {
    title: 'Tomorrow',
    what: 'Stores user-reviewed draft scenarios for the next session. Does not place orders.',
    how: [
      'Build candidates in the planner.',
      'Save the draft. Compare them later.',
      'Scheduler only refreshes data and briefings.'
    ],
    tips: 'No automatic orders are ever scheduled.'
  },
  setup: {
    title: 'JIV Setup',
    what: 'Guides Google OAuth, server connection and verified host setup for CloudLink.',
    how: [
      'Follow the official setup controls step by step.',
      'Import OAuth JSON only through the file picker.',
      'Confirm server fingerprint before trusting.'
    ],
    tips: 'Credentials never go through chat.'
  },
  identity: {
    title: 'Account & Sync',
    what: 'Device approval, shared watchlists, drafts, preferences and encrypted recovery.',
    how: [
      'Approve the device when prompted.',
      'Toggle auto-sync if you want multi-device paper state.',
      'Learning summaries can be stored for later review.'
    ],
    tips: 'Raw market-history archives stay local.'
  },
  cloudlink: {
    title: 'CloudLink',
    what: 'Optional private server with static IP for remote paper review and separately gated live review.',
    how: [
      'Complete setup first.',
      'Verify connection and IP.',
      'Remote paper state can be reconciled.'
    ],
    tips: 'Live review requires extra manual confirmation and is never automatic.'
  },
  intelligence: {
    title: 'AI Research',
    what: 'Optional Firecrawl web search and configured AI (OpenAI/Groq/Ollama) for explanations.',
    how: [
      'Approve the exact query before any external call.',
      'Source excerpts are returned for you to review.',
      'AI is never given your private workspace data.'
    ],
    tips: 'Use for public research only. Not a trading signal.'
  },
  opening: {
    title: 'BANKBARODA Opening Signal (Research)',
    what: 'Structured BUY / SELL / ABSTAIN for the preserved opening strategy.',
    how: [
      'Provide real pre-open auction data (indicative price, matched qty, timestamp) and news known before cutoff.',
      'Optionally attach a chart study.',
      'Call openingSignal. You receive sizing, costs and a decision or ABSTAIN.',
      'Without full inputs the result is always ABSTAIN.'
    ],
    tips: 'Paper research only. No live orders. Pattern notes never override the abstain rule.'
  }
};

function explain(id) {
  const g = guides[id] || guides.overview;
  return {
    title: g.title,
    what: g.what,
    how: g.how,
    tips: g.tips,
    notice: 'Paper research terminal. JIV explains functions and calculates scenarios. It does not place, modify or cancel orders.'
  };
}

function fullTour() {
  return Object.keys(guides).map(id => ({ id, title: guides[id].title, oneLine: guides[id].what }));
}

module.exports = { guides, explain, fullTour };
