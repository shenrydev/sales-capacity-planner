// Teams, the cost of the hires needed, dated departures and empty seats:
// the math with cases worked by hand, the words, the link and the reader
// for a typed list of months.
const test = require("node:test");
const assert = require("node:assert/strict");
const Calc = require("../capacity.js");
const Report = require("../report.js");
const Share = require("../share.js");
const Csv = require("../csv.js");
const P = require("../parse.js");
const F = require("../format.js");
const Sample = require("../sample.js");

const m = (year, month) => year * 12 + month - 1;
const near = (actual, expected, what) => assert.ok(Math.abs(actual - expected) < 1e-6 * Math.max(1, Math.abs(expected)), `${what || ""} got ${actual}, expected ${expected}`);
// Ten ramped reps who each book 100,000 a month for the twelve months of 2027.
const TEN = { startMonth: m(2027, 1), months: 12, quota: 1200000, attainment: 100, ramp: [], rampedReps: 10 };
const plan = (more) => Calc.calculate(Object.assign({}, TEN, more));
const verdict = (result) => Report.verdict(result, "USD", F);
// A second team: four ramped reps who each book 50,000 a month.
const FOUR = { quota: 600000, attainment: 100, rampedReps: 4 };

// Dated departures.

test("a dated departure works through its month and is gone the next", () => {
  const result = plan({ departures: [{ month: m(2027, 3), count: 1 }] });
  assert.deepEqual(result.months.map((month) => month.reps), [10, 10, 10, 9, 9, 9, 9, 9, 9, 9, 9, 9]);
  // Three months of ten and nine months of nine, at 100,000 each.
  assert.equal(result.total, 11100000);
  assert.equal(result.months[2].leavers, 1);
  assert.equal(result.leavers, 1);
  assert.equal(result.refills, 0);
  assert.deepEqual(result.dated, { gone: 1, capped: 0, early: 0, late: 0, filled: 0, seatsEarly: 0, seatsLate: 0, stillEmpty: 0 });
});

test("a dated departure's seat is refilled by the same time to backfill", () => {
  const result = plan({ departures: [{ month: m(2027, 3), count: 1 }], backfill: 1 });
  // Gone in April, the seat is empty for that one month, and a new rep starts in May.
  assert.deepEqual(result.months.map((month) => month.reps), [10, 10, 10, 9, 10, 10, 10, 10, 10, 10, 10, 10]);
  assert.equal(result.months[4].refills, 1);
  assert.equal(result.total, 11900000);
  // The new rep starts at the first ramp month.
  const ramped = plan({ departures: [{ month: m(2027, 3), count: 1 }], backfill: 0, ramp: [0, 50] });
  assert.deepEqual(ramped.months.slice(2, 6).map((month) => month.ramped), [10, 9, 9.5, 10]);
});

test("evenly spread attrition runs on everyone but the reps with a dated departure", () => {
  // 12% a year is 1% a month. Two of the ten leave after January on a date.
  const result = plan({ attrition: 12, departures: [{ month: m(2027, 1), count: 2 }] });
  assert.equal(result.months[0].reps, 10);
  near(result.months[1].reps, 8 * 0.99);
  near(result.months[2].reps, 8 * 0.98);
  // January's leavers: the two, and 1% of the other eight.
  near(result.months[0].leavers, 2.08);
  assert.equal(result.attritionUse, "both");
});

test("dated departures take no more reps than are fully ramped, earliest first", () => {
  const result = plan({ rampedReps: 1, departures: [{ month: m(2027, 3), count: 2 }, { month: m(2027, 2), count: 1 }] });
  assert.deepEqual(result.months.slice(0, 4).map((month) => month.reps), [1, 1, 0, 0]);
  assert.equal(result.dated.gone, 1);
  assert.equal(result.dated.capped, 2);
  // Part of a row is used when part of it fits.
  const part = plan({ rampedReps: 2.5, departures: [{ month: m(2027, 2), count: 4 }] });
  assert.equal(part.dated.gone, 2.5);
  assert.equal(part.dated.capped, 1.5);
  assert.equal(part.months[2].reps, 0);
  assert.match(Report.datedNote(part, F), /^Left out: 1\.5 of the reps in dated departures, because a team has no more fully ramped reps for them to come from\.$/);
  // Reps who are still ramping are never taken.
  const ramping = plan({ rampedReps: 0, team: [{ month: m(2026, 6), count: 3 }], departures: [{ month: m(2027, 2), count: 1 }] });
  assert.equal(ramping.months[11].reps, 3);
  assert.equal(ramping.dated.capped, 1);
});

test("a departure before the plan starts or after the period ends changes nothing, and the page says so", () => {
  const base = plan({});
  const result = plan({ departures: [{ month: m(2026, 12), count: 1 }, { month: m(2028, 1), count: 1 }] });
  assert.deepEqual(result.months, base.months);
  assert.equal(result.dated.early, 1);
  assert.equal(result.dated.late, 1);
  assert.equal(result.attritionUse, "none");
  assert.equal(
    Report.datedNote(result, F),
    "Left out: 1 dated departure is before the plan starts, so that rep is taken as already gone; 1 dated departure is after the period ends."
  );
  // In the last month it is a leaver, and the period is as it was.
  const last = plan({ departures: [{ month: m(2027, 12), count: 1 }] });
  assert.equal(last.total, base.total);
  assert.equal(last.leavers, 1);
  assert.equal(last.attritionUse, "dated");
});

test("with a planning month, a departure before it has already happened", () => {
  const result = plan({ planMonth: m(2027, 4), booked: 3000000, departures: [{ month: m(2027, 3), count: 1 }, { month: m(2027, 4), count: 1 }] });
  assert.equal(result.dated.early, 1);
  assert.equal(result.dated.gone, 1);
  // April with ten, then eight months of nine, on top of what is booked.
  assert.equal(result.total, 3000000 + 1000000 + 8 * 900000);
});

test("with a lag, the months before the plan still count a rep with a dated departure", () => {
  const result = plan({ lag: 2, departures: [{ month: m(2027, 1), count: 1 }] });
  // January and February are booked by the ten of November and December. March by January's ten. April on by nine.
  assert.deepEqual(result.months.slice(0, 4).map((month) => month.bookings), [1000000, 1000000, 1000000, 900000]);
});

test("the page states which attrition is in use, in each of the four cases", () => {
  const note = (more) => Report.attritionNote(plan(more), F);
  assert.equal(note({}), "Attrition in use: none. No attrition percent and no dated departure in the period is typed, so nobody leaves.");
  assert.equal(note({ attrition: 15 }), "Attrition in use: evenly spread, at 15% a year. No dated departure in the period is typed.");
  assert.equal(note({ attrition: 0 }), note({}));
  assert.equal(
    note({ departures: [{ month: m(2027, 3), count: 2 }] }),
    "Attrition in use: dated departures only. 2 reps leave after the months named. No attrition percent is typed, so nobody else leaves."
  );
  assert.equal(
    note({ attrition: 15, departures: [{ month: m(2027, 3), count: 1 }] }),
    "Attrition in use: both. 1 rep leaves after the month named, and 15% a year is spread evenly over everyone else. To use the dated departures alone, empty the attrition percent."
  );
  assert.equal(note({ planMonth: m(2027, 4), attrition: 15 }), "Attrition in use: evenly spread, at 15% a year. No dated departure in the months planned is typed.");
  assert.equal(Report.attritionNote(Calc.calculate({}), F), "");
});

// Empty seats.

test("an empty seat filled in a month is a new rep who starts that month at the first ramp month", () => {
  const seats = plan({ ramp: [0, 50], seats: [{ month: m(2027, 3), count: 2 }] });
  const hires = plan({ ramp: [0, 50], hires: [{ month: m(2027, 3), count: 2 }] });
  assert.deepEqual(seats.months, hires.months);
  assert.equal(seats.total, hires.total);
  assert.deepEqual(seats.months.slice(1, 5).map((month) => month.ramped), [10, 10, 11, 12]);
  assert.equal(seats.dated.filled, 2);
  assert.equal(hires.dated.filled, 0);
});

test("a seat filled before the plan starts or after the period ends is left out, and the page says so", () => {
  const base = plan({});
  const result = plan({ seats: [{ month: m(2026, 12), count: 1 }, { month: m(2028, 1), count: 3 }] });
  assert.deepEqual(result.months, base.months);
  assert.equal(result.dated.seatsEarly, 1);
  assert.equal(result.dated.seatsLate, 1);
  assert.equal(result.dated.stillEmpty, 3);
  assert.equal(
    Report.datedNote(result, F),
    "Left out: 1 empty seat row is filled before the plan starts, so it is not empty; 1 empty seat row is filled after the period ends, so 3 seats stay empty all through it."
  );
  assert.equal(Report.datedNote(base, F), "");
  // A seat filled in the first month planned starts then.
  assert.equal(plan({ seats: [{ month: m(2027, 1), count: 1 }] }).months[0].reps, 11);
});

test("the working counts a seat filled in the first month, so its sum still adds up", () => {
  const result = plan({ ramp: [50], team: [{ month: m(2026, 12), count: 2 }], seats: [{ month: m(2027, 1), count: 2 }], departures: [{ month: m(2027, 5), count: 1 }], backfill: 2 });
  const lines = Report.working(result, "USD", F);
  assert.ok(lines.includes("Ramped-equivalent reps in Jan 2027: 10 ramped + 2 x 100% + 2 x 50% = 13."), lines.join("\n"));
  assert.ok(lines.includes("Dated departures: 1 fully ramped rep works through the month named and is gone the next. The evenly spread attrition runs on everyone else. Each seat is refilled by the same time to backfill."));
  assert.ok(lines.includes("Empty seats: 2 seats are filled in the month named, each by a rep at the first ramp month."));
});

// The cost of the hires needed.

test("the cost of the hires needed, beside the bookings they add, by hand", () => {
  // 1,500,000 short. One hire from January books 1,200,000, so two hires.
  const result = plan({ target: 13500000, cost: 120000 });
  assert.equal(result.hire.needed, 2);
  // Two hires x 10,000 a month x twelve months.
  assert.deepEqual(result.cost, { perYear: 120000, hires: 2, start: 0, months: 12, spend: 240000, added: 2400000, ratio: 10 });
  const rows = Report.measures(result, "USD", F);
  const find = (label) => rows.find((row) => row.label === label);
  assert.deepEqual(find("Cost of those hires in the period"), { label: "Cost of those hires in the period", text: "$240,000", value: 240000 });
  assert.deepEqual(find("Bookings those hires add in the period"), { label: "Bookings those hires add in the period", text: "$2,400,000", value: 2400000 });
  assert.deepEqual(find("Bookings added / cost"), { label: "Bookings added / cost", text: "10", value: 10 });
  assert.deepEqual(Report.costRows(result, "USD", F).map((row) => row.cells), [["The gap to target", "2", "Jan 2027", "$240,000", "$2,400,000", "10"]]);
  const working = Report.working(result, "USD", F);
  assert.equal(working[working.length - 1], "Cost of those hires: 2 x $120,000 / 12 x 12 months on the team from Jan 2027 = $240,000. They add $2,400,000 in the period. $2,400,000 / $240,000 = 10.");
});

test("the cost counts only the months a hire is on the team in the period", () => {
  // A hire can start in July at the earliest: six months of pay, six of bookings.
  const result = plan({ target: 13500000, cost: 120000, earliestHire: m(2027, 7) });
  assert.equal(result.hire.needed, 3);
  assert.equal(result.cost.months, 6);
  assert.equal(result.cost.spend, 3 * 10000 * 6);
  assert.equal(result.cost.added, 3 * 600000);
  assert.equal(result.cost.ratio, 10);
});

test("with a lag the hires are paid for every month but only bookings that land in the period count", () => {
  const result = plan({ target: 13500000, cost: 120000, lag: 2 });
  // A hire from January lands ten months of bookings, and is paid for twelve.
  assert.equal(result.hire.value, 1000000);
  assert.equal(result.hire.needed, 2);
  assert.equal(result.cost.spend, 240000);
  assert.equal(result.cost.added, 2000000);
  near(result.cost.ratio, 2000000 / 240000);
  assert.match(Report.costNote(result, "USD", F), /which with a sales cycle lag is only what lands before the period ends/);
});

test("attrition and backfill of the hire itself are in its cost, as they are in its bookings", () => {
  // 12% a year, never replaced: a hire is on the team for 1 + 0.99 + ... + 0.89 months.
  const result = plan({ target: 13500000, cost: 120000, attrition: 12 });
  near(result.cost.months, 12 - 0.01 * 66);
  near(result.cost.spend, result.hire.needed * 10000 * 11.34);
  near(result.cost.added, result.hire.needed * 100000 * 11.34);
  near(result.cost.ratio, 10);
});

test("there is no cost to show with no cost typed, no target, no gap or no hire that can help", () => {
  assert.equal(plan({ target: 13500000 }).cost, null);
  assert.equal(Report.costNote(plan({ target: 13500000 }), "USD", F), "");
  assert.equal(plan({ cost: 120000 }).cost, null);
  assert.equal(Report.costNote(plan({ cost: 120000 }), "USD", F), "Type a bookings target to see the cost of the hires it takes.");
  assert.equal(plan({ target: 100, cost: 120000 }).cost, null);
  assert.equal(Report.costNote(plan({ target: 100, cost: 120000 }), "USD", F), "No more hires are needed, so there is no cost of more hires to show.");
  const late = plan({ target: 13500000, cost: 120000, ramp: [0], earliestHire: m(2027, 12) });
  assert.equal(late.hire.tooLate, true);
  assert.equal(late.cost, null);
  assert.equal(Report.costNote(late, "USD", F), "No hire with a cost typed can close the gap in this period, so there is no cost to show.");
  assert.deepEqual(Report.costRows(late, "USD", F), []);
});

test("a cost of zero gives a cost of zero and no ratio, and a cost that is not a number is not used", () => {
  const free = plan({ target: 13500000, cost: 0 });
  assert.equal(free.cost.spend, 0);
  assert.equal(free.cost.ratio, null);
  assert.deepEqual(Report.costRows(free, "USD", F)[0].cells.slice(3), ["$0", "$2,400,000", "No cost to divide by"]);
  for (const cost of [-1, NaN, Infinity, 1e12 + 1, "120000", null, undefined, {}, []]) assert.equal(plan({ target: 13500000, cost }).cost, null, String(cost));
});

test("the cost never changes the plan, the gap or the hires needed, and passes no judgment", () => {
  const without = plan({ target: 13500000, attrition: 20, backfill: 1, ramp: [0, 50] });
  const withCost = plan({ target: 13500000, attrition: 20, backfill: 1, ramp: [0, 50], cost: 250000 });
  assert.deepEqual(withCost.months, without.months);
  assert.deepEqual(withCost.hire, without.hire);
  assert.equal(verdict(withCost), verdict(without));
  const words = Report.buildSummary(withCost, "USD", F) + Csv.serialize(Report.buildCsvRows(withCost, "USD", F));
  assert.doesNotMatch(words, /\b(bad|healthy|efficient|inefficient|worth it|too (high|low|expensive)|poor|strong|weak|should|payback)\b/i);
  assert.match(words, /this page does not say what ratio is good/);
  assert.equal(words.match(/\bgood\b/g).length, 1);
});

// Teams.

test("one team is the plan it always was: no team figures, no options, the same words", () => {
  const result = plan({ target: 13500000 });
  assert.equal(result.teams, null);
  assert.deepEqual(result.options, []);
  assert.deepEqual(result.waiting, []);
  assert.equal(result.teamTargetUnused, false);
  assert.deepEqual(Report.teamRows(result, "USD", F), []);
  assert.deepEqual(Report.optionRows(result, "USD", F), []);
  assert.equal(Report.teamNote(result, F), "");
  assert.equal(Report.teamsNote(result, F), "");
  assert.equal(verdict(result), "Short by $1,500,000. You need 2 more hires starting in Jan 2027 (1.25 before rounding up).");
});

test("two teams by hand: each on its own numbers, and the sum against the overall target", () => {
  const result = plan({ target: 15000000, teamTarget: 12000000, extra: [Object.assign({ target: 3000000 }, FOUR)] });
  assert.equal(result.teams.length, 2);
  // Team 1: ten reps x 100,000 x 12. Team 2: four reps x 50,000 x 12.
  assert.equal(result.teams[0].total, 12000000);
  assert.equal(result.teams[1].total, 2400000);
  assert.equal(result.teams[1].repMonth, 50000);
  assert.equal(result.total, 14400000);
  assert.equal(result.gap, 600000);
  assert.equal(result.months[0].reps, 14);
  assert.equal(result.months[0].bookings, 1200000);
  assert.equal(result.months[11].cumulative, 14400000);
  assert.equal(result.months[11].left, 600000);
  assert.equal(result.startReps, 14);
  assert.equal(result.averageRamped, 14);
  assert.equal(result.repMonth, null);
  // Team 1 meets its own target. Team 2 is 600,000 short of its own, which is one hire of its own.
  assert.equal(result.teams[0].short, false);
  assert.equal(result.teams[1].gap, 600000);
  assert.equal(result.teams[1].hire.needed, 1);
  // The overall gap, in one team alone: half a team 1 hire, or one team 2 hire.
  assert.deepEqual(result.options.map((option) => [option.number, option.plan.value, option.plan.exact, option.plan.needed]), [[1, 1200000, 0.5, 1], [2, 600000, 1, 1]]);
  assert.equal(result.hire, null);
  assert.equal(verdict(result), "Short by $600,000 across 2 teams. Hired into one team alone, that is 1 more hire in team 1 starting in Jan 2027, or 1 in team 2 starting in Jan 2027.");
});

test("the overall target is its own number, never the sum of the team targets", () => {
  const none = plan({ teamTarget: 12000000, extra: [Object.assign({ target: 3000000 }, FOUR)] });
  assert.equal(none.hasTarget, false);
  assert.equal(verdict(none), "Expected bookings for Jan 2027 to Dec 2027 are $14,400,000 across 2 teams. Type a target to see the gap.");
  assert.equal(none.teams[1].gap, 600000);
  const row = Report.measures(none, "USD", F).find((item) => item.label === "The team targets add up to");
  assert.equal(row.text, "$15,000,000");
  const one = Report.measures(plan({ extra: [Object.assign({ target: 3000000 }, FOUR)] }), "USD", F).find((item) => /team target typed/.test(item.label));
  assert.equal(one.label, "The 1 team target typed add up to");
  const over = plan({ target: 14000000, extra: [FOUR] });
  assert.equal(verdict(over), "On plan across 2 teams. Expected bookings of $14,400,000 are $400,000 over the target. No more hires are needed.");
  assert.equal(verdict(plan({ target: 14400000, extra: [FOUR] })), "On plan across 2 teams. Expected bookings of $14,400,000 meet the target. No more hires are needed.");
});

test("a team with no ramp of its own uses the first team's, and one with its own uses that", () => {
  const shared = plan({ target: 15000000, ramp: [0], extra: [FOUR] });
  // A new hire in team 2 books nothing in the first month: eleven months of 50,000.
  assert.equal(shared.options[1].plan.value, 550000);
  assert.deepEqual(shared.teams[1].inputs.ramp, [0]);
  const own = plan({ target: 15000000, ramp: [0], extra: [Object.assign({ ramp: [100] }, FOUR)] });
  assert.equal(own.options[1].plan.value, 600000);
  assert.equal(own.options[0].plan.value, 1100000);
});

test("attrition, backfill, seasonality, non-selling time and the lag are shared by every team", () => {
  const season = [2, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  const result = plan({ attrition: 12, backfill: 0, season, nonSelling: 10, lag: 1, extra: [FOUR] });
  const alone = Calc.calculate(Object.assign({}, TEN, FOUR, { attrition: 12, backfill: 0, season, nonSelling: 10, lag: 1 }));
  assert.deepEqual(result.teams[1].months.map((month) => month.bookings), alone.months.map((month) => month.bookings));
  assert.equal(result.teams[1].after, alone.after);
  near(result.after, result.teams[0].after + alone.after);
});

test("booked so far is one total for all teams and counts toward the overall target only", () => {
  const result = plan({ target: 15000000, planMonth: m(2027, 4), booked: 3600000, extra: [Object.assign({ target: 1800000 }, FOUR)] });
  // Nine months of 1,200,000 from both teams, on top of what is booked.
  assert.equal(result.planned, 10800000);
  assert.equal(result.total, 14400000);
  assert.equal(result.teams[1].total, 1800000);
  assert.equal(result.teams[1].short, false);
  assert.equal(result.months[0].cumulative, 3600000 + 1200000);
  assert.match(Report.teamNote(result, F), /Booked so far is one total for all teams, so a team's row counts only the months from Apr 2027 on\. Type each team's target for those months\.$/);
  assert.equal(verdict(result), "Short by $600,000 across 2 teams, counting $3,600,000 booked before Apr 2027. Hired into one team alone, that is 1 more hire in team 1 starting in Apr 2027, or 2 in team 2 starting in Apr 2027.");
});

test("a team keeps its number, and a team without a quota or an attainment waits", () => {
  const result = plan({ teamTarget: 5, extra: [null, FOUR, { rampedReps: 3 }, { quota: 100, attainment: null }, Object.assign({}, FOUR)] });
  assert.deepEqual(result.teams.map((team) => team.number), [1, 3, 6]);
  assert.deepEqual(result.waiting, [4, 5]);
  assert.equal(Report.teamsNote(result, F), "Teams 4 and 5 are left out until each has a quota and an attainment. 3 teams are in the plan: team 1, team 3 and team 6.");
  const waiting = plan({ teamTarget: 5, extra: [{ hires: [{ month: m(2027, 2), count: 1 }] }] });
  assert.equal(waiting.teams, null);
  assert.equal(Report.teamsNote(waiting, F), "Team 2 is left out until it has a quota and an attainment. The target for team 1 is used once a second team has a quota and an attainment.");
});

test("six teams at most, and twelve rows in each list of a later team", () => {
  const extra = [];
  for (let i = 0; i < 9; i++) extra.push(FOUR);
  const result = plan({ extra });
  assert.equal(Calc.MAX_TEAMS, 6);
  assert.equal(result.teams.length, 6);
  assert.equal(result.total, 12000000 + 5 * 2400000);
  const rows = [];
  for (let i = 0; i < 20; i++) rows.push({ month: m(2027, 2), count: 1 });
  const cleaned = Calc.clean(Object.assign({}, TEN, { departures: rows, seats: rows, team: rows, extra: [Object.assign({ team: rows, hires: rows, departures: rows, seats: rows }, FOUR)] }));
  assert.equal(cleaned.departures.length, 12);
  assert.equal(cleaned.seats.length, 12);
  assert.equal(cleaned.team.length, 20);
  ["team", "hires", "departures", "seats"].forEach((key) => assert.equal(cleaned.extra[0][key].length, 12, key));
});

test("hostile values for a team are treated as blank and never reach the result", () => {
  for (const extra of [null, undefined, "teams", 7, {}, [null], [7], ["<script>"], [[]], [{ quota: "600000", attainment: "100" }], [{ quota: -1, attainment: 100 }], [{ quota: NaN, attainment: Infinity }], [{ __proto__: { quota: 5 } }]]) {
    const result = plan({ target: 13500000, extra });
    assert.equal(result.teams, null, JSON.stringify(extra));
    assert.equal(result.gap, 1500000);
  }
  const odd = plan({ extra: [Object.assign({}, FOUR, { ramp: [50, "x"], team: "rows", hires: [{ month: "2027-02", count: 1 }], departures: [{ month: m(2027, 2), count: -1 }], seats: [null], cost: -5, target: "<b>" })] });
  assert.equal(odd.teams.length, 2);
  assert.equal(odd.teams[1].total, 2400000);
  assert.deepEqual(odd.teams[1].inputs.ramp, []);
  assert.equal(odd.teams[1].inputs.cost, null);
});

test("each team's dated departures, empty seats and cost are its own", () => {
  const result = plan({
    target: 16000000, cost: 120000, departures: [{ month: m(2027, 6), count: 1 }],
    extra: [Object.assign({ cost: 60000, seats: [{ month: m(2027, 7), count: 2 }], departures: [{ month: m(2027, 1), count: 9 }] }, FOUR)],
  });
  // Team 1 loses one rep after June. Team 2 loses all four after January, five more are left out, and two seats fill in July.
  assert.equal(result.teams[0].total, 12000000 - 600000);
  assert.equal(result.teams[1].total, 4 * 50000 + 2 * 6 * 50000);
  assert.deepEqual(result.dated, { gone: 5, capped: 5, early: 0, late: 0, filled: 2, seatsEarly: 0, seatsLate: 0, stillEmpty: 0 });
  assert.equal(result.attritionUse, "dated");
  // 16,000,000 - 12,200,000 = 3,800,000 short: 4 hires in team 1 (3.17) or 7 in team 2 (6.33).
  assert.deepEqual(result.options.map((option) => option.plan.needed), [4, 7]);
  assert.deepEqual(result.options.map((option) => [option.cost.spend, option.cost.added]), [[480000, 4800000], [420000, 4200000]]);
  assert.deepEqual(Report.costRows(result, "USD", F).map((row) => row.cells), [
    ["The overall gap, all hires in team 1", "4", "Jan 2027", "$480,000", "$4,800,000", "10"],
    ["The overall gap, all hires in team 2", "7", "Jan 2027", "$420,000", "$4,200,000", "10"],
  ]);
});

test("the what-if attainment is used for every team, and the what-if attrition as well", () => {
  const result = plan({ target: 15000000, whatIfAttainment: 50, whatIfAttrition: 12, extra: [FOUR] });
  assert.equal(result.whatIf.attainment.total, 7200000);
  // 1% of each team leaves each month: 12 - 0.66 months of each rep. 1,392,000 short, and a team 1 hire adds 1,134,000.
  near(result.whatIf.attrition.total, 14400000 * (11.34 / 12));
  assert.equal(result.asTyped.total, 14400000);
  const rows = Report.whatIfRows(result, "USD", F);
  assert.deepEqual(rows.map((row) => row.label), ["Attainment", "Annual attrition", "Expected bookings", "Gap to target", "More hires needed, all in team 1", "More hires needed, all in team 2"]);
  assert.deepEqual(rows[0].cells, ["Each team's own", "50% for every team", "Each team's own"]);
  assert.deepEqual(rows[4].cells, ["1 (0.5 before rounding up)", "13", "2 (1.23 before rounding up)"]);
  assert.match(Report.whatIfNote(result), /The what-if attainment is used for every team\.$/);
});

test("with teams, a team where a hire books nothing is named too late, and the answer says when no team can help", () => {
  const some = plan({ target: 15000000, extra: [Object.assign({}, FOUR, { quota: 0 })] });
  assert.equal(some.options[1].plan.noBookings, true);
  assert.equal(verdict(some), "Short by $3,000,000 across 2 teams. Hired into one team alone, that is 3 more hires in team 1 starting in Jan 2027.");
  assert.deepEqual(Report.optionRows(some, "USD", F)[1].cells, ["Team 2", "$0", "No number of hires is enough", ""]);
  const none = plan({ target: 15000000, attainment: 0, extra: [Object.assign({}, FOUR, { quota: 0 })] });
  assert.equal(verdict(none), "Short by $15,000,000 across 2 teams. With these inputs a new hire books nothing in this period in any team, so no number of hires closes the gap.");
  const late = plan({ target: 15000000, ramp: [0], earliestHire: m(2027, 12), extra: [FOUR] });
  assert.equal(verdict(late), "Short by $600,000 across 2 teams. It is too late in this period for a new hire in any team to help.");
  assert.deepEqual(Report.cards(late, "USD", F).slice(2), [{ label: "Fewest more hires, in one team", text: "Too late" }, { label: "Hired into", text: "Too late" }]);
  assert.deepEqual(Report.cards(none, "USD", F)[2], { label: "Fewest more hires, in one team", text: "No number" });
});

// The teams example, and the words for it.

const TEAMS_VERDICT = "Short by $1,005,634 across 2 teams. Hired into one team alone, that is 3 more hires in team 1 starting in Mar 2027, or 4 in team 2 starting in Mar 2027.";
const teams = Calc.calculate(Sample.TEAMS);

test("the two team example gives the figures the README gives", () => {
  assert.equal(verdict(teams), TEAMS_VERDICT);
  assert.deepEqual(Report.cards(teams, "USD", F), [
    { label: "Expected bookings", text: "$8,394,366" },
    { label: "Gap to target", text: "$1,005,634" },
    { label: "Fewest more hires, in one team", text: "3" },
    { label: "Hired into", text: "Team 1, from Mar 2027" },
  ]);
  assert.deepEqual(Report.teamRows(teams, "USD", F).map((row) => row.cells), [
    ["Team 1", "$55,200", "8", "8.92", "$5,978,534", "$6,800,000", "$821,466", "3 (2.03 before rounding up) starting in Mar 2027"],
    ["Team 2", "$32,583", "5", "6.14", "$2,415,832", "$2,600,000", "$184,168", "1 (0.67 before rounding up) starting in Mar 2027"],
    ["All teams", "", "13", "15.06", "$8,394,366", "", "", ""],
  ]);
  assert.deepEqual(Report.optionRows(teams, "USD", F).map((row) => row.cells), [
    ["Team 1", "$404,898", "3 (2.48 before rounding up)", "Mar 2027"],
    ["Team 2", "$273,672", "4 (3.67 before rounding up)", "Mar 2027"],
  ]);
  assert.deepEqual(Report.costRows(teams, "USD", F).map((row) => row.cells), [
    ["The overall gap, all hires in team 1", "3", "Mar 2027", "$440,183", "$1,214,693", "2.76"],
    ["The overall gap, all hires in team 2", "4", "Mar 2027", "$423,880", "$1,094,687", "2.58"],
    ["Team 1's own gap", "3", "Mar 2027", "$440,183", "$1,214,693", "2.76"],
    ["Team 2's own gap", "1", "Mar 2027", "$105,970", "$273,672", "2.58"],
  ]);
});

test("the first team of the example is the one team example with a departure and a seat, to the last digit", () => {
  const alone = Calc.calculate(Object.assign({}, Sample.TEAMS, { extra: [], target: Sample.TEAMS.teamTarget }));
  assert.equal(alone.teams, null);
  assert.equal(alone.total, teams.teams[0].total);
  assert.equal(alone.gap, teams.teams[0].gap);
  assert.deepEqual(alone.hire, teams.teams[0].hire);
  assert.deepEqual(alone.cost, teams.teams[0].cost);
  assert.equal(verdict(alone), "Short by $821,466. You need 3 more hires starting in Mar 2027 (2.03 before rounding up).");
  // And with the departure, the seat and the cost taken away it is the first example again.
  const plain = Calc.calculate(Object.assign({}, Sample.TEAMS, { extra: [], target: 6800000, departures: [], seats: [], cost: null }));
  assert.equal(verdict(plain), "Short by $1,067,281. You need 3 more hires starting in Mar 2027 (2.64 before rounding up).");
});

test("the summary for the two team example has a table for the teams, the hires by team and the cost", () => {
  const text = Report.buildSummary(teams, "USD", F);
  assert.ok(text.includes("**" + TEAMS_VERDICT + "**"));
  ["### Capacity by team", "### Capacity by month", "### More hires", "### Cost of the hires needed", "### What-if", "### The working"].forEach((heading) => assert.ok(text.includes("\n" + heading + "\n"), heading));
  assert.ok(text.includes("| Team 2 | $32,583 | 5 | 6.14 | $2,415,832 | $2,600,000 | $184,168 | 1 (0.67 before rounding up) starting in Mar 2027 |"));
  assert.ok(text.includes("| Team 1's own gap | 3 | Mar 2027 | $440,183 | $1,214,693 | 2.76 |"));
  assert.ok(text.includes("| Attrition in use | Dated departures and evenly spread |"));
  assert.ok(text.includes("- All teams: $5,978,534 + $2,415,832 = $8,394,366."));
  assert.ok(text.includes("- Cost of those hires in team 2: 4 x $130,000 / 12 x 9.78 months on the team from Mar 2027 = $423,880. They add $1,094,687 in the period. $1,094,687 / $423,880 = 2.58."));
  // Every table row has as many cells as its heading.
  const lines = text.split("\n");
  lines.forEach((line, at) => {
    if (/^\| --- /.test(line)) {
      const width = line.split("|").length;
      assert.equal(lines[at - 1].split("|").length, width, lines[at - 1]);
      for (let i = at + 1; i < lines.length && lines[i].startsWith("|"); i++) assert.equal(lines[i].replace(/\\\|/g, "").split("|").length, width, lines[i]);
    }
  });
  // No mention, no link, no markup and no long dash can come out of numbers and fixed words.
  assert.doesNotMatch(text, /@|<|>|https?:|\u2014|\u2013/);
});

test("the download for the two team example keeps its eleven columns and adds only rows", () => {
  const rows = Report.buildCsvRows(teams, "USD", F);
  assert.deepEqual(rows[0], Report.CSV_HEADERS);
  assert.equal(Report.CSV_HEADERS.length, 11);
  rows.forEach((row) => assert.equal(row.length, 11, row.join("|")));
  const find = (section, item) => rows.find((row) => row[0] === section && row[1] === item);
  assert.equal(find("Typed", "Cost of one rep, a year")[2], 180000);
  assert.equal(find("Typed", "Dated departures, last month 2027-05")[2], 1);
  assert.equal(find("Typed", "Empty seats filled in 2027-02")[2], 1);
  assert.equal(find("Typed", "Target for team 1")[2], 6800000);
  assert.equal(find("Typed, team 2", "Quota for a fully ramped rep, a year")[2], 500000);
  assert.equal(find("Typed, team 2", "Ramp, % by month on the team")[2], "0 50 100");
  assert.equal(find("Typed, team 2", "Empty seats filled in 2027-03")[2], 1);
  assert.equal(find("Team: Team 2", "Expected bookings")[2], 2415831.76);
  assert.equal(rows.filter((row) => row[0] === "Month, team 1").length, 12);
  assert.equal(rows.filter((row) => row[0] === "Month, team 2").length, 12);
  assert.deepEqual(find("Overall gap, all hires in one team", "Team 2").slice(2), ["2027-03", "", "", "", "", "", 273671.76, 4, 3.6746]);
  assert.equal(find("Cost: The overall gap, all hires in team 1", "Cost in the period")[2], 440183.14);
  assert.equal(find("Cost: The overall gap, all hires in team 1", "Bookings added / cost")[2], 2.7595);
  // The months of the teams add up to the months of the plan.
  const month = (section) => rows.filter((row) => row[0] === section).map((row) => row[5]);
  month("Month").forEach((value, at) => near(value, month("Month, team 1")[at] + month("Month, team 2")[at], "month " + at));
  // Nothing in the file starts a formula.
  Csv.serialize(rows).split("\r\n").forEach((line) => assert.doesNotMatch(line, /(^|,)"?[=+\-@]/, line));
});

test("a plan with no cost, no departure, no seat and one team downloads and reads with none of the new rows", () => {
  const result = Calc.calculate(Sample.EXAMPLE);
  const text = Report.buildSummary(result, "USD", F) + Csv.serialize(Report.buildCsvRows(result, "USD", F));
  assert.doesNotMatch(text, /Cost|Dated|Empty seat|Attrition in use|team 1|Team 1|across/);
});

// The link.

const TEAMS_LINK =
  "v=1&cur=USD&st=2027-01&eh=2027-03&n=12&t=9400000&q=900000&a=80&rr=5&at=15&bf=2&ns=8&wa=70&wt=25&c=180000&t1=6800000&rp=0_25_50_75_100" +
  "&se=0.8_0.9_1.1_0.9_1_1.2_0.8_0.7_1.1_1_1.1_1.4&tm=2026-11x2_2026-12x1&hi=2027-02x1_2027-04x1&dp=2027-05x1&es=2027-02x1" +
  "&t2=2600000&q2=500000&a2=85&rr2=4&c2=130000&rp2=0_50_100&tm2=2026-12x1&hi2=2027-03x1&es2=2027-03x1";

test("the two team example becomes one fixed link and comes back the same plan", () => {
  assert.equal(Share.encode(Sample.TEAMS), TEAMS_LINK);
  const back = Share.decode("#" + TEAMS_LINK);
  assert.equal(back.cost, 180000);
  assert.equal(back.teamTarget, 6800000);
  assert.deepEqual(back.departures, [{ month: m(2027, 5), count: 1 }]);
  assert.deepEqual(back.seats, [{ month: m(2027, 2), count: 1 }]);
  assert.deepEqual(back.extra, [{
    ramp: [0, 50, 100], target: 2600000, quota: 500000, attainment: 85, rampedReps: 4, cost: 130000,
    team: [{ month: m(2026, 12), count: 1 }], hires: [{ month: m(2027, 3), count: 1 }], departures: null, seats: [{ month: m(2027, 3), count: 1 }],
  }]);
  assert.equal(verdict(Calc.calculate(back)), TEAMS_VERDICT);
  assert.equal(Share.encode(back), TEAMS_LINK);
});

test("a team keeps its number through a link, with a blank for each team before it", () => {
  const link = Share.encode({ quota: 1, extra: [null, null, { quota: 600000, attainment: 100 }, null, { rampedReps: 2 }] });
  assert.equal(link, "v=1&q=1&q4=600000&a4=100&rr6=2");
  const back = Share.decode(link);
  assert.equal(back.extra.length, 5);
  assert.deepEqual(back.extra.map((team) => team === null), [true, true, false, true, false]);
  assert.equal(back.extra[2].quota, 600000);
  assert.equal(back.extra[4].rampedReps, 2);
  assert.equal(Share.decode("v=1&q=1").extra, null);
});

test("values of a team that are missing or not valid are left out of the link", () => {
  assert.equal(Share.encode({ extra: [{ quota: -1, attainment: 1001, rampedReps: NaN, cost: Infinity, target: "5", ramp: [0, 101], team: [{ month: 5, count: 1 }], seats: "x" }] }), "v=1");
  assert.equal(Share.encode({ extra: "teams" }), "v=1");
  assert.equal(Share.encode({ extra: [7, "x", [], {}] }), "v=1");
  assert.equal(Share.encode({ cost: -1, teamTarget: NaN, departures: [{ month: m(2027, 1), count: 0 }], seats: null }), "v=1");
  // A seventh team and a thirteenth row are cut when the link is written.
  const rows = [];
  for (let i = 0; i < 20; i++) rows.push({ month: m(2027, 1), count: 1 });
  const link = Share.encode({ departures: rows, extra: [null, null, null, null, { hires: rows }, { quota: 5 }] });
  assert.equal(link.match(/2027-01x1/g).length, 24);
  assert.doesNotMatch(link, /q7/);
});

for (const [name, fragment] of [
  ["a team number of 1", "v=1&q1=5"],
  ["a team number of 7", "v=1&q7=5"],
  ["a team number of 0", "v=1&q0=5"],
  ["a team number of two digits", "v=1&q22=5"],
  ["a team key that is not one of the ten", "v=1&st2=2027-01"],
  ["another team key that is not one of the ten", "v=1&zz2=5"],
  ["a team key in capitals", "v=1&Q2=5"],
  ["the same team key twice", "v=1&q2=5&q2=6"],
  ["a team quota that is not a number", "v=1&q2=abc"],
  ["a negative team quota", "v=1&q2=-5"],
  ["a team attainment over the cap", "v=1&a2=1001"],
  ["a team ramp over 100", "v=1&rp2=0_101"],
  ["a team ramp of 37 numbers", "v=1&rp2=" + Array(37).fill("5").join("_")],
  ["13 departures", "v=1&dp=" + Array(13).fill("2027-01x1").join("_")],
  ["13 empty seats in a team", "v=1&es3=" + Array(13).fill("2027-01x1").join("_")],
  ["13 hires in a team", "v=1&hi2=" + Array(13).fill("2027-01x1").join("_")],
  ["a departure in month 13", "v=1&dp=2027-13x1"],
  ["a departure with no count", "v=1&dp=2027-03"],
  ["a departure of zero reps", "v=1&dp=2027-03x0"],
  ["a seat with a script for a month", "v=1&es=<script>x1"],
  ["a cost with an exponent", "v=1&c=1e5"],
  ["a cost over the cap", "v=1&c=1000000000001"],
  ["a target for team 1 with text", "v=1&t1=lots"],
  ["a key named for the prototype", "v=1&__proto__2=5"],
  ["a constructor key", "v=1&constructor=5"],
]) {
  test(`a link with ${name} is refused whole`, () => {
    assert.equal(Share.decode(fragment), null);
    assert.equal(Share.decode("#" + fragment + "&q=900000"), null);
  });
}

test("a team in a link never becomes anything but numbers, lists of numbers and rows of numbers", () => {
  const back = Share.decode(TEAMS_LINK);
  back.extra.forEach((team) => {
    assert.deepEqual(Object.keys(team).sort(), ["attainment", "cost", "departures", "hires", "quota", "ramp", "rampedReps", "seats", "target", "team"]);
    Object.keys(team).forEach((key) => {
      const value = team[key];
      if (value === null) return;
      if (key === "ramp") value.forEach((item) => assert.equal(typeof item, "number"));
      else if (["team", "hires", "departures", "seats"].includes(key))
        value.forEach((row) => {
          assert.deepEqual(Object.keys(row), ["month", "count"]);
          assert.equal(typeof row.month, "number");
          assert.equal(typeof row.count, "number");
        });
      else assert.equal(typeof value, "number", key);
    });
  });
  assert.equal(Object.prototype.quota, undefined);
});

test("the largest plan with six teams still fits in a link", () => {
  const rows = (count) => Array.from({ length: count }, () => ({ month: m(2099, 12), count: 99999.9999 }));
  const ramp = Array(36).fill(99.9999);
  const big = 999999999999.9999;
  const team = { target: big, quota: big, attainment: 999.9999, rampedReps: 99999.9999, cost: big, ramp, team: rows(12), hires: rows(12), departures: rows(12), seats: rows(12) };
  const values = {
    currency: "USD", startMonth: m(2099, 12), earliestHire: m(2099, 12), planMonth: m(2099, 12), months: 36, target: big, quota: big, attainment: 999.9999, rampedReps: 99999.9999,
    attrition: 99.9999, backfill: 36, nonSelling: 99.9999, whatIfAttainment: 999.9999, whatIfAttrition: 99.9999, booked: big, lag: 36, cost: big, teamTarget: big, ramp,
    season: Array(12).fill(999999.9999), team: rows(30), hires: rows(30), departures: rows(12), seats: rows(12), extra: [team, team, team, team, team],
  };
  const link = Share.encode(values);
  assert.ok(link.length + 1 <= Share.MAX_LENGTH, String(link.length));
  const back = Share.decode("#" + link);
  assert.equal(back.extra.length, 5);
  assert.equal(back.extra[4].seats.length, 12);
  assert.equal(Share.decode("#" + link + "&" + "0".repeat(Share.MAX_LENGTH)), null);
});

// Reading a typed list of months.

test("a list of months with a count for each is read in every way a month can be typed", () => {
  assert.deepEqual(P.rows("2027-03 x 2, Jun 2027; 3/2028*1.5", 12, 100000), {
    rows: [{ month: m(2027, 3), count: 2 }, { month: m(2027, 6), count: 1 }, { month: m(2028, 3), count: 1.5 }],
    bad: false,
  });
  assert.deepEqual(P.rows("2027-03x2", 12, 100000).rows, [{ month: m(2027, 3), count: 2 }]);
  assert.deepEqual(P.rows("March 2027 X 3", 12, 100000).rows, [{ month: m(2027, 3), count: 3 }]);
  assert.deepEqual(P.rows("", 12, 100000), { rows: [], bad: false });
  assert.deepEqual(P.rows("  ", 12, 100000), { rows: [], bad: false });
  assert.deepEqual(P.rows(null, 12, 100000), { rows: [], bad: false });
  assert.deepEqual(P.rows(" , 2027-03 ,, ", 12, 100000).rows, [{ month: m(2027, 3), count: 1 }]);
});

for (const text of [
  "2027-03 x 0", "2027-03 x -1", "2027-03 x", "x 2", "2027-13", "soon", "2027-03 x two", "2027-03 x 1e3", "2027-03 x 100001", "2027-03 x 1.23456", "2027-03 2",
  "<script>alert(1)</script>", "=2027-03", "2027-03 x 1 x 2", "javascript:alert(1)", "2027-03\u0000", "__proto__", Array(13).fill("2027-03").join(","), "2".repeat(601),
]) {
  test(`a list of months typed as ${JSON.stringify(text.slice(0, 40))} is refused whole`, () => {
    assert.deepEqual(P.rows("2027-01, " + text, 12, 100000), { rows: [], bad: true });
    assert.deepEqual(P.rows(text, 12, 100000), { rows: [], bad: true });
  });
}
