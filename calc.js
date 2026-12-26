/* Foreclosure auction bid math. No DOM, no dependencies. Works in the browser
 * (window.BidCalc) and in Node (require("./calc.js")). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.BidCalc = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DEFAULTS = {
    arv: 250000,            // after repair value, USD
    repairs: 40000,         // rehab budget, USD
    seniorLiens: 0,         // liens that survive the sale and must be paid off, USD
    backTaxes: 6000,        // delinquent property taxes and municipal charges, USD
    buyerPremiumPct: 0,     // auction buyer premium, % of the bid
    transferTaxPct: 1,      // transfer or deed tax paid by the buyer, % of the bid
    closingCosts: 2500,     // fixed costs to take title: deed recording, title search, eviction, USD
    holdingMonths: 6,
    holdingPerMonth: 1200,  // insurance, utilities, taxes, interest per month, USD
    sellingPct: 8,          // agent commission and seller closing costs, % of ARV
    targetMode: "margin",   // "margin" = % of ARV, "roi" = % of cash in, "fixed" = USD
    targetValue: 15,
    openingBid: 0           // published opening, upset or minimum bid, USD; 0 = unknown
  };

  function num(v, fallback) {
    if (v === null || v === undefined || v === "") return fallback;
    var n = typeof v === "number" ? v : parseFloat(String(v).replace(/[$,\s]/g, ""));
    return isFinite(n) ? n : fallback;
  }

  function normalize(input) {
    var o = {};
    input = input || {};
    Object.keys(DEFAULTS).forEach(function (k) {
      if (k === "targetMode") {
        o[k] = ["margin", "roi", "fixed"].indexOf(input[k]) >= 0 ? input[k] : DEFAULTS[k];
      } else {
        o[k] = Math.max(0, num(input[k], DEFAULTS[k]));
      }
    });
    return o;
  }

  /* Costs that do not depend on the bid. */
  function fixedCosts(o) {
    return o.repairs + o.seniorLiens + o.backTaxes + o.closingCosts + o.holdingMonths * o.holdingPerMonth;
  }

  /* Factor applied to the bid: bid plus buyer premium plus transfer tax. */
  function bidFactor(o) {
    return 1 + o.buyerPremiumPct / 100 + o.transferTaxPct / 100;
  }

  function netSale(o) {
    return o.arv * (1 - o.sellingPct / 100);
  }

  /* Result of buying at a given bid. */
  function evaluate(input, bid) {
    var o = normalize(input);
    bid = Math.max(0, num(bid, 0));
    var premium = bid * o.buyerPremiumPct / 100;
    var transfer = bid * o.transferTaxPct / 100;
    var holding = o.holdingMonths * o.holdingPerMonth;
    var cashIn = bid + premium + transfer + o.repairs + o.seniorLiens + o.backTaxes + o.closingCosts + holding;
    var selling = o.arv * o.sellingPct / 100;
    var profit = o.arv - selling - cashIn;
    var roi = cashIn > 0 ? profit / cashIn : 0;
    var years = o.holdingMonths / 12;
    var annualized = null;
    if (years > 0 && cashIn > 0 && 1 + roi > 0) annualized = Math.pow(1 + roi, 1 / years) - 1;
    return {
      bid: bid,
      premium: premium,
      transfer: transfer,
      holding: holding,
      selling: selling,
      cashIn: cashIn,
      profit: profit,
      roi: roi,
      annualizedRoi: annualized,
      marginOfArv: o.arv > 0 ? profit / o.arv : 0
    };
  }

  /* Highest bid that still leaves the target profit. Can be negative: then no bid works. */
  function maxBid(input) {
    var o = normalize(input);
    var k = bidFactor(o);
    var other = fixedCosts(o);
    var bid;
    if (o.targetMode === "roi") {
      bid = (netSale(o) / (1 + o.targetValue / 100) - other) / k;
    } else {
      var target = o.targetMode === "fixed" ? o.targetValue : o.arv * o.targetValue / 100;
      bid = (netSale(o) - other - target) / k;
    }
    return bid;
  }

  /* Bid at which profit is zero. */
  function breakEvenBid(input) {
    var o = normalize(input);
    return (netSale(o) - fixedCosts(o)) / bidFactor(o);
  }

  /* The common rule of thumb: 70% of ARV minus repairs, here also minus liens and taxes you inherit. */
  function seventyRule(input, pct) {
    var o = normalize(input);
    pct = num(pct, 70);
    return o.arv * pct / 100 - o.repairs - o.seniorLiens - o.backTaxes;
  }

  /* 2% of ARV rounded to 500, 1000, 2500, 5000, 10000 and so on. */
  function niceStep(v) {
    var steps = [500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000];
    for (var i = 0; i < steps.length; i++) if (v <= steps[i]) return steps[i];
    return steps[steps.length - 1];
  }

  /* Profit and ROI at bids around the maximum bid. */
  function sensitivity(input, opts) {
    opts = opts || {};
    var o = normalize(input);
    var mao = maxBid(o);
    var step = num(opts.step, 0);
    var rows = num(opts.rows, 9);
    if (!step) step = niceStep(o.arv * 0.02);
    var center = mao > 0 ? Math.round(mao / step) * step : 0;
    var start = Math.max(0, center - step * Math.floor(rows / 2));
    var out = [];
    for (var i = 0; i < rows; i++) {
      var bid = start + i * step;
      var r = evaluate(o, bid);
      r.overMax = bid > mao;
      r.belowOpening = o.openingBid > 0 && bid < o.openingBid;
      out.push(r);
    }
    return out;
  }

  function summary(input) {
    var o = normalize(input);
    var mao = maxBid(o);
    var verdict;
    if (mao <= 0) verdict = "no-bid";
    else if (o.openingBid > 0 && mao < o.openingBid) verdict = "below-opening";
    else verdict = "ok";
    return {
      input: o,
      maxBid: mao,
      breakEvenBid: breakEvenBid(o),
      seventyRule: seventyRule(o),
      atMax: evaluate(o, Math.max(0, mao)),
      atOpening: o.openingBid > 0 ? evaluate(o, o.openingBid) : null,
      verdict: verdict
    };
  }

  return {
    DEFAULTS: DEFAULTS,
    normalize: normalize,
    evaluate: evaluate,
    maxBid: maxBid,
    breakEvenBid: breakEvenBid,
    seventyRule: seventyRule,
    sensitivity: sensitivity,
    summary: summary,
    niceStep: niceStep
  };
});
