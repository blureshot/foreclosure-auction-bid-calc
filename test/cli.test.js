"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const C = require("../calc.js");
const BIN = path.join(__dirname, "..", "bin", "auction-bid.js");
const run = (...a) => spawnSync(process.execPath, [BIN, ...a], { encoding: "utf8" });

test("CLI prints the same max bid as the library", () => {
  const r = run("--arv", "200000", "--repairs", "30000", "--target", "fixed:20000", "--taxes", "0", "--closing", "0",
    "--months", "0", "--selling", "0", "--transfer", "0");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Max bid\s+\$150,000/);
});

test("CLI JSON matches summary() with defaults", () => {
  const r = run("--json", "--arv", "250000");
  const j = JSON.parse(r.stdout);
  assert.ok(Math.abs(j.maxBid - C.maxBid(C.DEFAULTS)) < 1e-9);
});

test("CLI exits 1 when no bid works and 2 on bad input", () => {
  assert.equal(run("--arv", "50000", "--repairs", "60000").status, 1);
  assert.equal(run("--arv", "abc").status, 2);
  assert.equal(run("--target", "half:5").status, 2);
});
