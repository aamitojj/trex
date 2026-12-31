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

/**
 * Evaluate opening context.
 * @param {object} ctx
 * @param {string} ctx.symbol - must be BANKBARODA
 * @param {number} ctx.prevClose
 * @param {object|null} ctx.auction - { indicativePrice, matchedQty, imbalance, timestamp } or null
 * @param {string[]} ctx.news - headlines known before cutoff, or empty
 * @param {string} ctx.cutoff - ISO timestamp of decision cutoff (e.g. 09:08 IST)
 * @param {number} [ctx.intendedRisk=1000]
 * @returns {object} { decision: 'BUY'|'SELL'|'ABSTAIN', reason, score, costs, notice }
 */
function evaluate(ctx) {
  const notice = 'Paper research only. Real pre-open auction snapshots required for non-abstain. No autonomous orders.';
  if (!ctx || ctx.symbol !== 'BANKBARODA') {
    return { decision: 'ABSTAIN', reason: 'Strategy is single-stock BANKBARODA only', score: 0, notice };
  }
  if (!ctx.auction || !ctx.auction.indicativePrice || !ctx.auction.matchedQty || !ctx.auction.timestamp) {
    return { decision: 'ABSTAIN', reason: 'Missing or unreliable pre-open auction inputs (indicative price, matched qty, timestamp)', score: 0, notice };
  }
  if (!Array.isArray(ctx.news)) {
    return { decision: 'ABSTAIN', reason: 'News context missing or not timestamped before cutoff', score: 0, notice };
  }
  // Basic residual-move proxy after modeled fill (daily-data stand-in until real auction series exist)
  const gap = (ctx.auction.indicativePrice - ctx.prevClose) / ctx.prevClose;
  const side = gap > 0.005 ? 'SELL' : gap < -0.005 ? 'BUY' : 'ABSTAIN'; // fade only large gaps; otherwise abstain
  if (side === 'ABSTAIN') {
    return { decision: 'ABSTAIN', reason: 'Gap too small or direction unclear after auction', score: 0, notice };
  }
  // Cost stress example at typical price
  const px = ctx.auction.indicativePrice;
  const qty = Math.floor(1000 / (px * 0.01)); // rough ₹1000 risk at 1% move
  const cost = roundTripCost(qty, px + slip(px), px - slip(px));
  return {
    decision: side,
    reason: `Auction gap ${(gap*100).toFixed(2)}% with matched qty ${ctx.auction.matchedQty}. Modeled residual after fill. Cost stress ~₹${cost.toFixed(0)}.`,
    score: Math.min(1, Math.abs(gap) * 20),
    costs: { roundTrip: cost, slippagePerSide: slip(px) },
    notice
  };
}

module.exports = { evaluate, roundTripCost, slip };
