#!/usr/bin/env node
'use strict';
const C = require('../calc.js');

const USAGE = `auction-bid: maximum bid, break-even bid and ROI for a foreclosure or sheriff sale

Usage:
  auction-bid --arv 250000 --repairs 40000 [options]

Options (amounts in dollars, percents as plain numbers):
  --arv N          after repair value
  --repairs N      rehab budget
  --liens N        senior liens that survive the sale
  --taxes N        back taxes and municipal charges you pay
  --premium P      buyer premium, % of the bid
  --transfer P     transfer or deed tax, % of the bid
  --closing N      fixed costs to take title
  --months N       holding months
  --monthly N      holding cost per month
  --selling P      selling costs, % of ARV
  --target X       margin:15 (% of ARV), roi:25 (% of cash in) or fixed:30000
  --opening N      published opening bid
  --bid N          also show the result of this bid
  --table          profit and ROI at bids around the maximum
  --json           machine-readable output

Inputs you leave out use the defaults of the web page.`;

const MAP = { arv: 'arv', repairs: 'repairs', liens: 'seniorLiens', taxes: 'backTaxes', premium: 'buyerPremiumPct',
  transfer: 'transferTaxPct', closing: 'closingCosts', months: 'holdingMonths', monthly: 'holdingPerMonth',
  selling: 'sellingPct', opening: 'openingBid' };

const fail = (m) => { console.error(m); process.exit(2); };
const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) { console.log(USAGE); process.exit(args.length ? 0 : 2); }

const input = {};
let bid = null, json = false, table = false;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--json') { json = true; continue; }
  if (a === '--table') { table = true; continue; }
  if (!a.startsWith('--')) fail(`Unexpected argument: ${a}`);
  const key = a.slice(2), val = args[++i];
  if (val === undefined) fail(`Missing value for ${a}`);
  if (key === 'target') {
    const m = /^(margin|roi|fixed):([\d.,$]+)$/.exec(val);
    if (!m) fail('Use --target margin:15, roi:25 or fixed:30000');
    input.targetMode = m[1]; input.targetValue = m[2];
  } else if (key === 'bid') bid = val;
  else if (MAP[key]) input[MAP[key]] = val;
  else fail(`Unknown option ${a}`);
  const v = key === 'target' ? input.targetValue : val;
  if (!isFinite(parseFloat(String(v).replace(/[$,\s]/g, '')))) fail(`Not a number: ${a} ${val}`);
}

const s = C.summary(input);
const usd = (v) => (v < 0 ? '-$' : '$') + Math.abs(Math.round(v)).toLocaleString('en-US');
const pct = (v) => (v === null ? 'n/a' : (v * 100).toFixed(1) + '%');
const atBid = bid !== null ? C.evaluate(s.input, bid) : null;
const rows = table ? C.sensitivity(s.input) : null;

if (json) {
  console.log(JSON.stringify({ input: s.input, maxBid: s.maxBid, breakEvenBid: s.breakEvenBid, seventyRule: s.seventyRule,
    verdict: s.verdict, atMax: s.atMax, atOpening: s.atOpening, atBid: atBid, table: rows }, null, 1));
} else {
  const o = s.input;
  const target = o.targetMode === 'fixed' ? usd(o.targetValue) + ' profit' :
    o.targetValue + '% ' + (o.targetMode === 'roi' ? 'ROI on cash in' : 'of ARV');
  console.log(`ARV ${usd(o.arv)}, repairs ${usd(o.repairs)}, target ${target}`);
  console.log(`Max bid          ${s.maxBid > 0 ? usd(s.maxBid) : 'none (no bid leaves the target profit)'}`);
  console.log(`Break-even bid   ${usd(s.breakEvenBid)}`);
  console.log(`70% rule         ${usd(s.seventyRule)}`);
  if (s.maxBid > 0) console.log(`At max bid       cash in ${usd(s.atMax.cashIn)}, profit ${usd(s.atMax.profit)}, ROI ${pct(s.atMax.roi)}`);
  if (s.verdict === 'below-opening') console.log(`Opening bid ${usd(o.openingBid)} is above your max bid.`);
  if (atBid) console.log(`At bid ${usd(atBid.bid)}  cash in ${usd(atBid.cashIn)}, profit ${usd(atBid.profit)}, ROI ${pct(atBid.roi)}`);
  if (rows) {
    console.log('\nBid           Profit        ROI');
    rows.forEach((r) => console.log(`${usd(r.bid).padEnd(13)} ${usd(r.profit).padEnd(13)} ${pct(r.roi)}${r.overMax ? '  over max' : ''}`));
  }
}
process.exit(s.verdict === 'ok' ? 0 : 1);
