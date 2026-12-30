// Planning part way through a period (a planning month and a booked so far
// total) and the sales cycle lag, checked against cases worked by hand.
const test = require("node:test");
const assert = require("node:assert/strict");
const Calc = require("../capacity.js");
const Report = require("../report.js");
const Share = require("../share.js");
const Csv = require("../csv.js");
const F = require("../format.js");
const Sample = require("../sample.js");

const m = (year, month) => year * 12 + month - 1;
const JAN = m(2027, 1);
const APR = m(2027, 4);
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-6 * Math.max(1, Math.abs(expected)), `${message || ""} got ${actual}, expected ${expected}`);
// Ten ramped reps who each book 100,000 a month: 1,200,000 a year at 100%.
const BASE = { startMonth: JAN, quota: 1200000, attainment: 100, rampedReps: 10 };
const plan = (extra) => Calc.calculate(Object.assign({}, BASE, extra));
const verdict = (extra) => Report.verdict(plan(extra), "USD", F);
// The result without the echo of what was typed.
const figures = (result) => Object.assign({}, result, { inputs: null });

// Booked so far and the planning month.

test("with no planning month, no booked so far and no lag, every figure is what it was before they existed", () => {
  const before = plan({ target: 13500000, ramp: [0, 50], attrition: 12, backfill: 1, hires: [{ month: m(2027, 3), count: 2 }] });
  assert.equal(before.planning.state, "off");
  assert.equal(before.planning.noMonth, false);
  assert.equal(before.lag, 0);
  assert.equal(before.after, 0);
  assert.equal(before.firstMonth, JAN);
  assert.equal(before.length, 12);
  assert.equal(before.planned, before.total);
  for (const blank of [{ lag: 0 }, { lag: null, booked: null, planMonth: null }, { booked: 0 }, { lag: -1 }, { lag: 1.5 }, { lag: 37 }, { planMonth: "2027-04" }, { planMonth: 2027.5 }, { booked: -5 }]) {
    const same = plan(Object.assign({ target: 13500000, ramp: [0, 50], attrition: 12, backfill: 1, hires: [{ month: m(2027, 3), count: 2 }] }, blank));
    assert.deepEqual(figures(same), figures(before), JSON.stringify(blank));
  }
});

test("three months in, the months before the planning month are left to the booked so far total", () => {
  const result = plan({ planMonth: APR, booked: 2500000, target: 13500000 });
  assert.equal(result.planning.state, "on");
  assert.equal(result.planning.skipped, 3);
  assert.equal(result.firstMonth, APR);
  assert.equal(result.length, 9);
  assert.equal(result.months.length, 9);
  assert.equal(result.months[0].month, APR);
  assert.equal(result.endMonth, m(2027, 12));
  // Nine months at 1,000,000 from April, on top of 2,500,000 booked.
  near(result.planned, 9000000);
  near(result.total, 11500000);
  near(result.months[0].cumulative, 3500000);
  near(result.months[0].left, 10000000);
  near(result.months[8].cumulative, 11500000);
  assert.equal(result.short, true);
  near(result.gap, 2000000);
  // With no ramp a hire in April adds nine months: 900,000. 2,000,000 / 900,000 = 2.22.
  assert.equal(result.hire.best, 0);
  near(result.hire.value, 900000);
  assert.equal(result.hire.needed, 3);
  assert.equal(result.hire.byStart.length, 9);
});

test("the latest start months are counted from the planning month, never from before it", () => {
  const result = plan({ planMonth: APR, booked: 2500000, target: 13500000, earliestHire: m(2027, 2) });
  // An earliest start before the planning month counts as the planning month.
  assert.equal(result.hire.earliest, 0);
  assert.deepEqual(Report.scheduleRows(result, F).map((row) => row.text), ["Apr 2027", "Nov 2027"]);
  assert.deepEqual(Report.scheduleRows(result, F).map((row) => row.label), ["Hires 1 to 2", "Hire 3"]);
  // 3 x 900,000 leaves 700,000 of room. The last hire can give up seven months and start in November.
  let added = 0;
  result.hire.schedule.forEach((group) => (added += group.count * group.value));
  assert.ok(added >= result.gap);
  const later = plan({ planMonth: APR, booked: 2500000, target: 13500000, earliestHire: m(2027, 6) });
  assert.equal(later.hire.best, 2);
  near(later.hire.value, 700000);
});

test("a planning month with no booked so far total counts the months before it as nothing", () => {
  const result = plan({ planMonth: APR, target: 13500000 });
  assert.equal(result.planning.state, "on");
  assert.equal(result.planning.booked, 0);
  near(result.total, 9000000);
  near(result.gap, 4500000);
});

test("a booked so far total with no planning month is not used, and the result says so", () => {
  const result = plan({ booked: 2500000, target: 13500000 });
  assert.equal(result.planning.state, "off");
  assert.equal(result.planning.noMonth, true);
  near(result.total, 12000000);
  assert.equal(result.months.length, 12);
});

test("a planning month in the first month, before it, or after the period ends is not used", () => {
  for (const [planMonth, state] of [[JAN, "early"], [m(2026, 6), "early"], [m(2028, 1), "late"], [m(2040, 1), "late"]]) {
    const result = plan({ planMonth, booked: 2500000, target: 13500000 });
    assert.equal(result.planning.state, state);
    assert.equal(result.planning.booked, 0);
    assert.equal(result.firstMonth, JAN);
    near(result.total, 12000000);
    assert.equal(result.months.length, 12);
  }
});

test("a planning month in the last month leaves one month to plan", () => {
  const result = plan({ planMonth: m(2027, 12), booked: 11000000, target: 13500000 });
  assert.equal(result.length, 1);
  near(result.total, 12000000);
  near(result.gap, 1500000);
  // One hire in December with no ramp adds 100,000: 15 hires.
  assert.equal(result.hire.needed, 15);
});

test("the team typed is the team in the planning month, so each row is at that point of the ramp", () => {
  const result = plan({ planMonth: APR, ramp: [0, 50], team: [{ month: m(2027, 3), count: 2 }], hires: [{ month: m(2027, 2), count: 1 }, { month: m(2027, 5), count: 1 }] });
  // April: ten ramped, two who started in March at 50%, one February hire fully ramped.
  near(result.months[0].ramped, 10 + 2 * 0.5 + 1);
  assert.equal(result.months[0].reps, 13);
  // May: all thirteen ramped, and the May hire at 0%.
  near(result.months[1].ramped, 13);
  assert.equal(result.months[1].reps, 14);
  near(result.months[2].ramped, 13.5);
});

test("attrition is counted from the planning month on", () => {
  const result = plan({ planMonth: APR, attrition: 12 });
  assert.equal(result.months[0].reps, 10);
  near(result.months[1].reps, 9.9);
  near(result.months[8].reps, 9.2);
  // 10 + 9.9 + ... + 9.2 = 86.4 rep months.
  near(result.planned, 8640000);
});

test("seasonality follows the calendar from the planning month", () => {
  const season = [1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1];
  const result = plan({ planMonth: APR, season });
  // The average weight is 13 / 12, so April counts 2 x 12 / 13 and May 12 / 13.
  near(result.months[0].factor, 24 / 13);
  near(result.months[1].factor, 12 / 13);
  near(result.months[0].bookings, 1000000 * (24 / 13));
});

test("booked so far that already covers the target is on plan with no hires", () => {
  const result = plan({ planMonth: APR, booked: 6000000, target: 14000000 });
  assert.equal(result.short, false);
  near(result.surplus, 1000000);
  assert.equal(result.hire, null);
  assert.equal(Report.verdict(result, "USD", F), "On plan, counting $6,000,000 booked before Apr 2027. Expected bookings of $15,000,000 are $1,000,000 over the target. No more hires are needed.");
});

test("the what-ifs are worked out from the planning month too, on top of the same booked so far", () => {
  const result = plan({ planMonth: APR, booked: 2500000, target: 13500000, whatIfAttainment: 50, whatIfAttrition: 12 });
  near(result.whatIf.attainment.total, 2500000 + 4500000);
  near(result.whatIf.attrition.total, 2500000 + 8640000);
});

test("booked so far over the cap or not a number is treated as blank", () => {
  for (const booked of [1e12 + 1, NaN, Infinity, "2500000", -1]) {
    const result = plan({ planMonth: APR, booked });
    assert.equal(result.inputs.booked, null);
    assert.equal(result.planning.booked, 0);
  }
});

// The sales cycle lag.

test("with a lag and a steady team, every month still books the same and the last months land after the period", () => {
  const result = plan({ lag: 2 });
  assert.equal(result.lag, 2);
  result.months.forEach((month) => near(month.bookings, 1000000));
  near(result.total, 12000000);
  // January is booked by the team of November, taken as the ten who are ramped today.
  assert.equal(result.months[0].sourceMonth, m(2026, 11));
  assert.equal(result.months[0].source, 10);
  assert.equal(result.months[2].sourceMonth, JAN);
  // The capacity of November and December lands in January and February of the next year.
  near(result.after, 2000000);
});

test("a hire's bookings move later by the lag, so fewer of them land in the period", () => {
  const none = plan({ hires: [{ month: JAN, count: 1 }] });
  near(none.total, 13200000);
  const lagged = plan({ hires: [{ month: JAN, count: 1 }], lag: 2 });
  // The hire's January to October land in March to December: ten months, not twelve.
  near(lagged.total, 13000000);
  near(lagged.months[0].bookings, 1000000);
  near(lagged.months[1].bookings, 1000000);
  near(lagged.months[2].bookings, 1100000);
  // The team is the same either way. Only the bookings move.
  assert.equal(lagged.months[0].ramped, 11);
  // Eleven reps in November and December land after the period.
  near(lagged.after, 2200000);
});

test("ramp and lag add up: 0 then 50 with a lag of one costs a new hire two and a half months", () => {
  const result = plan({ ramp: [0, 50], lag: 1, target: 13900000 });
  // A January hire: 0 lands in February, 0.5 in March, then nine full months to December. 9.5 months.
  near(result.hire.value, 950000);
  near(result.gap, 1900000);
  assert.equal(result.hire.needed, 2);
  near(result.hire.exact, 2);
});

test("the too late flags and the last useful start month move earlier by the lag", () => {
  const none = plan({ target: 13200000 });
  assert.equal(none.hire.lastUseful, 11);
  assert.deepEqual(none.hire.byStart.filter((row) => row.hires === null).map((row) => row.offset), []);
  const lagged = plan({ target: 13200000, lag: 3 });
  // With no ramp a January hire lands nine months: 900,000. 1,200,000 / 900,000 = 1.33.
  near(lagged.hire.value, 900000);
  assert.equal(lagged.hire.needed, 2);
  // A September hire lands December only. From October on, nothing lands in the period.
  assert.equal(lagged.hire.lastUseful, 8);
  near(lagged.hire.byStart[8].value, 100000);
  assert.deepEqual(lagged.hire.byStart.filter((row) => row.hires === null).map((row) => row.offset), [9, 10, 11]);
  assert.deepEqual(Report.startRows(lagged, "USD", F).slice(8).map((row) => row.cells[2]), ["12", "Too late, adds nothing", "Too late, adds nothing", "Too late, adds nothing"]);
});

test("the latest start months account for the lag", () => {
  const none = plan({ target: 13500000 });
  // No lag: 1,500,000 / 1,200,000 = 1.25, so 2 hires. The second can wait until October.
  assert.deepEqual(none.hire.schedule.map((group) => [group.offset, group.count]), [[0, 1], [9, 1]]);
  const lagged = plan({ target: 13500000, lag: 3 });
  // Lag of 3: a January hire lands 900,000, so 1.67 and still 2 hires, with 300,000 of room.
  // The second hire can give up three landed months and start in April, not later.
  assert.equal(lagged.hire.needed, 2);
  assert.deepEqual(lagged.hire.schedule.map((group) => [group.offset, group.count]), [[0, 1], [3, 1]]);
  near(lagged.hire.schedule[1].value, 600000);
});

test("an earliest start so late that the lag pushes every booking out of the period is too late", () => {
  const result = plan({ target: 13200000, lag: 3, earliestHire: m(2027, 10) });
  assert.equal(result.hire.tooLate, true);
  assert.equal(result.hire.noBookings, false);
  assert.equal(
    Report.verdict(result, "USD", F),
    "Short by $1,200,000. It is too late in this period for a new hire to help: one who starts in Oct 2027 or later books nothing before the end of Dec 2027."
  );
  assert.match(Report.hireNote(result, "USD", F), /A hire who starts after Sep 2027 adds nothing in this period, because the bookings would land after it ends\.$/);
});

test("the first months of a lagged plan use the team as it was before the plan, each row earlier on the ramp", () => {
  const result = plan({ lag: 2, ramp: [0, 50], team: [{ month: m(2026, 12), count: 2 }] });
  // November: the two had not started. December: at 0%. January: at 50%. From February: ramped.
  assert.equal(result.months[0].source, 10);
  assert.equal(result.months[1].source, 10);
  assert.equal(result.months[2].source, 11);
  assert.equal(result.months[3].source, 12);
  // 1,000,000 + 1,000,000 + 1,100,000 + 9 x 1,200,000.
  near(result.total, 13900000);
  // Twelve reps in November and December land after the period.
  near(result.after, 2400000);
});

test("with a lag, a month's seasonality is the one of the month the bookings land in", () => {
  const season = [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  const result = plan({ lag: 1, season });
  // January lands December's capacity at January's weight: 2 x 12 / 13.
  near(result.months[0].bookings, 1000000 * (24 / 13));
  near(result.months[1].bookings, 1000000 * (12 / 13));
  near(result.total, 12000000);
  // December's capacity lands in the January after the period, at January's weight.
  near(result.after, 1000000 * (24 / 13));
});

test("attrition and a lag together, by hand", () => {
  const result = plan({ lag: 1, attrition: 12 });
  // The team runs 10, 9.9, 9.8 and so on. January is booked by December's ten, February by January's ten.
  near(result.months[0].bookings, 1000000);
  near(result.months[1].bookings, 1000000);
  near(result.months[2].bookings, 990000);
  // 10 + (10 + 9.9 + ... + 9.0) = 10 + 104.5 rep months.
  near(result.total, 11450000);
  // December's 8.9 reps land in January.
  near(result.after, 890000);
});

test("a lag as long as the period means no new hire lands anything in it", () => {
  const result = plan({ lag: 12, target: 13200000 });
  // The team of the twelve months before books the whole period.
  near(result.total, 12000000);
  near(result.after, 12000000);
  assert.equal(result.hire.noBookings, true);
  assert.equal(result.hire.needed, null);
  assert.equal(
    Report.verdict(result, "USD", F),
    "Short by $1,200,000. With these inputs a new hire books nothing in this period, so no number of hires closes the gap. Check the quota, the attainment, the ramp, the non-selling time and the sales cycle lag."
  );
  const longer = plan({ lag: 36, months: 3, target: 13200000 });
  near(longer.total, 3000000);
  near(longer.after, 3000000);
  assert.doesNotMatch(JSON.stringify(longer), /NaN|Infinity/);
});

test("the lag takes whole months from 0 to 36 and nothing else", () => {
  assert.equal(Calc.MAX_LAG, 36);
  assert.equal(plan({ lag: 36 }).lag, 36);
  assert.equal(plan({ lag: 0 }).inputs.lag, 0);
  for (const lag of [37, -1, 2.5, NaN, Infinity, "2", null, undefined, {}]) assert.equal(plan({ lag }).lag, 0, String(lag));
});

test("a planning month and a lag together, by hand", () => {
  const result = plan({ planMonth: APR, booked: 2500000, lag: 2, ramp: [0, 50], team: [{ month: m(2027, 3), count: 2 }], target: 13500000 });
  // Capacity: February 10, March 10 (the two at 0%), April 11, May on 12.
  assert.deepEqual(result.months.slice(0, 4).map((month) => month.source), [10, 10, 11, 12]);
  assert.equal(result.months[0].sourceMonth, m(2027, 2));
  // April and May 1,000,000, June 1,100,000, then six months at 1,200,000.
  near(result.planned, 10300000);
  near(result.total, 12800000);
  near(result.gap, 700000);
  near(result.after, 2400000);
  // An April hire: 0 lands in June, 0.5 in July, then August to December. 5.5 months.
  near(result.hire.value, 550000);
  assert.equal(result.hire.needed, 2);
  assert.equal(result.hire.lastUseful, 5);
});

test("no input makes the lagged or mid-period result hold NaN or Infinity", () => {
  const odd = [0, 1, 36, 1e12, 0.0001];
  odd.forEach((value) => {
    const result = Calc.calculate({ startMonth: JAN, months: 36, quota: value, attainment: 1000, rampedReps: 100000, target: 1e12, booked: 1e12, planMonth: JAN + 35, lag: 36, attrition: 100, backfill: 0 });
    assert.doesNotMatch(JSON.stringify(result), /NaN|Infinity|null,null,null,null,null,null,null,null/);
    assert.equal(result.ready, true);
  });
});

// The words.

test("the verdict says what was booked before the planning month", () => {
  assert.equal(
    verdict({ planMonth: APR, booked: 2500000, target: 13500000 }),
    "Short by $2,000,000, counting $2,500,000 booked before Apr 2027. You need 3 more hires starting in Apr 2027 (2.22 before rounding up)."
  );
  assert.equal(verdict({ planMonth: APR, booked: 2500000 }), "Expected bookings for Jan 2027 to Dec 2027 are $11,500,000, counting $2,500,000 booked before Apr 2027. Type a target to see the gap.");
  assert.equal(verdict({ planMonth: APR, booked: 2500000, target: 11500000 }), "On plan, counting $2,500,000 booked before Apr 2027. Expected bookings of $11,500,000 meet the target. No more hires are needed.");
  // Not used, so not said.
  assert.equal(verdict({ planMonth: JAN, booked: 2500000 }), "Expected bookings for Jan 2027 to Dec 2027 are $12,000,000. Type a target to see the gap.");
});

test("the note under the planning month says what is being done with it", () => {
  const note = (extra) => Report.planNote(plan(extra), "USD", F);
  assert.equal(note({}), "");
  assert.equal(note({ planMonth: APR, booked: 2500000 }), "Planning from Apr 2027. Jan 2027 to Mar 2027 are not worked out, and $2,500,000 booked so far stands in for them. 9 months are left.");
  assert.equal(note({ planMonth: m(2027, 2), booked: 900000 }), "Planning from Feb 2027. Jan 2027 is not worked out, and $900,000 booked so far stands in for it. 11 months are left.");
  assert.equal(note({ planMonth: m(2027, 12) }), "Planning from Dec 2027. Jan 2027 to Nov 2027 are not worked out, and with no booked so far total typed they count as $0. 1 month is left.");
  assert.equal(note({ planMonth: JAN, booked: 5 }), "The planning month is not after the first month of the period, so the whole period is worked out and a booked so far total is not used.");
  assert.equal(note({ planMonth: m(2028, 3) }), "The planning month is after the period ends, so the whole period is worked out and a booked so far total is not used.");
  assert.equal(note({ booked: 5 }), "Type the month you are planning in to use the booked so far total. Until then it is not used.");
  assert.equal(note({ booked: 0 }), "");
  assert.equal(Report.planNote(Calc.calculate({ booked: 5 }), "USD", F), "");
});

test("the figures table names the planning month, the booked total, the lag and what lands after the period", () => {
  const rows = Report.measures(plan({ planMonth: APR, booked: 2500000, lag: 2, target: 13500000 }), "USD", F);
  assert.deepEqual(rows.slice(0, 10).map((row) => [row.label, row.text]), [
    ["Period", "Jan 2027 to Dec 2027 (12 months)"],
    ["Planning from", "Apr 2027 (9 months left)"],
    ["Bookings target", "$13,500,000"],
    ["Booked before Apr 2027", "$2,500,000"],
    ["Expected from Apr 2027 on", "$9,000,000"],
    ["Expected bookings", "$11,500,000"],
    ["Gap to target", "$2,000,000"],
    ["One fully ramped rep, in an average month", "$100,000"],
    ["Sales cycle lag", "2 months"],
    ["Lands after the period, not counted", "$2,000,000"],
  ]);
  assert.deepEqual(rows.slice(10, 15).map((row) => row.label), [
    "Reps on the team, first month planned", "Reps on the team, last month", "Ramped-equivalent reps, average over the months planned",
    "Reps expected to leave in the months planned", "Backfills that start in the months planned",
  ]);
  assert.equal(rows[1].value, "2027-04");
  assert.equal(rows[9].value, 2000000);
  // Without them the table has the rows it always had.
  const plain = Report.measures(plan({ target: 13500000 }), "USD", F).map((row) => row.label);
  assert.deepEqual(plain.slice(0, 6), ["Period", "Bookings target", "Expected bookings", "Gap to target", "One fully ramped rep, in an average month", "Reps on the team, first month"]);
  assert.ok(!plain.some((label) => /lag|Lands after|Planning|Booked/.test(label)));
  assert.equal(Report.measures(plan({ lag: 1 }), "USD", F)[5].text, "1 month");
});

test("the table of months starts with one row for what was booked before the planning month", () => {
  const rows = Report.monthRows(plan({ planMonth: APR, booked: 2500000, target: 13500000 }), "USD", F);
  assert.equal(rows.length, 10);
  assert.deepEqual(rows[0].cells, ["Booked before Apr 2027", "", "", "$2,500,000", "$2,500,000", "$11,000,000"]);
  assert.deepEqual(rows[0].values, ["", "", 2500000, 2500000, 11000000]);
  assert.equal(rows[0].iso, "Booked before 2027-04");
  assert.deepEqual(rows[1].cells, ["Apr 2027", "10", "10", "$1,000,000", "$3,500,000", "$10,000,000"]);
  assert.deepEqual(Report.monthRows(plan({ planMonth: APR, booked: 2500000 }), "USD", F)[0].cells, ["Booked before Apr 2027", "", "", "$2,500,000", "$2,500,000", ""]);
  assert.equal(Report.monthRows(plan({ booked: 2500000 }), "USD", F).length, 12);
});

test("the chart starts with a bar for what is booked so far", () => {
  const rows = Report.chartRows(plan({ planMonth: APR, booked: 2500000, target: 13500000 }), "USD", F);
  assert.equal(rows.length, 11);
  assert.deepEqual(rows[0], { label: "So far", value: 2500000, text: "$2,500,000", kind: "bar-month" });
  assert.deepEqual(rows[1], { label: "Apr 2027", value: 3500000, text: "$3,500,000", kind: "bar-month" });
  assert.equal(rows[10].kind, "bar-target");
  assert.equal(Report.chartRows(plan({ target: 13500000 }), "USD", F).length, 13);
});

test("the note above the table of months explains the first row and the lag", () => {
  const note = (extra) => Report.monthNote(plan(extra), F);
  assert.equal(note({}), "");
  assert.equal(note({ planMonth: APR }), "Months before Apr 2027 are not worked out. The first row is the total booked in them.");
  assert.equal(note({ lag: 1 }), "With a sales cycle lag of 1 month, the bookings in a row come from the ramped-equivalent reps 1 month earlier. The first month uses the team as it was before Jan 2027.");
  assert.equal(
    note({ lag: 2, planMonth: APR, season: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2] }),
    "Months before Apr 2027 are not worked out. The first row is the total booked in them. With a sales cycle lag of 2 months, the bookings in a row come from the " +
      "ramped-equivalent reps 2 months earlier, at the row's own seasonality. The first 2 months use the team as it was before Apr 2027."
  );
  assert.match(note({ lag: 30, months: 6 }), /The first 6 months use the team as it was before Jan 2027\.$/);
});

test("the working shows the arithmetic of the booked so far total and of the lag", () => {
  const lines = Report.working(plan({ planMonth: APR, booked: 2500000, lag: 2, ramp: [0, 50], team: [{ month: m(2027, 3), count: 2 }], target: 13500000 }), "USD", F);
  assert.deepEqual(lines, [
    "One fully ramped rep, in an average month: $1,200,000 / 12 x 100% = $100,000.",
    "Booked so far: $2,500,000 closed before Apr 2027. The plan is worked out for the 9 months from Apr 2027 to Dec 2027, with the team as it is in Apr 2027.",
    "Ramped-equivalent reps in Apr 2027: 10 ramped + 2 x 50% = 11.",
    "Sales cycle lag: bookings land 2 months after the capacity exists. So Apr 2027 is booked by the team of Feb 2027, taken as the team typed was then.",
    "Expected bookings in Apr 2027: 10 ramped-equivalent reps in Feb 2027 x $100,000 = $1,000,000.",
    "Lands after the period: the capacity of Nov 2027 to Dec 2027 would book $2,400,000 after Dec 2027. It is not counted toward the target.",
    "The period: $2,500,000 booked so far + $10,300,000 from Apr 2027 on = $12,800,000. $13,500,000 - $12,800,000 = $700,000 short.",
    "More hires: one hire starting in Apr 2027 adds $550,000 that lands by the end of the period. $700,000 / $550,000 = 1.27, rounded up to 2.",
  ]);
});

test("the working names the team behind the first month when a lag reaches back before the plan", () => {
  const lines = Report.working(plan({ lag: 1, ramp: [0, 50], team: [{ month: m(2026, 11), count: 2 }], season: [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }), "USD", F);
  assert.equal(lines[1], "Ramped-equivalent reps in Jan 2027: 10 ramped + 2 x 100% = 12.");
  assert.equal(lines[2], "Sales cycle lag: bookings land 1 month after the capacity exists, at the seasonality of the month they land in. So Jan 2027 is booked by the team of Dec 2026, taken as the team typed was then.");
  assert.equal(lines[3], "Ramped-equivalent reps in Dec 2026: 10 ramped + 2 x 50% = 11.");
  assert.equal(lines[4], "Expected bookings in Jan 2027: 11 ramped-equivalent reps in Dec 2026 x $100,000 x 1.85 for seasonality = $2,030,769.");
  assert.equal(lines[5], "Lands after the period: the capacity of Dec 2027 would book $2,215,385 after Dec 2027. It is not counted toward the target.");
  // Without a lag or a planning month the working is the old one.
  assert.deepEqual(Report.working(plan({ target: 13500000 }), "USD", F), [
    "One fully ramped rep, in an average month: $1,200,000 / 12 x 100% = $100,000.",
    "Expected bookings in Jan 2027: 10 ramped-equivalent reps x $100,000 = $1,000,000.",
    "The period: the months add up to $12,000,000. $13,500,000 - $12,000,000 = $1,500,000 short.",
    "More hires: one hire starting in Jan 2027 adds $1,200,000 by the end of the period. $1,500,000 / $1,200,000 = 1.25, rounded up to 2.",
  ]);
});

test("the hiring note names the lag", () => {
  assert.equal(
    Report.hireNote(plan({ target: 13200000, lag: 3 }), "USD", F),
    "One new hire who starts in Jan 2027 adds $900,000 by the end of Dec 2027, after ramp, attrition, backfill and the sales cycle lag of 3 months. " +
      "$1,200,000 / $900,000 = 1.33, rounded up to 2. A hire who starts after Sep 2027 adds nothing in this period, because the bookings would land after it ends."
  );
});

test("the Markdown summary carries the planning month, the booked row, the lag and what lands after", () => {
  const summary = Report.buildSummary(plan({ planMonth: APR, booked: 2500000, lag: 2, target: 13500000 }), "USD", F);
  assert.ok(summary.includes("**Short by $2,000,000, counting $2,500,000 booked before Apr 2027. You need 3 more hires starting in Apr 2027 (2.86 before rounding up).**"));
  assert.ok(summary.includes("| Planning from | Apr 2027 (9 months left) |"));
  assert.ok(summary.includes("| Lands after the period, not counted | $2,000,000 |"));
  assert.ok(summary.includes("| Booked before Apr 2027 |  |  | $2,500,000 | $2,500,000 | $11,000,000 |"));
  assert.ok(summary.includes("\nPlanning from Apr 2027. Jan 2027 to Mar 2027 are not worked out, and $2,500,000 booked so far stands in for them. 9 months are left.\n"));
  assert.ok(summary.includes("\nMonths before Apr 2027 are not worked out. The first row is the total booked in them. With a sales cycle lag of 2 months,"));
  assert.ok(summary.includes("| Oct 2027 | $100,000 | 20 |\n| Nov 2027 | $0 | Too late, adds nothing |"));
  assert.doesNotMatch(summary, /NaN|undefined|Jan 2027 \|/);
  // A booked total that is not used is still explained.
  assert.ok(Report.buildSummary(plan({ booked: 5 }), "USD", F).includes("\nType the month you are planning in to use the booked so far total. Until then it is not used.\n"));
});

test("the CSV writes the three new fields only when they are typed, and every row keeps eleven cells", () => {
  const rows = Report.buildCsvRows(plan({ planMonth: APR, booked: 2500000, lag: 2, target: 13500000 }), "USD", F);
  rows.forEach((row) => assert.equal(row.length, 11));
  const typed = rows.filter((row) => row[0] === "Typed").map((row) => [row[1], row[2]]);
  assert.deepEqual(typed.slice(-4), [
    ["Month the plan is made in", "2027-04"],
    ["Booked so far", 2500000],
    ["Sales cycle lag, months", 2],
    ["Planning month and booked so far", "Planning from Apr 2027. Jan 2027 to Mar 2027 are not worked out, and $2,500,000 booked so far stands in for them. 9 months are left."],
  ]);
  assert.deepEqual(rows.find((row) => row[0] === "Month"), ["Month", "Booked before 2027-04", "", "", "", 2500000, 2500000, 11000000, "", "", ""]);
  assert.deepEqual(rows.find((row) => row[1] === "Earliest month a new hire can start").slice(0, 3), ["Typed", "Earliest month a new hire can start", "2027-04"]);
  assert.ok(rows.some((row) => row[0] === "Summary" && row[1] === "Lands after the period, not counted" && row[2] === 2000000));
  const text = Csv.serialize(rows);
  text.split("\r\n").forEach((line) => assert.doesNotMatch(line, /(^|,)"?[=+@\t-]/, line));
  // With none of the three typed there is no row for them.
  const plain = Report.buildCsvRows(plan({ target: 13500000 }), "USD", F);
  assert.ok(!plain.some((row) => /plan is made|Booked so far|lag/.test(String(row[1]))));
  // A lag of 0 that was typed is written, since it was typed.
  assert.ok(Report.buildCsvRows(plan({ lag: 0 }), "USD", F).some((row) => row[1] === "Sales cycle lag, months" && row[2] === 0));
});

// The link.

test("the three new fields travel in a link and come back as typed", () => {
  const values = { startMonth: JAN, quota: 1200000, attainment: 100, rampedReps: 10, planMonth: APR, booked: 2500000.5, lag: 2 };
  const link = Share.encode(values);
  assert.equal(link, "v=1&st=2027-01&pm=2027-04&q=1200000&a=100&rr=10&bk=2500000.5&lg=2");
  const back = Share.decode("#" + link);
  assert.equal(back.planMonth, APR);
  assert.equal(back.booked, 2500000.5);
  assert.equal(back.lag, 2);
  assert.deepEqual(figures(Calc.calculate(back)), figures(Calc.calculate(values)));
});

test("a lag of zero and a booked total of zero survive the trip, and blanks stay blank", () => {
  const back = Share.decode(Share.encode({ lag: 0, booked: 0, target: 5 }));
  assert.equal(back.lag, 0);
  assert.equal(back.booked, 0);
  assert.equal(back.planMonth, null);
  assert.equal(Share.encode({ target: 5, lag: null, booked: null, planMonth: null }), "v=1&t=5");
});

test("new values that are not valid are left out of a link", () => {
  assert.equal(Share.encode({ lag: 37, booked: -1, planMonth: 5 }), "v=1");
  assert.equal(Share.encode({ lag: 1.5, booked: 1e12 + 1, planMonth: APR + 0.5 }), "v=1");
  assert.equal(Share.encode({ lag: "2", booked: "5", planMonth: "2027-04" }), "v=1");
});

for (const [name, fragment] of [
  ["a lag over 36", "#v=1&t=5&lg=37"],
  ["a lag that is not whole", "#v=1&t=5&lg=1.5"],
  ["a negative lag", "#v=1&t=5&lg=-1"],
  ["a word for a lag", "#v=1&t=5&lg=two"],
  ["a lag twice", "#v=1&lg=1&lg=2"],
  ["a negative booked total", "#v=1&bk=-5"],
  ["a booked total over its cap", "#v=1&bk=1000000000001"],
  ["a booked total with an exponent", "#v=1&bk=1e6"],
  ["markup as a booked total", "#v=1&bk=<script>alert(1)</script>"],
  ["a formula as a booked total", "#v=1&bk==HYPERLINK(1)"],
  ["a planning month of 13", "#v=1&pm=2027-13"],
  ["a full date as a planning month", "#v=1&pm=2027-04-01"],
  ["the word today as a planning month", "#v=1&pm=today"],
  ["a planning month before 1990", "#v=1&pm=1989-12"],
  ["markup as a planning month", "#v=1&pm=<img src=x onerror=alert(1)>"],
  ["a key that looks like a new one", "#v=1&t=5&lag=2"],
]) {
  test(`a link with ${name} is refused whole`, () => {
    assert.equal(Share.decode(fragment), null);
  });
}

// The mid-period example.

test("the mid-period example is the example three months in, with a lag of two months", () => {
  const mid = Sample.MID_PERIOD;
  Object.keys(Sample.EXAMPLE).forEach((key) => {
    if (key !== "earliestHire") assert.deepEqual(mid[key], Sample.EXAMPLE[key], key);
  });
  assert.equal(mid.planMonth, APR);
  assert.equal(mid.booked, 1050000);
  assert.equal(mid.lag, 2);
  assert.equal(mid.earliestHire, m(2027, 5));
  // Changing it does not change the first example.
  assert.equal(Sample.EXAMPLE.planMonth, undefined);
  assert.equal(Sample.EXAMPLE.lag, undefined);
  const cleaned = Calc.clean(mid);
  Object.keys(mid).forEach((key) => {
    if (key !== "currency") assert.deepEqual(cleaned[key], mid[key], key);
  });
});

test("the mid-period example's first month, by hand", () => {
  const result = Calc.calculate(Sample.MID_PERIOD);
  // April's team: 5 ramped, 2 from November and 1 from December fully ramped, the February hire at 50%, the April hire at 0%.
  near(result.months[0].ramped, 5 + 2 + 1 + 0.5 + 0);
  assert.equal(result.months[0].reps, 10);
  // April is booked by February's team: 5 ramped, 2 at 75%, 1 at 50%, the February hire at 0%.
  near(result.months[0].source, 5 + 1.5 + 0.5);
  // 7 x 55,200 x 0.9 for April.
  near(result.months[0].bookings, 347760);
  // May is booked by March's team: 5 + 2 x 100% + 1 x 75% + 1 x 25% = 8, at May's weight of 1.
  near(result.months[1].source, 8);
  near(result.months[1].bookings, 441600);
});

test("the mid-period example's answer", () => {
  const result = Calc.calculate(Sample.MID_PERIOD);
  assert.equal(
    Report.verdict(result, "USD", F),
    "Short by $1,247,571, counting $1,050,000 booked before Apr 2027. You need 6 more hires starting in May 2027 (5.94 before rounding up)."
  );
  const cents = (value) => Math.round(value * 100) / 100;
  assert.equal(cents(result.planned), 4502428.97);
  assert.equal(cents(result.total), 5552428.97);
  assert.equal(cents(result.gap), 1247571.03);
  assert.equal(cents(result.after), 884220.39);
  assert.equal(cents(result.hire.value), 210018.53);
  assert.equal(result.hire.needed, 6);
  assert.equal(result.hire.lastUseful, 5);
  assert.equal(Share.encode(Sample.MID_PERIOD), MID_LINK);
  assert.deepEqual(figures(Calc.calculate(Share.decode(MID_LINK))), figures(result));
});

const MID_LINK =
  "v=1&cur=USD&st=2027-01&eh=2027-05&pm=2027-04&n=12&t=6800000&q=900000&a=80&rr=5&at=15&bf=2&ns=8&wa=70&wt=25&bk=1050000&lg=2&rp=0_25_50_75_100" +
  "&se=0.8_0.9_1.1_0.9_1_1.2_0.8_0.7_1.1_1_1.1_1.4&tm=2026-11x2_2026-12x1&hi=2027-02x1_2027-04x1";
