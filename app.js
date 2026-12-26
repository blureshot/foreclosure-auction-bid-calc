(function () {
  "use strict";
  var C = window.BidCalc;
  var form = document.getElementById("form");
  var $ = function (id) { return document.getElementById(id); };
  var KEYS = Object.keys(C.DEFAULTS);

  var usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  function money(v) { return usd.format(Math.round(v)); }
  function pct(v) { return v === null || !isFinite(v) ? "-" : (v * 100).toFixed(1) + "%"; }
  function text(id, v) { $(id).textContent = v; }

  function fill(values) {
    KEYS.forEach(function (k) { form.elements[k].value = values[k]; });
  }

  function read() {
    var o = {};
    KEYS.forEach(function (k) { o[k] = form.elements[k].value; });
    return o;
  }

  function fromUrl() {
    var p = new URLSearchParams(location.search);
    var v = {};
    KEYS.forEach(function (k) { v[k] = p.has(k) ? p.get(k) : C.DEFAULTS[k]; });
    var n = C.normalize(v);
    KEYS.forEach(function (k) { if (!p.has(k)) n[k] = C.DEFAULTS[k]; });
    return n;
  }

  function toUrl(o) {
    var p = new URLSearchParams();
    KEYS.forEach(function (k) { if (String(o[k]) !== String(C.DEFAULTS[k])) p.set(k, o[k]); });
    var q = p.toString();
    history.replaceState(null, "", q ? "?" + q : location.pathname);
  }

  var TARGET_LABEL = { margin: "Profit, % of ARV", roi: "ROI, % of cash in", fixed: "Profit, $" };

  function row(tbody, cells, cls) {
    var tr = document.createElement("tr");
    if (cls) tr.className = cls;
    cells.forEach(function (c, i) {
      var td = document.createElement(i === 0 && tbody.id === "breakdown" ? "th" : "td");
      td.textContent = c;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  }

  function render() {
    var raw = read();
    var s = C.summary(raw);
    var o = s.input;
    var r = s.atMax;
    text("targetLabel", TARGET_LABEL[o.targetMode]);

    text("rMax", s.maxBid > 0 ? money(s.maxBid) : "No bid");
    var verdict = $("rVerdict");
    verdict.className = "verdict " + s.verdict;
    if (s.verdict === "no-bid") {
      verdict.textContent = "Costs and target profit are higher than the net sale price. Lower the target, or this property does not work at any bid.";
    } else if (s.verdict === "below-opening") {
      verdict.textContent = "Your maximum is under the opening bid of " + money(o.openingBid) + ". At the opening bid the profit would be " + money(s.atOpening.profit) + " (" + pct(s.atOpening.roi) + " ROI).";
    } else {
      verdict.textContent = o.openingBid > 0 ? "Room above the opening bid: " + money(s.maxBid - o.openingBid) + "." : "Stop bidding above this amount.";
    }

    var ok = s.maxBid > 0;
    text("rProfit", ok ? money(r.profit) : "-");
    text("rRoi", ok ? pct(r.roi) : "-");
    text("rAnnual", ok ? pct(r.annualizedRoi) : "-");
    text("rCash", ok ? money(r.cashIn) : "-");
    text("rBreak", s.breakEvenBid > 0 ? money(s.breakEvenBid) : "No bid");
    text("rSeventy", s.seventyRule > 0 ? money(s.seventyRule) : "No bid");

    var bd = $("breakdown");
    bd.textContent = "";
    if (ok) {
      [["Bid", r.bid], ["Buyer premium", r.premium], ["Transfer tax", r.transfer], ["Repairs", o.repairs],
       ["Senior liens", o.seniorLiens], ["Back taxes", o.backTaxes], ["Fixed costs", o.closingCosts],
       ["Holding", r.holding], ["Cash in", r.cashIn], ["Selling costs", r.selling], ["Sale price (ARV)", o.arv],
       ["Profit", r.profit]].forEach(function (x) {
        row(bd, [x[0], money(x[1])], x[0] === "Cash in" || x[0] === "Profit" ? "total" : "");
      });
    }

    var sens = $("sens");
    sens.textContent = "";
    C.sensitivity(o).forEach(function (x) {
      var cls = (x.overMax ? "over" : "") + (x.belowOpening ? " under-open" : "");
      row(sens, [money(x.bid) + (x.belowOpening ? " (under opening)" : ""), money(x.cashIn), money(x.profit), pct(x.roi), pct(x.annualizedRoi), pct(x.marginOfArv)], cls.trim());
    });
    toUrl(o);
  }

  fill(fromUrl());
  form.addEventListener("input", render);
  form.addEventListener("change", render);
  $("reset").addEventListener("click", function () { fill(C.DEFAULTS); render(); });
  $("copy").addEventListener("click", function () {
    var done = function () { text("copied", "Copied."); setTimeout(function () { text("copied", ""); }, 2000); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(location.href).then(done, function () { text("copied", location.href); });
    } else {
      text("copied", location.href);
    }
  });
  render();
})();
