# Sales Capacity Planner

[![Tests](https://github.com/shenrydev/sales-capacity-planner/actions/workflows/test.yml/badge.svg)](https://github.com/shenrydev/sales-capacity-planner/actions/workflows/test.yml)

How many reps do you need, hired by when, to hit the number?

Type your target, your quota, your ramp and your team, and get a one line answer with the working shown: capacity month by month, the gap to target, how many more hires close it, and the latest month each one can start.

It predicts nothing and uses no benchmarks. Every rate in it is one you type.

It runs entirely in your browser. No signup, no API keys, no tracking.

**[Try the live demo](https://shenrydev.github.io/sales-capacity-planner/)** or read about it on [the tool's page](https://seankhenry.com/tools/sales-capacity-planner).

## Screenshot

[![The results for the made-up example: the line "Short by $1,067,281. You need 3 more hires starting in Mar 2027 (2.64 before rounding up).", four figures, the four output buttons, a bar chart of cumulative expected bookings for each month against the target, and the first rows of the capacity by month table](screenshot.png)](https://shenrydev.github.io/sales-capacity-planner/)

The results for the built-in example, with made-up numbers, at 1280 pixels wide.

## What it does

- **A one line answer:** for the example it reads "Short by $1,067,281. You need 3 more hires starting in Mar 2027 (2.64 before rounding up)."
- **The target and the period:** a bookings target, the first month and the number of months, from 1 to 36 months. Left blank, the period is 12 months. A period can cross a year end.
- **What one rep books:** the quota for a fully ramped rep for a year, and the attainment you expect, which can be over 100%.
- **Ramp:** the percent of full productivity for each month on the team, as a list you edit. The list the page starts with, 0, 25, 50, 75, 100, is an example to edit, not a standard. Up to 36 numbers.
- **The team today:** a simple count of fully ramped reps, and a list of reps still ramping by the month they started, so each counts at the right point of the ramp.
- **Attrition and backfill:** the share of reps you expect to leave in a year, and how many months a seat stays empty before a new rep starts.
- **Planned hires:** a list of start months and counts.
- **Seasonality and non-selling time:** optional. Twelve weights, January to December, and a percent of the year spent not selling.
- **Capacity by month:** reps on the team, ramped-equivalent reps, expected bookings, cumulative bookings and the target still to book.
- **More hires needed:** the gap divided by what one new hire adds before the period ends, rounded up, with the figure before rounding beside it.
- **The latest start for each hire:** worked backwards through the ramp from the end of the period. A table shows what a hire adds for each start month, and flags the months where it is already too late for a hire to help.
- **What-if:** type a different attainment or a different attrition, and see bookings, the gap and the hires needed beside the plan as typed. The short answer does not change.
- **The working:** the arithmetic behind the answer, one step to a line, on the page.
- **A chart and a table:** cumulative expected bookings for each month against the target as bars, with the same numbers in a table and in the chart's text label.
- **Copy summary as Markdown, Download results as CSV, Print:** for a doc, a sheet or a meeting. The example prints on three pages.
- **Copy link to these inputs:** a link that opens the page with the same numbers.
- **Load an example and Clear:** try it with made-up numbers, then start again.
- **Keyboard and screen reader friendly:** every field has a label, messages are announced, and wide tables scroll inside their own box. It works on a screen 360 pixels wide.

## Use it

Open the [live demo](https://shenrydev.github.io/sales-capacity-planner/), or download this repository and open `index.html`. There is nothing to install and nothing to build.

1. Type the first month of the period, the quota for a ramped rep and the attainment you expect. Results appear once those three are there.
2. Type the bookings target to see the gap.
3. Edit the ramp, or empty it if your reps are productive from the first month.
4. Type the fully ramped reps you have today, and add a row for each group of reps still ramping.
5. Optional: attrition, time to backfill, planned hires, seasonality, non-selling time, and the earliest month a new hire can start.
6. Optional: type a what-if attainment or attrition.
7. Read the short answer, then copy, download, print or share it.

A month can be typed as `2027-03`, `3/2027` or `Mar 2027`. A list can use commas or spaces.

## How this is worked out

| Figure | Formula |
|---|---|
| One ramped rep, one month | quota for a year / 12 x attainment x (1 - non-selling time) |
| Ramp | the percent in the list for the month on the team, counted from the month the rep starts. After the last number, 100% |
| Ramped-equivalent reps | the sum over every group of reps of reps x ramp percent |
| Seasonality factor | its weight / the average of the twelve weights. With no weights, 1 |
| Expected bookings in a month | ramped-equivalent reps x one ramped rep's month x the month's seasonality factor |
| Attrition | each month, annual attrition / 12 of each group of reps leaves, counted on the size the group had when it joined the plan |
| Backfill | a new rep at the first ramp month, starting the months to backfill after the leaver's last month |
| Expected bookings | the sum of the months |
| Gap to target | target - expected bookings, when that is above zero |
| What one new hire adds | the sum of that hire's months from the start month to the end of the period, with the same ramp, attrition and backfill |
| More hires needed | gap / what one new hire adds, rounded up |
| Latest start for each hire | the latest months that still close the gap with that many hires, found from the last hire backwards |
| What-if | every figure above, worked out again with one number changed |

- **Ramped-equivalent reps:** two reps at 50% count as one. A rep who started two months before the period is in the third ramp month when it opens.
- **Attrition is spread evenly.** At 12% a year, 1% of a group leaves each month. At 100% a year the group is gone after twelve months. A leaver works through the month and is gone the next. Backfills and new hires can leave too.
- **Backfill:** with a time to backfill of 2, a seat is empty for two months and the new rep starts in the third. With 0, the new rep starts the next month. With the field blank, leavers are not replaced.
- **Rounding up leaves room.** If the gap takes 2.64 hires, three hires all starting in the first possible month add more than the gap. The last hire takes the latest start month that room allows, then the one before it, and the rest start in the first possible month.
- **Too late:** a start month is flagged when a hire who starts then adds nothing before the period ends, for example because the ramp starts at 0% and only one month is left.
- **Reps are counted in fractions.** 1.52 reps expected to leave is an expected loss, not a head count. Only the hires needed are rounded up to whole people.
- **Edge cases:** with no target it shows capacity alone. With a zero quota or zero attainment it says no number of hires is enough. A row that starts after the period ends is left out, and the page says so.

## The example

"Load an example" fills in made-up numbers: a target of $6,800,000 for the twelve months from January 2027, a quota of $900,000 a year, 80% attainment, a ramp of 0, 25, 50, 75, 100, 8% non-selling time, and seasonality weights of 0.8, 0.9, 1.1, 0.9, 1, 1.2, 0.8, 0.7, 1.1, 1, 1.1, 1.4. The team is 5 ramped reps, 2 who started in November 2026 and 1 who started in December 2026. Attrition is 15% a year with 2 months to backfill. One hire is planned for February 2027 and one for April 2027. A new hire can start in March 2027 at the earliest. The what-ifs are 70% attainment and 25% attrition.

> Short by $1,067,281. You need 3 more hires starting in Mar 2027 (2.64 before rounding up).

| Measure | Value |
|---|---|
| Period | Jan 2027 to Dec 2027 (12 months) |
| Bookings target | $6,800,000 |
| Expected bookings | $5,732,719 |
| Gap to target | $1,067,281 |
| One fully ramped rep, in an average month | $55,200 |
| Reps on the team, first month | 8 |
| Reps on the team, last month | 9.73 |
| Ramped-equivalent reps, average over the period | 8.59 |
| Reps expected to leave in the period | 1.52 |
| Backfills that start in the period | 1.1 |
| More hires needed | 3 (2.64 before rounding up) |
| New hires start in | Mar 2027 |
| One new hire starting then adds | $404,898 |
| Last start month in which a new hire still adds bookings | Nov 2027 |

### Capacity by month

| Month | Reps on the team | Ramped-equivalent reps | Expected bookings | Cumulative bookings | Target left |
|---|---|---|---|---|---|
| Jan 2027 | 8 | 6.25 | $276,000 | $276,000 | $6,524,000 |
| Feb 2027 | 8.9 | 6.91 | $343,413 | $619,413 | $6,180,587 |
| Mar 2027 | 8.79 | 7.8 | $473,806 | $1,093,219 | $5,706,781 |
| Apr 2027 | 9.78 | 8.19 | $406,755 | $1,499,974 | $5,300,026 |
| May 2027 | 9.76 | 8.59 | $474,358 | $1,974,332 | $4,825,669 |
| Jun 2027 | 9.75 | 9.01 | $597,089 | $2,571,420 | $4,228,580 |
| Jul 2027 | 9.74 | 9.21 | $406,898 | $2,978,319 | $3,821,681 |
| Aug 2027 | 9.74 | 9.44 | $364,654 | $3,342,973 | $3,457,027 |
| Sep 2027 | 9.74 | 9.42 | $572,280 | $3,915,253 | $2,884,747 |
| Oct 2027 | 9.73 | 9.42 | $519,712 | $4,434,965 | $2,365,035 |
| Nov 2027 | 9.73 | 9.41 | $571,256 | $5,006,221 | $1,793,779 |
| Dec 2027 | 9.73 | 9.4 | $726,498 | $5,732,719 | $1,067,281 |

### More hires, and the latest each can start

One new hire who starts in Mar 2027 adds $404,898 by the end of Dec 2027, after ramp, attrition and backfill. $1,067,281 / $404,898 = 2.64, rounded up to 3. A hire who starts after Nov 2027 adds nothing in this period.

| If every new hire starts in | One hire adds | Hires needed |
|---|---|---|
| Mar 2027 | $404,898 | 3 (2.64 before rounding up) |
| Apr 2027 | $354,202 | 4 (3.01 before rounding up) |
| May 2027 | $306,019 | 4 (3.49 before rounding up) |
| Jun 2027 | $256,555 | 5 (4.16 before rounding up) |
| Jul 2027 | $210,019 | 6 (5.08 before rounding up) |
| Aug 2027 | $159,387 | 7 (6.7 before rounding up) |
| Sep 2027 | $99,015 | 11 (10.78 before rounding up) |
| Oct 2027 | $52,664 | 21 (20.27 before rounding up) |
| Nov 2027 | $19,079 | 56 (55.94 before rounding up) |
| Dec 2027 | $0 | Too late, adds nothing |

Rounding up leaves some room, so not every hire has to start in Mar 2027. Working backwards from the end of the period, these are the latest start months that still close the gap with 3 hires.

| Hire | Latest start month |
|---|---|
| Hires 1 to 2 | Mar 2027 |
| Hire 3 | May 2027 |

### The what-if

| Measure | As typed | Attainment at 70% | Attrition at 25% a year |
|---|---|---|---|
| Attainment | 80% | 70% | 80% |
| Annual attrition | 15% | 15% | 25% |
| Expected bookings | $5,732,719 | $5,016,129 | $5,536,734 |
| Gap to target | $1,067,281 | $1,783,871 | $1,263,266 |
| More hires needed | 3 (2.64 before rounding up) | 6 (5.04 before rounding up) | 4 (3.24 before rounding up) |

### The working

- One fully ramped rep, in an average month: $900,000 / 12 x 80% x (1 - 8%) = $55,200.
- Ramped-equivalent reps in Jan 2027: 5 ramped + 2 x 50% + 1 x 25% = 6.25.
- Expected bookings in Jan 2027: 6.25 ramped-equivalent reps x $55,200 x 0.8 for seasonality = $276,000.
- Attrition: 15% a year / 12 = 1.25% of each group of reps leaves each month. Each seat is empty for 2 months, then filled by a rep at the first ramp month.
- The period: the months add up to $5,732,719. $6,800,000 - $5,732,719 = $1,067,281 short.
- More hires: one hire starting in Mar 2027 adds $404,898 by the end of the period. $1,067,281 / $404,898 = 2.64, rounded up to 3.

## Privacy

Nothing you type is sent anywhere, and the browser enforces that.

- There is no server, no login, no cookies, no storage and no analytics.
- The address bar does not change while you type. A link with your numbers is only built when you press "Copy link to these inputs".
- The numbers in a link sit after the `#`, the part of an address a browser never sends to a server. When someone opens the link, the page reads the numbers and removes them from the address.
- A link holds every number you typed: the target, the quota, the rates, the ramp, the team rows and the planned hires. Anyone you send it to can read them.
- The page never reads the clock on your device. The same inputs always give the same answer.

Details and how to check it yourself are in [SECURITY.md](SECURITY.md).

## Limits

- It is arithmetic on your own numbers. It predicts nothing. If attainment, ramp or attrition turn out differently, so does the answer.
- There are no benchmarks in it. Every rate is one you type. The ramp the page starts with and the example's numbers are made up.
- One quota, one attainment and one ramp stand in for every rep. Segments, territories and tenure differ in real teams.
- Attrition is spread evenly over the year and over every group, in fractions of a rep. Real departures come one at a time and often in clusters.
- Bookings land in the month the capacity exists. There is no sales cycle lag, so a new rep's first deals may close later than this shows.
- It does not know what is already booked. To plan the rest of a period, type what is left of the target and the months that are left.
- The latest start months assume the other hires start when the table says. Move one later and the gap opens again.
- When seasonality or attrition make a later start month worth more than the first possible one, the page names that later month as the one to start in.
- Each figure is rounded on its own for display, so a column can differ from a sum of the figures shown by 1.
- Sizes: a period from 1 to 36 months, a ramp of up to 36 numbers, 30 rows in each list, money up to 1,000,000,000,000, attainment up to 1,000%, and 100,000 reps in a row.
- Five currencies are offered. The currency changes the sign shown and nothing else. Nothing is converted.
- Nothing is saved. Close or reload the page and the numbers are gone, unless you copied a link or downloaded a file.

## Security

Nothing you type is sent anywhere, and the browser enforces that. A shared link carries the numbers in the link itself. Details and how to verify it are in [SECURITY.md](SECURITY.md).

## Run the tests

Needs Node 20 or newer. No install step.

```bash
node --test
```

There are 488 tests. They run on Linux and Windows on every push.

## Files

| File | What it is |
|---|---|
| `index.html` | The page |
| `capacity.js` | The math: ramp, attrition, backfill, seasonality, capacity by month, hires needed and the latest start for each. No DOM |
| `parse.js` | Reads a typed number, month or list, and refuses anything else. No DOM |
| `format.js` | Writes money, reps, percents and months |
| `share.js` | Packs the inputs into a link and reads them back, refusing anything malformed |
| `csv.js` | Writes CSV with formula cells made safe |
| `report.js` | Builds the verdict line, the rows of every table, the working, the Markdown summary and the CSV rows |
| `chart.js` | Draws the bars as plain SVG |
| `sample.js` | The example's made-up numbers, built into the page |
| `app.js` | Connects the fields to the math and writes the results |
| `guard.js` | Keeps the page hidden if another site tries to embed it |
| `style.css` | Styles, light and dark, and the print layout |
| `test/capacity.test.js` | Tests for the math, with cases worked by hand |
| `test/parse.test.js` | Tests for reading numbers, months and lists |
| `test/format.test.js` | Tests for money, reps and months |
| `test/csv.test.js` | Tests for the CSV writer |
| `test/share.test.js` | Tests for the link, with hostile input |
| `test/report.test.js` | Tests for the verdict, the tables, the working, the Markdown summary and the CSV rows |
| `test/sample.test.js` | Tests that the example gives the figures in this file |
| `test/security.test.js` | Tests that the security promises still hold, including a run of the page's scripts against hostile links and hostile typed text |

## More free GTM tools

This is one of a series of open source GTM tools. Each one is free, has no signup, and keeps your data on your machine.

| Tool | What it does | Code |
|---|---|---|
| [Speed-to-Lead Calculator](https://seankhenry.com/tools/speed-to-lead-calculator) | How fast your team answers new leads, and what the delay costs. Runs in the browser. | [Source](https://github.com/shenrydev/speed-to-lead-calculator) |
| [CRM Dedupe Auditor](https://seankhenry.com/tools/crm-dedupe-auditor) | Finds likely duplicate records in a CRM export and says why each pair matched. Runs in the browser. | [Source](https://github.com/shenrydev/crm-dedupe-auditor) |
| [Rev Share and Payout Calculator](https://seankhenry.com/tools/rev-share-payout-calculator) | Partner payouts, tiers, holds and statements from one file. Runs in the browser. | [Source](https://github.com/shenrydev/rev-share-payout-calculator) |
| [Dedupe CLI](https://seankhenry.com/tools/dedupe-cli) | Finds duplicate records in a CRM export from the command line, and writes a cleaned copy. | [Source](https://github.com/shenrydev/Dedupe-CLI) |
| [GTM Agent Skills](https://seankhenry.com/tools/gtm-agent-skills) | Twelve skills that teach a coding agent common RevOps jobs. | [Source](https://github.com/shenrydev/gtm-agent-skills) |
| [GTM MCP Server](https://seankhenry.com/tools/gtm-mcp-server) | A read-only local MCP server with thirteen tools for CRM exports. | [Source](https://github.com/shenrydev/GTMMCPserver) |
| [RevOps Plugin for Claude Code](https://seankhenry.com/tools/revops-plugin) | The skills, an analyst agent and the server in one install. | [Source](https://github.com/shenrydev/RevOpspluginforClaudeCode) |
| [Awesome GTM Engineering](https://seankhenry.com/tools/awesome-gtm-engineering) | A curated list of open source GTM tools, with the license on every entry. | [Source](https://github.com/shenrydev/awesome-gtm-engineering) |
| [Agent Guardrail Starter](https://seankhenry.com/tools/agent-guardrail-starter) | A plan, limits, approval, a receipt and an undo between an automated agent and changes to your CRM records. | [Source](https://github.com/shenrydev/agent-guardrail-starter) |
| [GTM Systems Scorecard](https://seankhenry.com/tools/gtm-systems-scorecard) | Grade your go-to-market systems in about five minutes and get a ranked list of your own gaps. Runs in the browser. | [Source](https://github.com/shenrydev/GTM-Systems-Scorecard) |
| [ICP Account Scorer](https://seankhenry.com/tools/icp-account-scorer) | Scores every account in a CSV from 0 to 100 against your ideal customer profile, with a tier and the reasons. Runs in the browser. | [Source](https://github.com/shenrydev/ICP-account-scorer) |
| [Reverse Funnel Calculator](https://seankhenry.com/tools/reverse-funnel-calculator) | Works backwards from a revenue target to the deals, meetings and leads it takes, and the latest date each must exist. Runs in the browser. | [Source](https://github.com/shenrydev/reverse-funnel-calculator) |
| [Pipeline Coverage Calculator](https://seankhenry.com/tools/pipeline-coverage-calculator) | Whether you have enough pipeline to hit the number, and how much more you need by when if you do not. Runs in the browser. | [Source](https://github.com/shenrydev/pipeline-coverage-calculator) |
| [Account Research Brief](https://seankhenry.com/tools/account-research-brief) | Turns what you paste about one account into a one-page brief with the same six sections, every signal quoted from your own text. Runs in the browser. | [Source](https://github.com/shenrydev/account-research-brief) |
| [Call Transcript to CRM Notes](https://seankhenry.com/tools/call-transcript-to-crm-notes) | Turns a sales call transcript into notes shaped for your CRM. | [Source](https://github.com/shenrydev/call-transcript-to-crm-notes) |
| [CAC Payback and LTV Calculator](https://seankhenry.com/tools/cac-payback-ltv-calculator) | Works out CAC payback and customer lifetime value from your own numbers. | [Source](https://github.com/shenrydev/cac-payback-ltv-calculator) |

## Contributing

Want to help? See [CONTRIBUTING.md](CONTRIBUTING.md). Fixes to the math, with a worked example, are welcome.

## License

[MIT](LICENSE). Built by [Sean Henry](https://seankhenry.com).
