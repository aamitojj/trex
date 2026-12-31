'use strict';
/**
 * TREX internal opening-signal context for NSE:BANKBARODA.
 * Paper research only. No live orders. No paid services.
 * Preserves the original strategy exactly:
 * deep single-stock study + after-market/pre-open/news known before decision cutoff
 * → buy / sell / abstain before regular open
 * → target ₹1000 net in first minutes/seconds against ₹1000 intended loss.
 * Abstain on missing or unreliable inputs. Never force a trade.
 */

const Pattern = require('./pattern-research.cjs');

const COSTS = {
  brokerage: 0.0003,
  stt: 0.00025,
  exchange: 0.0000297,
  sebi: 10 / 1e7,
  stamp: 0.00003,
  gst: 0.18
};

function roundTripCost(qty, buyPx, sellPx) {
  const bv = qty * buyPx, sv = qty * sellPx;
  const br = Math.min(COSTS.brokerage * bv, 20) + Math.min(COSTS.brokerage * sv, 20);
  const ex = COSTS.exchange * (bv + sv);
  const sebi = COSTS.sebi * (bv + sv);
  return br + COSTS.stt * sv + ex + sebi + COSTS.stamp * bv + COSTS.gst * (br + ex + sebi);
}

function slip(px) {
  return Math.max(0.05, 0.0005 * px);
}

function sizeForRisk(price, riskRupees = 1000, movePct = 0.01) {
  if (!price || price <= 0) return 0;
  return Math.max(1, Math.floor(riskRupees / (price * movePct)));
}

/**
 * Full analyzer-to-signal evaluation.
 * @param {object} ctx
 * @param {string} ctx.symbol
 * @param {number} ctx.prevClose
 * @param {object|null} ctx.auction
 * @param {string[]} ctx.news
 * @param {object|null} [ctx.study] - optional result from chart archive analysis
 * @param {number} [ctx.intendedRisk=1000]
 */
function evaluate(ctx) {
  const notice = 'Paper research only. Real pre-open auction snapshots + timestamped news required for non-abstain. No autonomous orders. Pattern observations are research leads only.';
  if (!ctx || ctx.symbol !== 'BANKBARODA') {
    return { decision: 'ABSTAIN', reason: 'Strategy is single-stock BANKBARODA only', score: 0, notice };
  }
  if (!ctx.auction || !ctx.auction.indicativePrice || !ctx.auction.matchedQty || !ctx.auction.timestamp) {
    return { decision: 'ABSTAIN', reason: 'Missing or unreliable pre-open auction inputs (indicative price, matched qty, timestamp)', score: 0, notice, studyUsed: !!ctx.study };
  }
  if (!Array.isArray(ctx.news)) {
    return { decision: 'ABSTAIN', reason: 'News context missing or not timestamped before cutoff', score: 0, notice, studyUsed: !!ctx.study };
  }

  const gap = (ctx.auction.indicativePrice - ctx.prevClose) / ctx.prevClose;
  let side = 'ABSTAIN';
  let reasonExtra = '';

  // Core gap fade rule (large gaps only)
  if (gap > 0.005) side = 'SELL';
  else if (gap < -0.005) side = 'BUY';

  // Optional pattern research enrichment (does not override abstain)
  let patternNote = null;
  if (ctx.study && side !== 'ABSTAIN') {
    const summary = Pattern.researchSummary(ctx.study);
    patternNote = summary.patternNotes;
    reasonExtra = ' Chart study attached (research only).';
  }

  if (side === 'ABSTAIN') {
    return { decision: 'ABSTAIN', reason: 'Gap too small or direction unclear after auction' + reasonExtra, score: 0, notice, studyUsed: !!ctx.study };
  }

  const px = ctx.auction.indicativePrice;
  const qty = sizeForRisk(px, ctx.intendedRisk || 1000, 0.01);
  const entrySlip = slip(px);
  const exitSlip = slip(px);
  const buyPx = side === 'BUY' ? px + entrySlip : px - entrySlip;
  const sellPx = side === 'BUY' ? px - exitSlip : px + exitSlip;
  const cost = roundTripCost(qty, buyPx, sellPx);

  return {
    decision: side,
    reason: `Auction gap ${(gap * 100).toFixed(2)}% with matched qty ${ctx.auction.matchedQty}. Sized for ₹${ctx.intendedRisk || 1000} risk. Round-trip cost ~₹${cost.toFixed(0)}.${reasonExtra}`,
    score: Math.min(1, Math.abs(gap) * 20),
    sizing: { qty, entryPrice: px, intendedRisk: ctx.intendedRisk || 1000 },
    costs: { roundTrip: cost, slippagePerSide: entrySlip },
    patternResearch: patternNote,
    notice
  };
}

module.exports = { evaluate, roundTripCost, slip, sizeForRisk };
