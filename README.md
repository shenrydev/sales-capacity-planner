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
- **Teams or segments:** up to 6 teams, each with its own quota, attainment, ramp, reps, planned hires, departures, empty seats and cost, and its own target if you type one. Each team gets its own capacity and its own gap, and the teams are added up against the one overall target. With one team the page is what it always was.
- **Cost of the hires needed:** type the fully loaded cost of one rep for a year, and the page shows what the hires needed cost in the period beside the bookings they add in it, and the second divided by the first. Two plain figures and a ratio. It does not say what ratio is good.
- **Dated departures and empty seats:** list the reps you already know are leaving, by last month, and the seats that are empty now, by the month each is filled. They sit alongside the attrition percent, which stays spread evenly and stays the default. The page states which is in use: none, evenly spread, dated departures only, or both.
- **Sales cycle lag:** whole months between a rep having capacity and the bookings landing. Bookings move later by the lag, anything that would land after the period ends is shown as its own figure and not counted, and the "too late" flags and latest start months move earlier to match.
- **Capacity by month:** reps on the team, ramped-equivalent reps, expected bookings, cumulative bookings and the target still to book.
- **More hires needed:** the gap divided by what one new hire adds before the period ends, rounded up, with the figure before rounding beside it.
- **The latest start for each hire:** worked backwards through the ramp from the end of the period. A table shows what a hire adds for each start month, and flags the months where it is already too late for a hire to help.
- **What-if:** type a different attainment or a different attrition, and see bookings, the gap and the hires needed beside the plan as typed. The short answer does not change.
- **The working:** the arithmetic behind the answer, one step to a line, on the page.
- **A chart and a table:** cumulative expected bookings for each month against the target as bars, with the same numbers in a table and in the chart's text label.
- **Copy summary as Markdown, Download results as CSV, Print:** for a doc, a sheet or a meeting. The first example prints on three pages on A4 and on US Letter paper, the mid-period example on three on A4 and four on US Letter, and the two team example on four on both. On paper a wide table wraps its cells, so every column stays on the page.
- **Copy link to these inputs:** a link that opens the page with the same numbers.
- **Three examples and Clear:** try it with made-up numbers, as a full year, three months in with a sales cycle lag, or as two teams with a cost, a dated departure and two empty seats, then start again.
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
8. Optional: the fully loaded cost of one rep for a year, to see what the hires needed cost beside what they book.
9. Optional: reps you know are leaving, by last month on the team, and seats that are empty now, by the month each is filled.
10. Optional: type a what-if attainment or attrition.
11. Optional: press "Add a team" for each further team or segment, up to 6 in all, and type its quota and attainment. Type a target for each team if you want a gap for each. The bookings target in section 1 stays the overall target.
12. Read the short answer, then copy, download, print or share it.

Leave the planning month, booked so far, the lag, the cost, the departures, the empty seats and the further teams blank and every figure is what it was before those fields existed. A link made before them opens to the same answer, and the summary and the download for it are the same, character for character.

A month can be typed as `2027-03`, `3/2027` or `Mar 2027`. A list can use commas or spaces. A list of months with a count for each, such as departures, is typed as `2027-05 x 2, Jun 2027`, with commas between. A month with no count is one.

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
| Dated departure | a rep with a known last month counts as fully ramped through that month and is gone the next. The attrition percent runs on everyone else |
| Empty seat | a seat that is empty in the first month planned and filled in a month you name = a new rep who starts that month, at the first ramp month |
| Cost of the hires needed | hires needed x cost of one rep for a year / 12 x the months one such hire is on the team before the period ends, after attrition and backfill |
| Bookings added / cost | the bookings those hires add in the period / the cost of the hires needed |
| A team's gap | the team's target - the team's expected bookings |
| Overall expected bookings, with teams | the sum of the teams, plus booked so far if there is a planning month |
| Hires for the overall gap, with teams | for each team, the overall gap / what one new hire in that team adds, rounded up, as if every hire went into that one team |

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
- **Dated departures:** a departure of `2027-05` means the rep works through May and is gone in June. The reps come out of the fully ramped reps, earliest first. If a team has fewer fully ramped reps than departures, the rest are left out and the page says how many. A departure before the first month planned has already happened and one after the period changes nothing, so both are left out, and the page says so. Each seat is refilled by the same time to backfill as any other.
- **Which attrition is in use:** the page says it beside the fields and again above the plan in figures. With an attrition percent and dated departures both typed, both count: the dated reps leave on their months, and the percent is spread evenly over everyone else. To use the dated departures alone, empty the attrition percent.
- **Empty seats:** a seat filled in `2027-02` is a new rep who starts in February at the first ramp month, the same as a planned hire, and is counted on its own row. A seat filled before the first month planned is not empty, and one filled after the period stays empty all through it. Both are left out, and the page says so.
- **Cost:** the hires are costed as the short answer puts them, all starting in the month it names. A hire who starts in March of a calendar year plan is paid for ten months, less the share of those months lost to attrition and the empty months before a backfill. With a sales cycle lag the hire is still paid for every month on the team, and only the bookings that land in the period are set beside the cost. A cost of zero gives a cost of zero and no ratio.
- **Teams:** everything typed above the teams section is team 1. A later team counts once it has a quota and an attainment. A team with no ramp of its own uses team 1's. The period, the attrition percent, the time to backfill, seasonality, non-selling time, the lag, the earliest hire month, the planning month and booked so far are shared. The what-if attainment is used for every team.
- **The overall target with teams:** it is the one bookings target you type. It is not worked out from the team targets, and the page shows what the team targets add up to beside it.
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

### The same plan as two teams, with a cost, a dated departure and two empty seats

"Load a two team example" fills in made-up numbers. Team 1 is the example above with three additions: a rep costs $180,000 a year fully loaded, one fully ramped rep is known to be leaving after May 2027, and one seat that is empty in January is filled in February 2027. Team 2 is a made-up smaller segment: a quota of $500,000 a year, 85% attainment, a ramp of 0, 50, 100, 4 ramped reps, 1 rep who started in December 2026, 1 hire planned for March 2027, 1 empty seat filled in March 2027 and a cost of $130,000 a year. Team 1's own target is $6,800,000, team 2's is $2,600,000, and the overall target is $9,400,000.

> Short by $1,005,634 across 2 teams. Hired into one team alone, that is 3 more hires in team 1 starting in Mar 2027, or 4 in team 2 starting in Mar 2027.

Attrition in use: both. 1 rep leaves after the month named, and 15% a year is spread evenly over everyone else. To use the dated departures alone, empty the attrition percent.

| Measure | Value |
|---|---|
| Period | Jan 2027 to Dec 2027 (12 months) |
| Teams | 2 |
| Overall bookings target | $9,400,000 |
| The team targets add up to | $9,400,000 |
| Expected bookings | $8,394,366 |
| Gap to target | $1,005,634 |
| Reps in all teams, first month | 13 |
| Reps in all teams, last month | 17.51 |
| Ramped-equivalent reps, average over the period | 15.06 |
| Reps expected to leave in the period | 3.61 |
| Backfills that start in the period | 2.87 |
| Attrition in use | Dated departures and evenly spread |
| Reps who leave on a dated departure in the period | 1 |
| Empty seats filled in the period | 2 |

Each team is worked out on its own, with its own quota, attainment, ramp, reps, hires, departures and empty seats. The period, attrition, backfill, seasonality, non-selling time and the sales cycle lag are the same for every team. A team's gap is against the target typed for that team. The overall gap is against the one overall target, which is not taken from the team targets.

| Team | One ramped rep, average month | Reps, first month | Ramped-equivalent reps, average | Expected bookings | Team target | Gap to team target | More hires for the team's own gap |
|---|---|---|---|---|---|---|---|
| Team 1 | $55,200 | 8 | 8.92 | $5,978,534 | $6,800,000 | $821,466 | 3 (2.03 before rounding up) starting in Mar 2027 |
| Team 2 | $32,583 | 5 | 6.14 | $2,415,832 | $2,600,000 | $184,168 | 1 (0.67 before rounding up) starting in Mar 2027 |
| All teams |  | 13 | 15.06 | $8,394,366 |  |  |  |

| Month | Reps on the team | Ramped-equivalent reps | Expected bookings | Cumulative bookings | Target left |
|---|---|---|---|---|---|
| Jan 2027 | 13 | 10.75 | $393,300 | $393,300 | $9,006,700 |
| Feb 2027 | 14.85 | 11.86 | $488,826 | $882,126 | $8,517,874 |
| Mar 2027 | 16.68 | 12.95 | $665,042 | $1,547,168 | $7,852,832 |
| Apr 2027 | 17.63 | 14.51 | $602,922 | $2,150,090 | $7,249,910 |
| May 2027 | 17.59 | 16.09 | $736,109 | $2,886,199 | $6,513,801 |
| Jun 2027 | 16.57 | 15.72 | $859,651 | $3,745,850 | $5,654,150 |
| Jul 2027 | 16.56 | 15.91 | $581,419 | $4,327,270 | $5,072,730 |
| Aug 2027 | 17.56 | 16.12 | $517,172 | $4,844,442 | $4,555,558 |
| Sep 2027 | 17.54 | 16.35 | $826,813 | $5,671,255 | $3,728,745 |
| Oct 2027 | 17.52 | 16.58 | $764,264 | $6,435,519 | $2,964,481 |
| Nov 2027 | 17.52 | 16.81 | $854,355 | $7,289,874 | $2,110,126 |
| Dec 2027 | 17.51 | 17.03 | $1,104,492 | $8,394,366 | $1,005,634 |

The overall gap is $1,005,634. Each row closes all of it with hires in that one team, all starting in the month named: the gap / what one new hire in that team adds before the period ends, rounded up. Hires split between teams are not worked out. The start months one by one and the latest start for each hire are shown for a plan with one team.

| All the hires in | One hire adds | Hires needed | Starting in |
|---|---|---|---|
| Team 1 | $404,898 | 3 (2.48 before rounding up) | Mar 2027 |
| Team 2 | $273,672 | 4 (3.67 before rounding up) | Mar 2027 |

Cost in the period = the hires x the cost of a rep for a year / 12 x the months one such hire is on the team before the period ends, after attrition and backfill. It sits beside the bookings those same hires add in the period. Both are for the hires all starting in the month named. The last figure is the bookings divided by the cost. It is a division and nothing more: this page does not say what ratio is good.

| For | Hires | Starting in | Cost in the period | Bookings added in the period | Bookings added / cost |
|---|---|---|---|---|---|
| The overall gap, all hires in team 1 | 3 | Mar 2027 | $440,183 | $1,214,693 | 2.76 |
| The overall gap, all hires in team 2 | 4 | Mar 2027 | $423,880 | $1,094,687 | 2.58 |
| Team 1's own gap | 3 | Mar 2027 | $440,183 | $1,214,693 | 2.76 |
| Team 2's own gap | 1 | Mar 2027 | $105,970 | $273,672 | 2.58 |

The working for this plan, as the page shows it:

- Team 1: one fully ramped rep, in an average month: $900,000 / 12 x 80% x (1 - 8%) = $55,200. 8.92 ramped-equivalent reps on average. Expected bookings: $5,978,534.
- Team 2: one fully ramped rep, in an average month: $500,000 / 12 x 85% x (1 - 8%) = $32,583. 6.14 ramped-equivalent reps on average. Expected bookings: $2,415,832.
- All teams: $5,978,534 + $2,415,832 = $8,394,366.
- Attrition: 15% a year / 12 = 1.25% of each group of reps leaves each month, in every team. Each seat is empty for 2 months, then filled by a rep at the first ramp month.
- Dated departures: 1 fully ramped rep works through the month named and is gone the next. The evenly spread attrition runs on everyone else. Each seat is refilled by the same time to backfill.
- Empty seats: 2 seats are filled in the month named, each by a rep at the first ramp month.
- The period: the teams add up to $8,394,366. $9,400,000 - $8,394,366 = $1,005,634 short.
- All the hires in team 1: one hire starting in Mar 2027 adds $404,898 by the end of the period. $1,005,634 / $404,898 = 2.48, rounded up to 3.
- Cost of those hires in team 1: 3 x $180,000 / 12 x 9.78 months on the team from Mar 2027 = $440,183. They add $1,214,693 in the period. $1,214,693 / $440,183 = 2.76.
- All the hires in team 2: one hire starting in Mar 2027 adds $273,672 by the end of the period. $1,005,634 / $273,672 = 3.67, rounded up to 4.
- Cost of those hires in team 2: 4 x $130,000 / 12 x 9.78 months on the team from Mar 2027 = $423,880. They add $1,094,687 in the period. $1,094,687 / $423,880 = 2.58.

Team 1 alone, with the departure, the seat and the cost but no second team, reads "Short by $821,466. You need 3 more hires starting in Mar 2027 (2.03 before rounding up)." With the cost typed into the first example and nothing else changed, the answer stays "Short by $1,067,281. You need 3 more hires starting in Mar 2027 (2.64 before rounding up)." and the cost of those 3 hires is $440,183 beside $1,214,693 of bookings added, a ratio of 2.76.

## Privacy

Nothing you type is sent anywhere, and the browser enforces that.

- There is no server, no login, no cookies, no storage and no analytics.
- The address bar does not change while you type. A link with your numbers is only built when you press "Copy link to these inputs".
- The numbers in a link sit after the `#`, the part of an address a browser never sends to a server. When someone opens the link, the page reads the numbers and removes them from the address.
- A link holds every number you typed: the target, the quota, the rates, the ramp, the team rows, the planned hires, the planning month, what is booked so far, the lag, the cost of a rep, the departures, the empty seats and every team. Anyone you send it to can read them.
- The page never reads the clock on your device. The month a plan is made in is one you type. The same inputs always give the same answer.

Details and how to check it yourself are in [SECURITY.md](SECURITY.md).

## Limits

- It is arithmetic on your own numbers. It predicts nothing. If attainment, ramp or attrition turn out differently, so does the answer.
- There are no benchmarks in it. Every rate is one you type. The ramp the page starts with and the example's numbers are made up.
- Within a team, one quota, one attainment and one ramp stand in for every rep. Up to 6 teams can each have their own. Attrition, backfill, seasonality, non-selling time and the lag are shared by every team.
- Teams are numbered, not named. With teams, hires for the overall gap are worked out for one team at a time. A mix of hires across teams is not worked out, and neither are the start months one by one or the latest start for each hire: those are shown for a plan with one team.
- Booked so far is one total for all teams. With a planning month, a team's own figures and its gap count only the months from the planning month on, so type each team's target for those months.
- The attrition percent is spread evenly over the year and over every group, in fractions of a rep. Dated departures are the ones you already know about. Each is taken from the fully ramped reps: a known departure of a rep who is still ramping is not modelled.
- With an attrition percent and dated departures both typed, both count. If your percent already includes the reps you listed, they are counted twice. Lower the percent or empty it.
- Cost is one number for a rep for a year, spread evenly over twelve months. One-time hiring costs, ramp-time pay differences and pay that changes with bookings are not modelled. The cost is for the hires all starting in the month the answer names, not for the latest start months in the table below it. The ratio is a division, and the page does not say what ratio is good.
- The sales cycle lag is one whole number of months for every rep and every deal. Real deals close over a spread of times.
- With a lag, the months before the plan starts use the team you typed, taken back in time. Reps who left before then are not known, so what they would have booked is not counted, and the fully ramped reps are taken as ramped all through those months.
- Booked so far is one total for the months before the planning month. Those months are not worked out and not split by month. Anything closed in the planning month itself belongs to the plan, not to the total, so leave it out.
- With a planning month, attrition and backfill count from that month. Seats left empty by earlier leavers are not known unless you type them as empty seats.
- The latest start months assume the other hires start when the table says. Move one later and the gap opens again.
- When seasonality or attrition make a later start month worth more than the first possible one, the page names that later month as the one to start in.
- Each figure is rounded on its own for display, so a column can differ from a sum of the figures shown by 1.
- Sizes: a period from 1 to 36 months, a ramp of up to 36 numbers, 30 rows in each list, money up to 1,000,000,000,000, attainment up to 1,000%, 100,000 reps in a row, a sales cycle lag of up to 36 months, 6 teams, and 12 rows in a list of departures, a list of empty seats and each list of a team after the first.
- Five currencies are offered. The currency changes the sign shown and nothing else. Nothing is converted.
- Nothing is saved. Close or reload the page and the numbers are gone, unless you copied a link or downloaded a file.

## Security

Nothing you type is sent anywhere, and the browser enforces that. A shared link carries the numbers in the link itself. Details and how to verify it are in [SECURITY.md](SECURITY.md).

## Run the tests

Needs Node 20 or newer. No install step.

```bash
node --test
```

There are 713 tests. They run on Linux and Windows on every push.

## Files

| File | What it is |
|---|---|
| `index.html` | The page |
| `capacity.js` | The math: ramp, attrition, backfill, dated departures, empty seats, seasonality, the sales cycle lag, booked so far, capacity by month, teams, hires needed, the latest start for each and the cost of the hires needed. No DOM |
| `parse.js` | Reads a typed number, month, list or list of months with counts, and refuses anything else. No DOM |
| `format.js` | Writes money, reps, percents and months |
| `share.js` | Packs the inputs into a link and reads them back, refusing anything malformed |
| `csv.js` | Writes CSV with formula cells made safe |
| `report.js` | Builds the verdict line, the rows of every table, the working, the Markdown summary and the CSV rows |
| `chart.js` | Draws the bars as plain SVG |
| `sample.js` | The three examples' made-up numbers, built into the page |
| `app.js` | Connects the fields to the math and writes the results |
| `guard.js` | Keeps the page hidden if another site tries to embed it |
| `style.css` | Styles, light and dark, and the print layout |
| `test/capacity.test.js` | Tests for the math, with cases worked by hand |
| `test/plan.test.js` | Tests for planning part way through a period and for the sales cycle lag, with cases worked by hand |
| `test/simulate.test.js` | A separate month by month simulation, compared with the math on 1,400 made-up plans from fixed seeds: the plan, the lag, the planning month, dated departures, empty seats, the cost of the hires needed, and two to six teams |
| `test/teams.test.js` | Tests for teams, the cost of the hires needed, dated departures and empty seats, with cases worked by hand, and for their words, their link keys and the reader for a typed list of months |
| `test/legacy.test.js` | Tests that links made before each round of new fields still open to the same figures, the same summary and the same download |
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
| [Sales Commission Calculator](https://seankhenry.com/tools/sales-commission-calculator) | What each rep is paid on a set of closed deals under a tiered plan, with quota, tiers, a cap and a draw, and the working shown line by line. Runs in the browser. | [Source](https://github.com/shenrydev/sales-commission-calculator) |
| [Discount Impact Calculator](https://seankhenry.com/tools/discount-impact-calculator) | What a discount does to margin per deal and how many more deals it takes to make the same total margin, with the working shown line by line. Runs in the browser. | [Source](https://github.com/shenrydev/discount-impact-calculator) |
| [Outbound Math Calculator](https://seankhenry.com/tools/outbound-math-calculator) | How many accounts, contacts, replies and touches it takes to hold the meetings you need, from your own rates, with a check against the team's time. Runs in the browser. | [Source](https://github.com/shenrydev/outbound-math-calculator) |

## Contributing

Want to help? See [CONTRIBUTING.md](CONTRIBUTING.md). Fixes to the math, with a worked example, are welcome.

## License

[MIT](LICENSE). Built by [Sean Henry](https://seankhenry.com).
