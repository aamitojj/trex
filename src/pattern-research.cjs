'use strict';
/**
 * TREX pattern research helpers for BANKBARODA opening study.
 * Paper research only. Observations and leads, never proven edges.
 * Does not replace the preserved opening strategy.
 * All outputs must be treated as hypotheses requiring real auction data + cost stress.
 */

function gapStats(sessions) {
  // sessions: array of {o, c, priorC?} sorted
  const gaps = [];
  for (let i = 1; i < sessions.length; i++) {
    const g = (sessions[i].o - sessions[i-1].c) / sessions[i-1].c;
    gaps.push({ gap: g, openToClose: (sessions[i].c - sessions[i].o) / sessions[i].o });
  }
  if (!gaps.length) return null;
  const abs = gaps.map(x => Math.abs(x.gap));
  const cont = gaps.filter(x => Math.sign(x.gap) === Math.sign(x.openToClose)).length;
  return {
    count: gaps.length,
    meanGapPct: gaps.reduce((s, x) => s + x.gap, 0) / gaps.length * 100,
    meanAbsGapPct: abs.reduce((s, x) => s + x, 0) / abs.length * 100,
    continuationRate: cont / gaps.length,
    note: 'Daily-proxy observation only. Not a live signal.'
  };
}

function volumeContext(sessions) {
  if (sessions.length < 20) return null;
  const vols = sessions.map(s => s.v);
  const mean = vols.reduce((a, b) => a + b, 0) / vols.length;
  const highVol = sessions.filter(s => s.v > mean * 1.5).length;
  return { meanVolume: mean, highVolumeSessions: highVol, note: 'Relative volume context for research.' };
}

function simplePatterns(sessions) {
  // Very light candlestick counts on complete sessions
  let hammers = 0, shootingStars = 0, doji = 0;
  for (const s of sessions) {
    const body = Math.abs(s.c - s.o);
    const range = s.h - s.l;
    if (range === 0) continue;
    const upper = s.h - Math.max(s.o, s.c);
    const lower = Math.min(s.o, s.c) - s.l;
    if (body / range < 0.1) doji++;
    else if (lower > body * 2 && upper < body) hammers++;
    else if (upper > body * 2 && lower < body) shootingStars++;
  }
  return { doji, hammers, shootingStars, note: 'Raw counts on available sessions. No predictive claim.' };
}

function researchSummary(study) {
  // study from jiv-history finish()
  const sessions = []; // caller would map eligible if needed
  return {
    symbol: study.symbol,
    completeSessions: study.completeSessions,
    metrics: study.metrics,
    openingObservations: study.openingObservations,
    patternNotes: [
      'Gap and residual stats are daily proxies until real pre-open auction series exist.',
      'Any pattern lead must be re-tested walk-forward with costs, slippage and genuine auction inputs.',
      'Default decision remains ABSTAIN without full after-market / pre-open / news context before cutoff.'
    ],
    notice: 'Research observations only. Not a forecast, not a trade signal, not proven profitability.'
  };
}

module.exports = { gapStats, volumeContext, simplePatterns, researchSummary };
