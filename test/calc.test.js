"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("../calc.js");

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

const base = {
  arv: 200000, repairs: 30000, seniorLiens: 0, backTaxes: 0,
  buyerPremiumPct: 0, transferTaxPct: 0, closingCosts: 0,
  holdingMonths: 0, holdingPerMonth: 0, sellingPct: 0,
  targetMode: "fixed", targetValue: 20000, openingBid: 0
};

test("simple case: ARV minus repairs minus target profit", () => {
  near(C.maxBid(base), 150000);
});

test("profit at the maximum bid equals the fixed target", () => {
  const s = C.summary({ ...C.DEFAULTS, targetMode: "fixed", targetValue: 30000 });
  near(s.atMax.profit, 30000, 1e-6);
});

test("margin mode: profit at the maximum bid is that share of ARV", () => {
  const s = C.summary(C.DEFAULTS);
  near(s.atMax.profit, C.DEFAULTS.arv * C.DEFAULTS.targetValue / 100, 1e-6);
  near(s.atMax.marginOfArv, 0.15, 1e-9);
});

test("ROI mode: ROI on cash in at the maximum bid equals the target", () => {
  const s = C.summary({ ...C.DEFAULTS, targetMode: "roi", targetValue: 25 });
  near(s.atMax.roi, 0.25, 1e-9);
});

test("default inputs give the hand-checked maximum bid", () => {
  // (250000 * 0.92 - (40000 + 6000 + 2500 + 6 * 1200) - 37500) / 1.01
  near(C.maxBid(C.DEFAULTS), 136800 / 1.01);
});

test("buyer premium and transfer tax are paid on top of the bid", () => {
  const o = { ...base, buyerPremiumPct: 5, transferTaxPct: 1 };
  near(C.maxBid(o), 150000 / 1.06);
  const r = C.evaluate(o, 100000);
  near(r.premium, 5000);
  near(r.transfer, 1000);
  near(r.cashIn, 136000);
});

test("senior liens and back taxes lower the bid dollar for dollar", () => {
  const a = C.maxBid(base);
  const b = C.maxBid({ ...base, seniorLiens: 12000, backTaxes: 3000 });
  near(a - b, 15000);
});

test("holding costs scale with months", () => {
  const r = C.evaluate({ ...base, holdingMonths: 4, holdingPerMonth: 1500 }, 100000);
  near(r.holding, 6000);
  near(C.maxBid(base) - C.maxBid({ ...base, holdingMonths: 4, holdingPerMonth: 1500 }), 6000);
});

test("selling costs come out of ARV", () => {
  const r = C.evaluate({ ...base, sellingPct: 6 }, 100000);
  near(r.selling, 12000);
  near(r.profit, 200000 - 12000 - 130000);
});

test("break-even bid gives zero profit", () => {
  const be = C.breakEvenBid(C.DEFAULTS);
  near(C.evaluate(C.DEFAULTS, be).profit, 0, 1e-6);
  assert.ok(be > C.maxBid(C.DEFAULTS));
});

test("annualized ROI for a 6 month hold", () => {
  const r = C.evaluate({ ...base, holdingMonths: 6 }, 150000);
  near(r.roi, 20000 / 180000);
  near(r.annualizedRoi, Math.pow(1 + 20000 / 180000, 2) - 1);
  assert.equal(C.evaluate(base, 150000).annualizedRoi, null);
});

test("70% rule subtracts repairs and inherited liens", () => {
  near(C.seventyRule({ ...base, seniorLiens: 5000, backTaxes: 1000 }), 140000 - 30000 - 6000);
  near(C.seventyRule(base, 65), 130000 - 30000);
});

test("verdict: no bid when costs exceed the sale price", () => {
  const s = C.summary({ ...base, repairs: 190000 });
  assert.ok(s.maxBid < 0);
  assert.equal(s.verdict, "no-bid");
});

test("verdict: maximum bid below the published opening bid", () => {
  const s = C.summary({ ...base, openingBid: 160000 });
  assert.equal(s.verdict, "below-opening");
  near(s.atOpening.profit, 10000);
  assert.equal(C.summary({ ...base, openingBid: 90000 }).verdict, "ok");
});

test("input parsing: strings with $ and commas, negatives and junk", () => {
  const o = C.normalize({ arv: "$315,000", repairs: "-5", sellingPct: "abc", targetMode: "nope" });
  assert.equal(o.arv, 315000);
  assert.equal(o.repairs, 0);
  assert.equal(o.sellingPct, C.DEFAULTS.sellingPct);
  assert.equal(o.targetMode, "margin");
});

test("sensitivity table is centered on the maximum bid and flags rows", () => {
  const rows = C.sensitivity(C.DEFAULTS);
  assert.equal(rows.length, 9);
  assert.equal(rows[1].bid - rows[0].bid, 5000);
  const mao = C.maxBid(C.DEFAULTS);
  assert.ok(rows[0].bid < mao && rows[8].bid > mao);
  assert.ok(rows.every((r) => r.overMax === r.bid > mao));
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i].profit < rows[i - 1].profit);
});

test("sensitivity rows never go below zero and honor a custom step", () => {
  const rows = C.sensitivity({ ...base, repairs: 190000 }, { step: 1000, rows: 5 });
  assert.equal(rows[0].bid, 0);
  assert.deepEqual(rows.map((r) => r.bid), [0, 1000, 2000, 3000, 4000]);
});

test("nice step picks round numbers", () => {
  assert.equal(C.niceStep(300), 500);
  assert.equal(C.niceStep(5000), 5000);
  assert.equal(C.niceStep(7000), 10000);
});
