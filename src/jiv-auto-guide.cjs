'use strict';
/**
 * TREX automatic guided mode.
 * Designed so the user does not need to learn the interface.
 * Paper research only. No autonomous live orders.
 * BANKBARODA opening strategy rules preserved.
 */

const Guide = require('./jiv-guide.cjs');

const flows = {
  firstRun: [
    { step: 'welcome', text: 'Welcome to TREX. This is a paper research terminal for BANKBARODA opening study. I will guide you. No real orders will be placed.' },
    { step: 'paper', text: 'You can practice locally with no account. Want me to show the planner and paper journal first?' },
    { step: 'research', text: 'To study BANKBARODA, collect historical candles then analyze. I can walk you through Stock Study when ready.' },
    { step: 'signal', text: 'Opening signal only becomes BUY/SELL if you supply real pre-open auction data and news. Otherwise it stays ABSTAIN.' }
  ],
  researchBankbaroda: [
    { step: 'collect', text: 'Go to Stock Study. Select NSE:BANKBARODA, choose years and interval, then Collect. I will explain each button.' },
    { step: 'analyze', text: 'After collection finishes, click Analyze. You get gap, range and opening-extension observations. These are research only.' },
    { step: 'signal', text: 'To evaluate a live opening, open the signal path and supply auction snapshot + news. Without them the result is ABSTAIN.' }
  ],
  planner: [
    { step: 'open', text: 'Open Trade Planner.' },
    { step: 'fill', text: 'Enter symbol, side, entry, stop, target. TREX sizes quantity for your paper risk.' },
    { step: 'review', text: 'Review the scenario. Paper only — nothing is sent to a broker.' }
  ]
};

function nextPrompt(flow = 'firstRun', stepIndex = 0) {
  const list = flows[flow] || flows.firstRun;
  const item = list[stepIndex] || null;
  if (!item) return { done: true, text: 'Guided flow complete. Ask me anything or say "guide me" to restart.' };
  return {
    done: false,
    step: item.step,
    text: item.text,
    nextIndex: stepIndex + 1,
    notice: 'Paper research only. JIV guides and calculates. It does not place orders.'
  };
}

function plainSummary(hubSnapshot) {
  const p = hubSnapshot?.paper || {};
  return `Paper capital ${p.capital ? '₹' + (p.capital/100).toFixed(0) : 'not set'}. Realized ${p.realized ? '₹' + (p.realized/100).toFixed(0) : '₹0'}. Watchlist ${p.watch?.length || 0} symbols. Everything is local paper until you connect broker or CloudLink.`;
}

module.exports = { flows, nextPrompt, plainSummary, explain: Guide.explain };
