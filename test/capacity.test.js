// The math, checked against cases worked by hand. The comments show the working.
const test = require("node:test");
const assert = require("node:assert/strict");
const Calc = require("../capacity.js");

const m = (year, month) => year * 12 + month - 1;
const JAN = m(2027, 1);
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-6 * Math.max(1, Math.abs(expected)), `${message || ""} got ${actual}, expected ${expected}`);
// Ten ramped reps who each book 100,000 a month: 1,200,000 a year at 100%.
const BASE = { startMonth: JAN, quota: 1200000, attainment: 100, rampedReps: 10 };
const plan = (extra) => Calc.calculate(Object.assign({}, BASE, extra));

test("with nothing typed the plan is not ready and names what is missing", () => {
  const result = Calc.calculate({});
  assert.equal(result.ready, false);
  assert.deepEqual(result.missing, ["startMonth", "quota", "attainment"]);
  assert.deepEqual(Calc.calculate(undefined).missing, ["startMonth", "quota", "attainment"]);
  assert.deepEqual(Calc.calculate(null).missing, ["startMonth", "quota", "attainment"]);
});

test("each missing basic is named on its own", () => {
  assert.deepEqual(Calc.calculate({ startMonth: JAN, quota: 5 }).missing, ["attainment"]);
  assert.deepEqual(Calc.calculate({ quota: 5, attainment: 5 }).missing, ["startMonth"]);
  assert.deepEqual(Calc.calculate({ startMonth: JAN, attainment: 5 }).missing, ["quota"]);
});

test("ten ramped reps at 100,000 a month book 12,000,000 in twelve months", () => {
  const result = plan({});
  assert.equal(result.ready, true);
  assert.equal(result.months.length, 12);
  result.months.forEach((month) => {
    assert.equal(month.reps, 10);
    assert.equal(month.ramped, 10);
    near(month.bookings, 1000000);
  });
  near(result.total, 12000000);
  assert.equal(result.repMonth, 100000);
  assert.equal(result.endMonth, m(2027, 12));
  assert.equal(result.hasTarget, false);
  assert.equal(result.gap, null);
  assert.equal(result.hire, null);
});

test("cumulative bookings and the target left run down month by month", () => {
  const result = plan({ target: 12000000 });
  near(result.months[0].cumulative, 1000000);
  near(result.months[0].left, 11000000);
  near(result.months[5].cumulative, 6000000);
  near(result.months[11].left, 0);
});

test("a target that is exactly met is on plan with nothing over and no hires", () => {
  const result = plan({ target: 12000000 });
  assert.equal(result.short, false);
  assert.equal(result.gap, 0);
  near(result.surplus, 0);
  assert.equal(result.hire, null);
  assert.equal(result.asTyped.needed, 0);
});

test("a target below capacity shows the surplus", () => {
  const result = plan({ target: 11000000 });
  assert.equal(result.short, false);
  near(result.surplus, 1000000);
});

test("with no ramp, one hire in the first month adds twelve months, so a gap of 1,200,000 takes exactly one", () => {
  const result = plan({ target: 13200000 });
  assert.equal(result.short, true);
  near(result.gap, 1200000);
  near(result.hire.value, 1200000);
  near(result.hire.exact, 1);
  assert.equal(result.hire.needed, 1);
  assert.equal(result.hire.best, 0);
  assert.deepEqual(result.hire.schedule.map((g) => [g.offset, g.count]), [[0, 1]]);
});

test("hires needed are rounded up and the exact figure is kept", () => {
  // Gap 1,500,000 / 1,200,000 a hire = 1.25, so 2.
  const result = plan({ target: 13500000 });
  near(result.hire.exact, 1.25);
  assert.equal(result.hire.needed, 2);
});

test("a ramp of 0 then 50 costs a new hire a month and a half", () => {
  // Start in month 1 of 12: 0 + 0.5 + 10 full months = 10.5 months = 1,050,000.
  const result = plan({ target: 13200000, ramp: [0, 50] });
  near(result.hire.value, 1050000);
  // 1,200,000 / 1,050,000 = 1.142857, so 2.
  near(result.hire.exact, 1200000 / 1050000);
  assert.equal(result.hire.needed, 2);
});

test("working backwards, the second of two hires can wait until October", () => {
  // Two hires in January add 2,100,000 against a gap of 1,200,000: 900,000 to spare.
  // A hire with n months left adds (n - 1.5) x 100,000. Giving up 900,000 leaves
  // 150,000, which is n = 3 months: October, November, December.
  const result = plan({ target: 13200000, ramp: [0, 50] });
  assert.deepEqual(result.hire.schedule.map((g) => [g.offset, g.count, g.first, g.last]), [[0, 1, 1, 1], [9, 1, 2, 2]]);
  near(result.hire.schedule[0].value + result.hire.schedule[1].value, 1200000);
});

test("the table by start month falls as the start gets later, and the last month is too late", () => {
  const result = plan({ target: 13200000, ramp: [0, 50] });
  const rows = result.hire.byStart;
  assert.equal(rows.length, 12);
  near(rows[0].value, 1050000);
  near(rows[10].value, 50000);
  assert.equal(rows[10].hires, 24);
  assert.equal(rows[11].value, 0);
  assert.equal(rows[11].hires, null);
  assert.equal(rows[11].exact, null);
  assert.equal(result.hire.lastUseful, 10);
});

test("a ramp list of one number holds for one month, then the rep is fully ramped", () => {
  // 0.5 + 11 = 11.5 months.
  const result = plan({ target: 13200000, ramp: [50] });
  near(result.hire.value, 1150000);
});

test("a long ramp of 36 months is used in full", () => {
  const ramp = [];
  for (let i = 0; i < 36; i++) ramp.push(10);
  const result = plan({ target: 13200000, ramp });
  // Twelve months at 10%.
  near(result.hire.value, 120000);
  assert.equal(result.inputs.ramp.length, 36);
});

test("a ramp longer than 36 is cut at 36, and a ramp with a bad number is not used", () => {
  const ramp = [];
  for (let i = 0; i < 50; i++) ramp.push(10);
  assert.equal(Calc.clean({ ramp }).ramp.length, 36);
  assert.deepEqual(Calc.clean({ ramp: [0, 150] }).ramp, []);
  assert.deepEqual(Calc.clean({ ramp: [0, -1] }).ramp, []);
  assert.deepEqual(Calc.clean({ ramp: [0, "50"] }).ramp, []);
  assert.deepEqual(Calc.clean({ ramp: "0,50" }).ramp, []);
});

test("a ramp of all zeros for the whole period means no hire can help", () => {
  const ramp = [];
  for (let i = 0; i < 12; i++) ramp.push(0);
  const result = plan({ target: 13200000, ramp });
  assert.equal(result.hire.noBookings, true);
  assert.equal(result.hire.tooLate, true);
  assert.equal(result.hire.needed, null);
  assert.deepEqual(result.hire.schedule, []);
});

test("rampAt gives 0 before the start, the list while it lasts and 1 after", () => {
  assert.equal(Calc.rampAt([0, 25, 50], -1), 0);
  assert.equal(Calc.rampAt([0, 25, 50], 0), 0);
  assert.equal(Calc.rampAt([0, 25, 50], 1), 0.25);
  assert.equal(Calc.rampAt([0, 25, 50], 2), 0.5);
  assert.equal(Calc.rampAt([0, 25, 50], 3), 1);
  assert.equal(Calc.rampAt([], 0), 1);
});

test("a rep who started two months before the period is two months into the ramp", () => {
  // Ramp 0, 25, 50, 75, 100. Started November, so January is the third month: 50%.
  const result = Calc.calculate({ startMonth: JAN, quota: 1200000, attainment: 100, ramp: [0, 25, 50, 75, 100], team: [{ month: m(2026, 11), count: 2 }] });
  assert.deepEqual(result.months.slice(0, 4).map((x) => x.ramped), [1, 1.5, 2, 2]);
  assert.deepEqual(result.months.slice(0, 4).map((x) => x.reps), [2, 2, 2, 2]);
  // 100,000 + 150,000 + 10 x 200,000.
  near(result.total, 2250000);
});

test("a rep who started long ago is fully ramped", () => {
  const result = Calc.calculate({ startMonth: JAN, quota: 1200000, attainment: 100, ramp: [0, 50], team: [{ month: m(2020, 1), count: 1 }] });
  near(result.total, 1200000);
});

test("a planned hire counts from the month it starts, at the first ramp percent", () => {
  // Starts in April (month 4 of 12): 0, 50, then 7 full months = 7.5 months.
  const result = Calc.calculate({ startMonth: JAN, quota: 1200000, attainment: 100, ramp: [0, 50], hires: [{ month: m(2027, 4), count: 2 }] });
  assert.deepEqual(result.months.map((x) => x.reps), [0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2, 2]);
  assert.deepEqual(result.months.slice(2, 6).map((x) => x.ramped), [0, 0, 1, 2]);
  near(result.total, 1500000);
});

test("a hire in the last month is on the team but books only what the ramp allows", () => {
  const ramped = Calc.calculate({ startMonth: JAN, quota: 1200000, attainment: 100, hires: [{ month: m(2027, 12), count: 1 }] });
  assert.equal(ramped.months[11].reps, 1);
  near(ramped.total, 100000);
  const ramping = Calc.calculate({ startMonth: JAN, quota: 1200000, attainment: 100, ramp: [0, 50], hires: [{ month: m(2027, 12), count: 1 }] });
  assert.equal(ramping.months[11].reps, 1);
  assert.equal(ramping.total, 0);
});

test("rows that start after the period do nothing and are counted", () => {
  const result = plan({ team: [{ month: m(2028, 1), count: 3 }], hires: [{ month: m(2028, 6), count: 1 }, { month: m(2029, 1), count: 1 }] });
  near(result.total, 12000000);
  assert.deepEqual(result.outside, { team: 1, hires: 2 });
});

test("attainment over 100 is allowed and scales bookings", () => {
  near(plan({ attainment: 150 }).total, 18000000);
  near(plan({ attainment: 1000 }).total, 120000000);
  assert.equal(plan({ attainment: 1001 }).ready, false);
});

test("attainment of zero books nothing and no number of hires closes a gap", () => {
  const result = plan({ attainment: 0, target: 1000 });
  assert.equal(result.total, 0);
  assert.equal(result.short, true);
  assert.equal(result.hire.noBookings, true);
  assert.equal(result.hire.needed, null);
});

test("a quota of zero books nothing", () => {
  const result = plan({ quota: 0, target: 1000 });
  assert.equal(result.total, 0);
  assert.equal(result.hire.noBookings, true);
});

test("non-selling time takes its share off every month", () => {
  near(plan({ nonSelling: 25 }).total, 9000000);
  near(plan({ nonSelling: 0 }).total, 12000000);
  assert.equal(plan({ nonSelling: 100 }).total, 0);
  // Over 100 is treated as blank.
  near(plan({ nonSelling: 101 }).total, 12000000);
});

test("seasonality moves bookings between months and keeps a full year the same", () => {
  // Weights 2, 1, 1, ... sum to 13. One rep on a 1,300,000 quota books
  // 200,000 in January and 100,000 in each other month.
  const season = [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  const result = Calc.calculate({ startMonth: JAN, quota: 1300000, attainment: 100, rampedReps: 1, season });
  near(result.months[0].bookings, 200000);
  near(result.months[1].bookings, 100000);
  near(result.months[0].factor, 24 / 13);
  near(result.total, 1300000);
});

test("seasonality follows the calendar when the period crosses a year end", () => {
  // The period starts in November 2026, so January is its third month.
  const season = [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  const result = Calc.calculate({ startMonth: m(2026, 11), months: 6, quota: 1300000, attainment: 100, rampedReps: 1, season });
  assert.deepEqual(result.months.map((x) => x.month), [m(2026, 11), m(2026, 12), m(2027, 1), m(2027, 2), m(2027, 3), m(2027, 4)]);
  near(result.months[2].bookings, 200000);
  near(result.months[0].bookings, 100000);
  near(result.total, 700000);
  assert.equal(result.endMonth, m(2027, 4));
});

test("seasonality needs exactly twelve usable weights that are not all zero", () => {
  assert.equal(Calc.clean({ season: [1, 2, 3] }).season, null);
  assert.equal(Calc.clean({ season: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }).season, null);
  assert.equal(Calc.clean({ season: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, -1] }).season, null);
  assert.equal(Calc.clean({ season: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, NaN] }).season, null);
  assert.equal(Calc.clean({ season: "1,1,1" }).season, null);
  assert.equal(Calc.clean({ season: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }).season.length, 12);
});

test("a month with a weight of zero books nothing", () => {
  const season = [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  const result = Calc.calculate({ startMonth: JAN, quota: 1100000, attainment: 100, rampedReps: 1, season });
  assert.equal(result.months[0].bookings, 0);
  near(result.total, 1100000);
});

test("attrition of zero or blank leaves the team as it is", () => {
  assert.equal(plan({ attrition: 0 }).endReps, 10);
  assert.equal(plan({}).endReps, 10);
  assert.equal(plan({ attrition: 0 }).leavers, 0);
});

test("attrition of 12% a year takes 1% of the group each month", () => {
  // 100 reps: 100, 99, 98 ... 89 on the team. Sum = 1,134 rep months.
  const result = plan({ rampedReps: 100, attrition: 12 });
  near(result.months[0].reps, 100);
  near(result.months[1].reps, 99);
  near(result.months[11].reps, 89);
  near(result.total, 113400000);
  // One leaves at the end of every month, the last month included.
  near(result.leavers, 12);
  assert.equal(result.refills, 0);
});

test("attrition of 100% with no backfill empties the team after twelve months", () => {
  // 12 reps: 12, 11, 10 ... 1 on the team. 78 rep months.
  const result = plan({ rampedReps: 12, attrition: 100 });
  result.months.forEach((month, i) => near(month.reps, 12 - i));
  near(result.total, 7800000);
  near(result.leavers, 12);
  // In an eighteen month period nobody is left from month 13.
  const longer = plan({ rampedReps: 12, attrition: 100, months: 18 });
  near(longer.months[11].reps, 1);
  assert.equal(longer.months[12].reps, 0);
  assert.equal(longer.months[17].reps, 0);
  near(longer.total, 7800000);
});

test("a backfill of zero months keeps every seat filled", () => {
  const result = plan({ rampedReps: 12, attrition: 100, backfill: 0 });
  result.months.forEach((month) => near(month.reps, 12));
  // With no ramp, a backfill is as good as the rep who left.
  near(result.total, 14400000);
});

test("a backfill of one month leaves each seat empty for one month", () => {
  // 12 reps at 100% a year lose 1 a month. Month 1: 12. Month 2: 11.
  // Month 3: 10 + the first backfill = 11.
  // Month 4: 9 + the first backfill less a twelfth + the second backfill = 10.9167.
  const result = plan({ rampedReps: 12, attrition: 100, backfill: 1 });
  near(result.months[0].reps, 12);
  near(result.months[1].reps, 11);
  near(result.months[2].reps, 11);
  near(result.months[3].reps, 9 + 11 / 12 + 1);
});

test("a backfill starts at the first ramp month", () => {
  // Month 2 has 11 ramped reps and one backfill at 0%.
  const result = plan({ rampedReps: 12, attrition: 100, backfill: 0, ramp: [0] });
  near(result.months[1].reps, 12);
  near(result.months[1].ramped, 11);
});

test("a backfill that would start after the period ends is not counted", () => {
  const result = plan({ rampedReps: 12, attrition: 100, backfill: 36 });
  assert.equal(result.refills, 0);
  near(result.total, 7800000);
});

test("a new hire is subject to attrition like everyone else", () => {
  // 100% a year, no backfill, no ramp: a January hire is worth
  // 1 + 11/12 + ... + 1/12 = 6.5 months.
  const result = plan({ rampedReps: 12, attrition: 100, target: 99999999 });
  near(result.hire.value, 650000);
});

test("walk follows one group through ramp and attrition", () => {
  const path = Calc.walk(4, [50], 0.25, null, [{ start: 0, size: 4, ramped: false }]);
  assert.deepEqual(path.reps, [4, 3, 2, 1]);
  assert.deepEqual(path.ramped, [2, 3, 2, 1]);
  assert.deepEqual(path.leavers, [1, 1, 1, 1]);
  assert.deepEqual(path.refills, [0, 0, 0, 0]);
});

test("walk ignores a group that starts after the period or has no size", () => {
  const path = Calc.walk(3, [], 0, null, [{ start: 3, size: 5 }, { start: 0, size: 0 }]);
  assert.deepEqual(path.reps, [0, 0, 0]);
});

test("the earliest month a new hire can start moves the answer", () => {
  // No ramp. From April there are 9 months left: 900,000 a hire.
  const result = plan({ target: 13200000, earliestHire: m(2027, 4) });
  assert.equal(result.hire.earliest, 3);
  assert.equal(result.hire.best, 3);
  near(result.hire.value, 900000);
  near(result.hire.exact, 1200000 / 900000);
  assert.equal(result.hire.needed, 2);
  assert.equal(result.hire.byStart.length, 9);
  assert.equal(result.hire.byStart[0].offset, 3);
});

test("an earliest month before the period counts as the first month", () => {
  const result = plan({ target: 13200000, earliestHire: m(2026, 6) });
  assert.equal(result.hire.earliest, 0);
  assert.equal(result.hire.best, 0);
});

test("it is too late when the earliest start is the last month and the ramp starts at zero", () => {
  const result = plan({ target: 13200000, ramp: [0, 50], earliestHire: m(2027, 12) });
  assert.equal(result.hire.tooLate, true);
  assert.equal(result.hire.noBookings, false);
  assert.equal(result.hire.needed, null);
  assert.equal(result.hire.best, null);
  assert.equal(result.hire.lastUseful, 10);
  assert.equal(result.earliestOutside, false);
  assert.deepEqual(result.hire.byStart.map((row) => row.hires), [null]);
});

test("it is too late when the earliest start is after the period", () => {
  const result = plan({ target: 13200000, earliestHire: m(2028, 3) });
  assert.equal(result.hire.tooLate, true);
  assert.equal(result.earliestOutside, true);
  assert.deepEqual(result.hire.byStart, []);
});

test("rep counts that are not whole are used as they are", () => {
  const result = plan({ rampedReps: 2.5, team: [{ month: JAN, count: 0.5 }] });
  assert.equal(result.startReps, 3);
  near(result.total, 3600000);
});

test("a period of one month and a period of 36 months both work", () => {
  near(plan({ months: 1 }).total, 1000000);
  assert.equal(plan({ months: 1 }).months.length, 1);
  near(plan({ months: 36 }).total, 36000000);
  assert.equal(plan({ months: 36 }).endMonth, m(2029, 12));
});

test("months that are blank, zero, not whole or over 36 fall back to 12", () => {
  for (const months of [null, undefined, 0, 2.5, 37, -3, NaN, "6", Infinity]) assert.equal(plan({ months }).months.length, 12, String(months));
});

test("a period can start in December and run into the next year", () => {
  const result = plan({ startMonth: m(2026, 12), months: 3 });
  assert.deepEqual(result.months.map((x) => x.month), [m(2026, 12), m(2027, 1), m(2027, 2)]);
});

test("huge numbers stay finite and the schedule still ends", () => {
  const result = Calc.calculate({ startMonth: JAN, quota: 1, attainment: 100, target: 1e12, ramp: [0, 25, 50, 75, 100], attrition: 30, backfill: 3 });
  assert.ok(isFinite(result.hire.exact));
  assert.ok(result.hire.needed > 1e11);
  let scheduled = 0;
  result.hire.schedule.forEach((group) => (scheduled += group.count));
  assert.equal(scheduled, result.hire.needed);
  const big = Calc.calculate({ startMonth: JAN, quota: 1e12, attainment: 1000, rampedReps: 100000, target: 1e12 });
  assert.ok(isFinite(big.total));
  assert.equal(big.short, false);
});

test("numbers over the caps are treated as blank", () => {
  assert.equal(Calc.clean({ target: 1e12 + 1 }).target, null);
  assert.equal(Calc.clean({ quota: 1e13 }).quota, null);
  assert.equal(Calc.clean({ rampedReps: 100001 }).rampedReps, null);
  assert.equal(Calc.clean({ attrition: 100.5 }).attrition, null);
  assert.equal(Calc.clean({ backfill: 37 }).backfill, null);
  assert.equal(Calc.clean({ backfill: 1.5 }).backfill, null);
  assert.equal(Calc.clean({ backfill: 0 }).backfill, 0);
});

for (const bad of [-1, NaN, Infinity, -Infinity, "5", null, undefined, {}, [], true]) {
  test(`a value of ${String(JSON.stringify(bad))} (${typeof bad}) is treated as blank everywhere`, () => {
    const c = Calc.clean({
      startMonth: bad, months: bad, target: bad, quota: bad, attainment: bad, rampedReps: bad, attrition: bad, backfill: bad, nonSelling: bad,
      earliestHire: bad, whatIfAttainment: bad, whatIfAttrition: bad, ramp: bad, season: bad, team: bad, hires: bad,
    });
    ["startMonth", "target", "quota", "attainment", "rampedReps", "attrition", "backfill", "nonSelling", "earliestHire", "whatIfAttainment", "whatIfAttrition", "season"].forEach((key) =>
      assert.equal(c[key], null, key)
    );
    assert.equal(c.months, 12);
    assert.deepEqual(c.ramp, []);
    assert.deepEqual(c.team, []);
    assert.deepEqual(c.hires, []);
  });
}

test("rows with a bad month, a bad count or a count of zero are left out", () => {
  const rows = [
    { month: JAN, count: 2 }, { month: JAN, count: 0 }, { month: JAN, count: -1 }, { month: 1.5, count: 1 }, { month: 5, count: 1 },
    { month: JAN, count: NaN }, null, "x", { month: m(2101, 1), count: 1 }, { month: JAN, count: 100001 }, { count: 2 },
  ];
  assert.deepEqual(Calc.clean({ team: rows }).team, [{ month: JAN, count: 2 }]);
});

test("at most 30 rows are read from a list", () => {
  const rows = [];
  for (let i = 0; i < 45; i++) rows.push({ month: JAN, count: 1 });
  assert.equal(Calc.clean({ hires: rows }).hires.length, 30);
});

test("a start month outside 1990 to 2100 is not a start month", () => {
  assert.equal(Calc.clean({ startMonth: m(1989, 12) }).startMonth, null);
  assert.equal(Calc.clean({ startMonth: m(1990, 1) }).startMonth, m(1990, 1));
  assert.equal(Calc.clean({ startMonth: m(2100, 12) }).startMonth, m(2100, 12));
  assert.equal(Calc.clean({ startMonth: m(2101, 1) }).startMonth, null);
});

test("a target of zero counts as no target", () => {
  const result = plan({ target: 0 });
  assert.equal(result.hasTarget, false);
  assert.equal(result.hire, null);
});

test("no team at all books nothing, and the whole target is the gap", () => {
  const result = Calc.calculate({ startMonth: JAN, quota: 1200000, attainment: 100, target: 2400000 });
  assert.equal(result.total, 0);
  near(result.gap, 2400000);
  assert.equal(result.hire.needed, 2);
  assert.equal(result.startReps, 0);
});

test("the what-if for attainment works the whole plan out again", () => {
  const result = plan({ target: 12000000, whatIfAttainment: 90 });
  near(result.whatIf.attainment.total, 10800000);
  near(result.whatIf.attainment.gap, 1200000);
  // One hire at 90% adds 1,080,000. 1,200,000 / 1,080,000 = 1.11, so 2.
  near(result.whatIf.attainment.exact, 1200000 / 1080000);
  assert.equal(result.whatIf.attainment.needed, 2);
  assert.equal(result.whatIf.attrition, null);
  // The plan as typed is not changed by it.
  assert.equal(result.short, false);
  assert.equal(result.asTyped.needed, 0);
});

test("the what-if for attrition works the whole plan out again", () => {
  const result = plan({ rampedReps: 100, target: 120000000, whatIfAttrition: 12 });
  near(result.whatIf.attrition.total, 113400000);
  near(result.whatIf.attrition.gap, 6600000);
  assert.equal(result.whatIf.attainment, null);
  assert.equal(result.short, false);
});

test("a what-if of zero is still a what-if", () => {
  const result = plan({ rampedReps: 100, attrition: 12, target: 120000000, whatIfAttrition: 0, whatIfAttainment: 0 });
  near(result.whatIf.attrition.total, 120000000);
  assert.equal(result.whatIf.attrition.short, false);
  assert.equal(result.whatIf.attainment.total, 0);
  assert.equal(result.whatIf.attainment.tooLate, true);
});

test("hirePlan picks the best month, rounds up and spreads the room", () => {
  const plan = Calc.hirePlan(250, [100, 80, 60, 0], 0);
  assert.equal(plan.best, 0);
  assert.equal(plan.needed, 3);
  near(plan.exact, 2.5);
  // Room is 50. The last hire can give up 40 (start in the third month), and
  // the 10 that is left is not enough to move another.
  assert.deepEqual(plan.schedule.map((g) => [g.offset, g.count]), [[0, 2], [2, 1]]);
  assert.equal(plan.lastUseful, 2);
});

test("hirePlan gives exactly the hires needed when nothing is rounded", () => {
  const plan = Calc.hirePlan(300, [100, 80, 60, 0], 0);
  assert.equal(plan.needed, 3);
  assert.deepEqual(plan.schedule.map((g) => [g.offset, g.count]), [[0, 3]]);
});

test("hirePlan lets every hire wait when waiting costs nothing", () => {
  const plan = Calc.hirePlan(250, [100, 100, 100, 0], 0);
  assert.deepEqual(plan.schedule.map((g) => [g.offset, g.count]), [[2, 3]]);
});

test("hirePlan uses a later month when it is worth more than the earliest", () => {
  const plan = Calc.hirePlan(100, [10, 50, 20], 0);
  assert.equal(plan.best, 1);
  assert.equal(plan.needed, 2);
});

test("hirePlan with no month that adds anything says so", () => {
  const none = Calc.hirePlan(100, [0, 0, 0], 0);
  assert.equal(none.tooLate, true);
  assert.equal(none.noBookings, true);
  const late = Calc.hirePlan(100, [50, 0, 0], 1);
  assert.equal(late.tooLate, true);
  assert.equal(late.noBookings, false);
  assert.equal(late.lastUseful, 0);
});

test("the scheduled hires always close the gap", () => {
  for (const target of [12500000, 13200000, 15000000, 20000000, 31000000]) {
    const result = plan({ target, ramp: [0, 25, 50, 75, 100], attrition: 20, backfill: 2, earliestHire: m(2027, 3) });
    let added = 0;
    let count = 0;
    result.hire.schedule.forEach((group) => {
      added += group.count * group.value;
      count += group.count;
    });
    assert.equal(count, result.hire.needed);
    assert.ok(added >= result.gap - 1e-3, `${target}: ${added} against ${result.gap}`);
    // One hire fewer, all in the best month, would not be enough.
    assert.ok((result.hire.needed - 1) * result.hire.value < result.gap);
  }
});

test("the result never holds NaN or Infinity, whatever is typed", () => {
  const check = (value, where) => {
    if (typeof value === "number") assert.ok(isFinite(value), where);
    else if (Array.isArray(value)) value.forEach((item, i) => check(item, where + "[" + i + "]"));
    else if (value && typeof value === "object") Object.keys(value).forEach((key) => check(value[key], where + "." + key));
  };
  for (const extra of [
    {}, { target: 1 }, { target: 1e12, quota: 0 }, { attainment: 0, target: 5 }, { attrition: 100, backfill: 0, target: 1e12 },
    { months: 36, attrition: 100, backfill: 0, ramp: [0], target: 1e9 }, { rampedReps: 0, target: 5 }, { nonSelling: 100, target: 5 },
    { whatIfAttainment: 0, whatIfAttrition: 100, target: 5 },
  ])
    check(plan(extra), "result");
});

test("the limits are the ones the page and the docs give", () => {
  assert.equal(Calc.MAX_MONEY, 1e12);
  assert.equal(Calc.MAX_REPS, 100000);
  assert.equal(Calc.MAX_MONTHS, 36);
  assert.equal(Calc.MAX_RAMP, 36);
  assert.equal(Calc.MAX_ROWS, 30);
  assert.equal(Calc.MAX_ATTAINMENT, 1000);
  assert.equal(Calc.MAX_BACKFILL, 36);
  assert.equal(Calc.DEFAULT_MONTHS, 12);
});

test("a gap under half a currency unit is on plan, since it would print as zero", () => {
  // One ramped rep at 1,200 a year books 100 in a one month period.
  const tiny = { startMonth: JAN, months: 1, quota: 1200, attainment: 100, rampedReps: 1 };
  const result = Calc.calculate(Object.assign({}, tiny, { target: 100.3 }));
  assert.equal(result.short, false);
  assert.equal(result.gap, 0);
  assert.equal(result.surplus, 0);
  assert.equal(result.hire, null);
  assert.equal(result.asTyped.needed, 0);
  assert.equal(Calc.calculate(Object.assign({}, tiny, { target: 100.49 })).short, false);
});

test("a gap of half a currency unit or more is still short", () => {
  const tiny = { startMonth: JAN, months: 1, quota: 1200, attainment: 100, rampedReps: 1 };
  const half = Calc.calculate(Object.assign({}, tiny, { target: 100.5 }));
  assert.equal(half.short, true);
  near(half.gap, 0.5);
  assert.equal(half.hire.needed, 1);
  assert.equal(Calc.calculate(Object.assign({}, tiny, { target: 101 })).short, true);
});
