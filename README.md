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
- **Planning part way through a period:** type the month you are planning in and what is booked so far. The months before it are left to that one total, the plan runs from that month on, and the answer, the gap, the hires needed and the latest start months are all for the rest of the period. The page never reads your device's clock, so you pick the month.
- **Sales cycle lag:** whole months between a rep having capacity and the bookings landing. Bookings move later by the lag, anything that would land after the period ends is shown as its own figure and not counted, and the "too late" flags and latest start months move earlier to match.
- **Capacity by month:** reps on the team, ramped-equivalent reps, expected bookings, cumulative bookings and the target still to book.
- **More hires needed:** the gap divided by what one new hire adds before the period ends, rounded up, with the figure before rounding beside it.
- **The latest start for each hire:** worked backwards through the ramp from the end of the period. A table shows what a hire adds for each start month, and flags the months where it is already too late for a hire to help.
- **What-if:** type a different attainment or a different attrition, and see bookings, the gap and the hires needed beside the plan as typed. The short answer does not change.
- **The working:** the arithmetic behind the answer, one step to a line, on the page.
- **A chart and a table:** cumulative expected bookings for each month against the target as bars, with the same numbers in a table and in the chart's text label.
- **Copy summary as Markdown, Download results as CSV, Print:** for a doc, a sheet or a meeting. The example prints on three pages.
- **Copy link to these inputs:** a link that opens the page with the same numbers.
- **Two examples and Clear:** try it with made-up numbers, as a full year or three months in with a sales cycle lag, then start again.
- **Keyboard and screen reader friendly:** every field has a label, messages are announced, and wide tables scroll inside their own box. It works on a screen 360 pixels wide.

## Use it

Open the [live demo](https://shenrydev.github.io/sales-capacity-planner/), or download this repository and open `index.html`. There is nothing to install and nothing to build.

1. Type the first month of the period, the quota for a ramped rep and the attainment you expect. Results appear once those three are there.
2. Type the bookings target to see the gap.
3. Edit the ramp, or empty it if your reps are productive from the first month.
4. Type the fully ramped reps you have today, and add a row for each group of reps still ramping.
5. Optional: attrition, time to backfill, planned hires, seasonality, non-selling time, and the earliest month a new hire can start.
6. Optional, for a period already under way: the month you are planning in and what is booked so far. Type the team as it is in that month.
7. Optional: the sales cycle lag in whole months.
8. Optional: type a what-if attainment or attrition.
9. Read the short answer, then copy, download, print or share it.

Leave the planning month, booked so far and the lag blank and every figure is what it was before those fields existed. A link made before them opens to the same answer.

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
| Sales cycle lag | with a lag, bookings that land in a month = the ramped-equivalent reps of the month the lag earlier x one ramped rep's month x the landing month's seasonality factor |
| Lands after the period | the bookings of the last months' capacity that would land after the period ends. Not counted toward the target |
| Expected bookings | the sum of the months. With a planning month after the first month: booked so far + the sum of the months from the planning month on |
| Gap to target | target - expected bookings, when that is half a currency unit or more |
| What one new hire adds | the sum of that hire's months from the start month to the end of the period, with the same ramp, attrition and backfill. With a lag, only what lands before the period ends |
| More hires needed | gap / what one new hire adds, rounded up |
| Latest start for each hire | the latest months that still close the gap with that many hires, found from the last hire backwards |
| What-if | every figure above, worked out again with one number changed |

- **Ramped-equivalent reps:** two reps at 50% count as one. A rep who started two months before the period is in the third ramp month when it opens.
- **Attrition is spread evenly.** At 12% a year, 1% of a group leaves each month. At 100% a year the group is gone after twelve months. A leaver works through the month and is gone the next. Backfills and new hires can leave too.
- **Backfill:** with a time to backfill of 2, a seat is empty for two months and the new rep starts in the third. With 0, the new rep starts the next month. With the field blank, leavers are not replaced.
- **Rounding up leaves room.** If the gap takes 2.64 hires, three hires all starting in the first possible month add more than the gap. The last hire takes the latest start month that room allows, then the one before it, and the rest start in the first possible month.
- **Too late:** a start month is flagged when a hire who starts then adds nothing before the period ends, for example because the ramp starts at 0% and only one month is left. A lag makes that earlier by its own length: with a lag of 3, a hire who starts in the last three months lands nothing in the period.
- **Sales cycle lag:** one whole number of months, from 0 to 36, for every rep. With a lag of 2, March's bookings come from January's ramped-equivalent reps, at March's seasonality. Blank or 0 means bookings land in the month the capacity exists.
- **The months before the plan starts:** with a lag of 2, the first two months are booked by the team as it was in the two months before. The team you typed is taken back in time: the fully ramped reps were ramped, each group was that much earlier on the ramp, a group that had not started counts as nothing, and nobody who has since left is counted.
- **Booked so far:** the planning month must be after the first month of the period and inside it. Then the months before it are not worked out, the one booked so far total stands in for them as one row and one bar, and it is not spread over those months. The team, the ramp and attrition all count from the planning month. With no booked so far typed, those months count as zero, and the page says so. A planning month in the first month, before it or after the period ends is not used, and a booked so far total with no planning month is not used. The page says which.
- **A gap under half a currency unit is on plan.** Money is shown to the whole unit, so a smaller gap would read as zero.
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

### The same plan three months in, with a sales cycle lag

"Load a mid-period example" fills in the same made-up plan as it might look in April 2027: the month the plan is made in is April 2027, $1,050,000 is booked so far, the sales cycle lag is 2 months, and a new hire can start in May 2027 at the earliest. Everything else is the example above.

> Short by $1,247,571, counting $1,050,000 booked before Apr 2027. You need 6 more hires starting in May 2027 (5.94 before rounding up).

Planning from Apr 2027. Jan 2027 to Mar 2027 are not worked out, and $1,050,000 booked so far stands in for them. 9 months are left.

| Measure | Value |
|---|---|
| Period | Jan 2027 to Dec 2027 (12 months) |
| Planning from | Apr 2027 (9 months left) |
| Bookings target | $6,800,000 |
| Booked before Apr 2027 | $1,050,000 |
| Expected from Apr 2027 on | $4,502,429 |
| Expected bookings | $5,552,429 |
| Gap to target | $1,247,571 |
| One fully ramped rep, in an average month | $55,200 |
| Sales cycle lag | 2 months |
| Lands after the period, not counted | $884,220 |
| Reps on the team, first month planned | 10 |
| Reps on the team, last month | 9.74 |
| Ramped-equivalent reps, average over the months planned | 9.26 |
| Reps expected to leave in the months planned | 1.16 |
| Backfills that start in the months planned | 0.76 |
| More hires needed | 6 (5.94 before rounding up) |
| New hires start in | May 2027 |
| One new hire starting then adds | $210,019 |
| Last start month in which a new hire still adds bookings | Sep 2027 |

Months before Apr 2027 are not worked out. The first row is the total booked in them. With a sales cycle lag of 2 months, the bookings in a row come from the ramped-equivalent reps 2 months earlier, at the row's own seasonality. The first 2 months use the team as it was before Apr 2027.

| Month | Reps on the team | Ramped-equivalent reps | Expected bookings | Cumulative bookings | Target left |
|---|---|---|---|---|---|
| Booked before Apr 2027 |  |  | $1,050,000 | $1,050,000 | $5,750,000 |
| Apr 2027 | 10 | 8.5 | $347,760 | $1,397,760 | $5,402,240 |
| May 2027 | 9.88 | 8.89 | $441,600 | $1,839,360 | $4,960,640 |
| Jun 2027 | 9.75 | 9.26 | $563,040 | $2,402,400 | $4,397,600 |
| Jul 2027 | 9.75 | 9.38 | $392,472 | $2,794,872 | $4,005,128 |
| Aug 2027 | 9.75 | 9.53 | $357,903 | $3,152,775 | $3,647,225 |
| Sep 2027 | 9.75 | 9.47 | $569,819 | $3,722,594 | $3,077,406 |
| Oct 2027 | 9.74 | 9.43 | $526,103 | $4,248,698 | $2,551,302 |
| Nov 2027 | 9.74 | 9.43 | $574,824 | $4,823,522 | $1,976,478 |
| Dec 2027 | 9.74 | 9.42 | $728,907 | $5,552,429 | $1,247,571 |

One new hire who starts in May 2027 adds $210,019 by the end of Dec 2027, after ramp, attrition, backfill and the sales cycle lag of 2 months. $1,247,571 / $210,019 = 5.94, rounded up to 6. A hire who starts after Sep 2027 adds nothing in this period, because the bookings would land after it ends.

| If every new hire starts in | One hire adds | Hires needed |
|---|---|---|
| May 2027 | $210,019 | 6 (5.94 before rounding up) |
| Jun 2027 | $159,387 | 8 (7.83 before rounding up) |
| Jul 2027 | $99,015 | 13 (12.6 before rounding up) |
| Aug 2027 | $52,664 | 24 (23.69 before rounding up) |
| Sep 2027 | $19,079 | 66 (65.39 before rounding up) |
| Oct 2027 | $0 | Too late, adds nothing |
| Nov 2027 | $0 | Too late, adds nothing |
| Dec 2027 | $0 | Too late, adds nothing |

Working backwards from the end of the period, no hire can start later than May 2027 and still close the gap with 6 hires.

| Hire | Latest start month |
|---|---|
| Hires 1 to 6 | May 2027 |

The working for this plan, as the page shows it:

- One fully ramped rep, in an average month: $900,000 / 12 x 80% x (1 - 8%) = $55,200.
- Booked so far: $1,050,000 closed before Apr 2027. The plan is worked out for the 9 months from Apr 2027 to Dec 2027, with the team as it is in Apr 2027.
- Ramped-equivalent reps in Apr 2027: 5 ramped + 2 x 100% + 1 x 100% + 1 x 50% + 1 x 0% = 8.5.
- Sales cycle lag: bookings land 2 months after the capacity exists, at the seasonality of the month they land in. So Apr 2027 is booked by the team of Feb 2027, taken as the team typed was then.
- Ramped-equivalent reps in Feb 2027: 5 ramped + 2 x 75% + 1 x 50% + 1 x 0% = 7.
- Expected bookings in Apr 2027: 7 ramped-equivalent reps in Feb 2027 x $55,200 x 0.9 for seasonality = $347,760.
- Attrition: 15% a year / 12 = 1.25% of each group of reps leaves each month. Each seat is empty for 2 months, then filled by a rep at the first ramp month.
- Lands after the period: the capacity of Nov 2027 to Dec 2027 would book $884,220 after Dec 2027. It is not counted toward the target.
- The period: $1,050,000 booked so far + $4,502,429 from Apr 2027 on = $5,552,429. $6,800,000 - $5,552,429 = $1,247,571 short.
- More hires: one hire starting in May 2027 adds $210,019 that lands by the end of the period. $1,247,571 / $210,019 = 5.94, rounded up to 6.

With the lag left blank, the same mid-period plan reads "Short by $1,045,128, counting $1,050,000 booked before Apr 2027. You need 4 more hires starting in May 2027 (3.42 before rounding up)."

## Privacy

Nothing you type is sent anywhere, and the browser enforces that.

- There is no server, no login, no cookies, no storage and no analytics.
- The address bar does not change while you type. A link with your numbers is only built when you press "Copy link to these inputs".
- The numbers in a link sit after the `#`, the part of an address a browser never sends to a server. When someone opens the link, the page reads the numbers and removes them from the address.
- A link holds every number you typed: the target, the quota, the rates, the ramp, the team rows, the planned hires, the planning month, what is booked so far and the lag. Anyone you send it to can read them.
- The page never reads the clock on your device. The month a plan is made in is one you type. The same inputs always give the same answer.

Details and how to check it yourself are in [SECURITY.md](SECURITY.md).

## Limits

- It is arithmetic on your own numbers. It predicts nothing. If attainment, ramp or attrition turn out differently, so does the answer.
- There are no benchmarks in it. Every rate is one you type. The ramp the page starts with and the example's numbers are made up.
- One quota, one attainment and one ramp stand in for every rep. Segments, territories and tenure differ in real teams.
- Attrition is spread evenly over the year and over every group, in fractions of a rep. Real departures come one at a time and often in clusters.
- The sales cycle lag is one whole number of months for every rep and every deal. Real deals close over a spread of times.
- With a lag, the months before the plan starts use the team you typed, taken back in time. Reps who left before then are not known, so what they would have booked is not counted, and the fully ramped reps are taken as ramped all through those months.
- Booked so far is one total for the months before the planning month. Those months are not worked out and not split by month. Anything closed in the planning month itself belongs to the plan, not to the total, so leave it out.
- With a planning month, attrition and backfill count from that month. Seats left empty by earlier leavers are not known, so they are not backfilled.
- The latest start months assume the other hires start when the table says. Move one later and the gap opens again.
- When seasonality or attrition make a later start month worth more than the first possible one, the page names that later month as the one to start in.
- Each figure is rounded on its own for display, so a column can differ from a sum of the figures shown by 1.
- Sizes: a period from 1 to 36 months, a ramp of up to 36 numbers, 30 rows in each list, money up to 1,000,000,000,000, attainment up to 1,000%, 100,000 reps in a row, and a sales cycle lag of up to 36 months.
- Five currencies are offered. The currency changes the sign shown and nothing else. Nothing is converted.
- Nothing is saved. Close or reload the page and the numbers are gone, unless you copied a link or downloaded a file.

## Security

Nothing you type is sent anywhere, and the browser enforces that. A shared link carries the numbers in the link itself. Details and how to verify it are in [SECURITY.md](SECURITY.md).

## Run the tests

Needs Node 20 or newer. No install step.

```bash
node --test
```

There are 583 tests. They run on Linux and Windows on every push.

## Files

| File | What it is |
|---|---|
| `index.html` | The page |
| `capacity.js` | The math: ramp, attrition, backfill, seasonality, the sales cycle lag, booked so far, capacity by month, hires needed and the latest start for each. No DOM |
| `parse.js` | Reads a typed number, month or list, and refuses anything else. No DOM |
| `format.js` | Writes money, reps, percents and months |
| `share.js` | Packs the inputs into a link and reads them back, refusing anything malformed |
| `csv.js` | Writes CSV with formula cells made safe |
| `report.js` | Builds the verdict line, the rows of every table, the working, the Markdown summary and the CSV rows |
| `chart.js` | Draws the bars as plain SVG |
| `sample.js` | The two examples' made-up numbers, built into the page |
| `app.js` | Connects the fields to the math and writes the results |
| `guard.js` | Keeps the page hidden if another site tries to embed it |
| `style.css` | Styles, light and dark, and the print layout |
| `test/capacity.test.js` | Tests for the math, with cases worked by hand |
| `test/plan.test.js` | Tests for planning part way through a period and for the sales cycle lag, with cases worked by hand |
| `test/simulate.test.js` | A separate month by month simulation, compared with the math on 700 made-up plans from fixed seeds |
| `test/legacy.test.js` | Tests that links made before the planning month, booked so far and the lag existed still open to the same figures |
| `test/parse.test.js` | Tests for reading numbers, months and lists |
| `test/format.test.js` | Tests for money, reps and months |
| `test/csv.test.js` | Tests for the CSV writer |
| `test/share.test.js` | Tests for the link, with hostile input |
| `test/report.test.js` | Tests for the verdict, the tables, the working, the Markdown summary and the CSV rows |
| `test/sample.test.js` | Tests that the example gives the figures in this file |
| `test/security.test.js` | Tests that the security promises still hold, including a run of the page's scripts against hostile links and hostile typed text |

## More free GTM tools

This is one of a series of open source GTM tools. Each one is free, has no signup, and keeps your data on your machine. Three of them can optionally send text you pick to a model provider, with your own key, and only when you turn that on.

| Tool | What it does | Code |
|---|---|---|
| [Speed-to-Lead Calculator](https://seankhenry.com/tools/speed-to-lead-calculator) | How fast your team answers new leads, and what the delay costs. Runs in the browser. | [Source](https://github.com/shenrydev/speed-to-lead-calculator) |
| [CRM Dedupe Auditor](https://seankhenry.com/tools/crm-dedupe-auditor) | Finds likely duplicate records in a CRM export and says why each pair matched. Runs in the browser. | [Source](https://github.com/shenrydev/crm-dedupe-auditor) |
| [Rev Share and Payout Calculator](https://seankhenry.com/tools/rev-share-payout-calculator) | Partner payouts, tiers, holds and statements from one file. Runs in the browser. | [Source](https://github.com/shenrydev/rev-share-payout-calculator) |
| [Dedupe CLI](https://seankhenry.com/tools/dedupe-cli) | Finds duplicate records in a CRM export from the command line, and writes a cleaned copy. | [Source](https://github.com/shenrydev/Dedupe-CLI) |
| [GTM Agent Skills](https://seankhenry.com/tools/gtm-agent-skills) | Skills that teach a coding agent common RevOps jobs. | [Source](https://github.com/shenrydev/gtm-agent-skills) |
| [GTM MCP Server](https://seankhenry.com/tools/gtm-mcp-server) | A read-only local MCP server with tools for CRM exports. | [Source](https://github.com/shenrydev/GTMMCPserver) |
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
