# foreclosure-auction-bid-calc

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/blureshot/foreclosure-auction-bid-calc)

A maximum bid calculator for sheriff sales, foreclosure auctions and tax deed sales. You enter the after repair value, repairs, the liens and taxes you take on with the property, buying and holding costs and the profit you want. It returns the highest bid that still leaves that profit, the break-even bid, ROI on the cash you put in and a table of profit at each step of the bidding.

**Open it:** https://blureshot.github.io/foreclosure-auction-bid-calc/

One HTML page, plain JavaScript, no dependencies, no tracking, nothing sent to a server. The numbers you enter are kept in the page URL, so a link reproduces the same calculation.

## Inputs

| Input | Meaning |
|---|---|
| After repair value (ARV) | What the property sells for once repaired |
| Repairs | Rehab budget |
| Opening or upset bid | The published minimum bid, if the county lists one. Used to flag deals where your maximum is below it |
| Senior liens that survive the sale | Mortgages or other liens you have to pay off after you buy |
| Back taxes and municipal charges | Delinquent taxes, water and sewer, code liens |
| Buyer premium, % of bid | Fee some online auctions add to the winning bid |
| Transfer or deed tax, % of bid | Paid by the buyer in many counties |
| Fixed costs | Title search, deed recording, eviction, lock change |
| Holding months, cost per month | Insurance, utilities, taxes and interest while you repair and sell |
| Selling costs, % of ARV | Agent commission and seller closing costs |
| Target | Profit as % of ARV, ROI as % of cash in, or a fixed dollar profit |

## Formulas

```
cash in  = bid × (1 + premium% + transfer%) + repairs + senior liens + back taxes + fixed costs + months × monthly cost
profit   = ARV × (1 - selling%) - cash in
ROI      = profit / cash in
annual   = (1 + ROI) ^ (12 / months) - 1

max bid (profit target P)  = (ARV × (1 - selling%) - other costs - P) / (1 + premium% + transfer%)
max bid (ROI target R)     = (ARV × (1 - selling%) / (1 + R) - other costs) / (1 + premium% + transfer%)
break-even bid             = max bid with P = 0
70% rule                   = 0.70 × ARV - repairs - senior liens - back taxes
```

"Other costs" are everything that does not depend on the bid: repairs, liens, taxes, fixed costs and holding.

The 70% rule is shown only for comparison. It ignores fees, selling costs and holding time.

## Things this does not know

Which liens survive a foreclosure sale depends on the state, the kind of sale and the lien itself. A mortgage foreclosure usually wipes out junior liens but not senior ones, and property tax liens and some federal and municipal liens can stay with the property. Redemption periods, occupancy and the condition of a house you cannot inspect are risks the formula does not price. Read the sale terms of the county and run a title search before bidding. This is a calculator, not legal or investment advice.

## Finding the sales

The calculator needs the numbers of one property. If you are looking for upcoming sheriff sales with their postponement history and amounts due, [CourtEquity](https://courtequity.com/?utm_source=github&utm_campaign=auction-bid-calc) tracks the public sheriff sale lists that counties publish and updates them daily.

## Run and test locally

```bash
git clone https://github.com/blureshot/foreclosure-auction-bid-calc
cd foreclosure-auction-bid-calc
node --test test/*.test.js        # Node 18 or newer
python3 -m http.server   # then open http://localhost:8000
```

`calc.js` has no DOM code and can be used on its own:

```js
const C = require("./calc.js");
C.maxBid({ arv: 250000, repairs: 40000, backTaxes: 6000, targetMode: "roi", targetValue: 25 });
```

## Command line

Node 18 or newer, no dependencies. Install with Homebrew:

```sh
brew install blureshot/tap/foreclosure-auction-bid-calc
auction-bid --arv 250000 --repairs 40000 --bid 120000
auction-bid --arv 180000 --repairs 25000 --taxes 4000 --target roi:25 --table
auction-bid --arv 250000 --repairs 40000 --json
```

Or run it from a clone:

```sh
git clone https://github.com/blureshot/foreclosure-auction-bid-calc
cd foreclosure-auction-bid-calc
node bin/auction-bid.js --help
```

`auction-bid --help` lists every option.

## Docker

Public image (`node:20-alpine`, runs as a non-root user):

```sh
docker run --rm ghcr.io/blureshot/foreclosure-auction-bid-calc --arv 250000 --repairs 40000 --bid 120000
docker run --rm ghcr.io/blureshot/foreclosure-auction-bid-calc --arv 180000 --repairs 25000 --taxes 4000 --target roi:25 --table
```

## License

MIT
