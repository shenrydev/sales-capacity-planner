// A second, separate working of the plan, checked against capacity.js on a
// few hundred made-up plans from a fixed seed.
//
// capacity.js walks each group of reps through the period by its offset from
// the first month. The simulation here shares no code with it. It keeps a
// ledger of cohorts by calendar month, steps one month at a time, lets each
// cohort lose people as it goes, opens one backfill cohort for all the seats
// that fall due in a month, writes down the capacity of every month, and
// only then moves each month's bookings later by the sales cycle lag.
//
// It also covers the three later additions the same way. A dated departure
// is a cohort of its own with a last month, taken out of the ramped reps. An
// empty seat is a cohort that joins in the month it is filled. The cost of
// the hires needed is the months of people the plan pays for with those
// hires, minus the months it pays for without them. A plan with teams is one
// simulation for each team, added up.
const test = require("node:test");
const assert = require("node:assert/strict");
const Calc = require("../capacity.js");

// How many of the 400 plans turned out to be of each kind.
const SEEN = { lag: 254, planning: 180, both: 116, short: 247, tooLate: 67, withHires: 180 };

function seeded(seed) {
  let state = seed >>> 0;
  return function () {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// How many of the new plans turned out to be of each kind.
const SEEN_DATED = { dated: 245, capped: 30, seats: 219, both: 160, cost: 135, backfilled: 133 };
const SEEN_TEAMS = { six: 43, short: 139, options: 386, cost: 321, ownShort: 628, dated: 671, planning: 128, lag: 207, skipped: 36 };

// The plan, month by calendar month. `more` is a list of more hires to add,
// as { month, count }.
function simulate(plan, more) {
  const length = plan.months === null ? 12 : plan.months;
  const end = plan.startMonth + length - 1;
  const planning = plan.planMonth !== null && plan.planMonth > plan.startMonth && plan.planMonth <= end;
  const first = planning ? plan.planMonth : plan.startMonth;
  const lag = plan.lag === null ? 0 : plan.lag;
  const monthlyLoss = (plan.attrition === null ? 0 : plan.attrition) / 100 / 12;
  const rampShare = (age) => (age < 0 ? 0 : age < plan.ramp.length ? plan.ramp[age] / 100 : 1);
  const typed = plan.team.concat(plan.hires);

  // The ledger: who joined the plan when, and when they started the job.
  const cohorts = [];
  // Dated departures inside the months planned, earliest first, for as long
  // as there are ramped reps left to take them from.
  const ramped = plan.rampedReps || 0;
  let dated = 0;
  (plan.departures || [])
    .map((row, at) => ({ month: row.month, count: row.count, at }))
    .sort((a, b) => a.month - b.month || a.at - b.at)
    .forEach((row) => {
      if (row.month < first || row.month > end) return;
      const size = Math.min(row.count, ramped - dated);
      if (size <= 0) return;
      dated += size;
      cohorts.push({ joined: first, started: null, size, last: row.month });
    });
  if (ramped - dated > 0) cohorts.push({ joined: first, started: null, size: ramped - dated });
  typed.concat(more || []).forEach((row) => {
    if (row.month <= end) cohorts.push({ joined: Math.max(row.month, first), started: row.month, size: row.count });
  });
  // A seat that is empty when the plan starts joins in the month it is filled.
  (plan.seats || []).forEach((row) => {
    if (row.month >= first && row.month <= end) cohorts.push({ joined: row.month, started: row.month, size: row.count });
  });

  const capacity = new Map();
  const heads = new Map();
  // Before the plan starts: the team as typed, each row earlier on the ramp.
  for (let month = first - lag; month < first; month++) {
    let reps = plan.rampedReps || 0;
    typed.forEach((row) => (reps += row.count * rampShare(month - row.month)));
    capacity.set(month, reps);
  }
  // The plan itself. Seats that fall due this month join the ledger first.
  const seats = new Map();
  for (let month = first; month <= end; month++) {
    if (seats.has(month)) cohorts.push({ joined: month, started: month, size: seats.get(month) });
    let ramped = 0;
    let people = 0;
    for (let i = 0; i < cohorts.length; i++) {
      const cohort = cohorts[i];
      if (cohort.joined > month) continue;
      // A cohort with a last month is all there until then, and then gone.
      const left = (served) => {
        if (cohort.last !== undefined) return cohort.joined + served <= cohort.last ? cohort.size : 0;
        const share = 1 - monthlyLoss * served;
        return share < 1e-12 ? 0 : cohort.size * share;
      };
      const here = left(month - cohort.joined);
      if (here <= 0) continue;
      people += here;
      ramped += here * (cohort.started === null ? 1 : rampShare(month - cohort.started));
      const leaving = here - left(month - cohort.joined + 1);
      if (leaving > 0 && plan.backfill !== null) {
        const seat = month + 1 + plan.backfill;
        if (seat <= end) seats.set(seat, (seats.get(seat) || 0) + leaving);
      }
    }
    capacity.set(month, ramped);
    heads.set(month, people);
  }

  // What one ramped rep books in a calendar month.
  let mean = 1;
  if (plan.season) mean = plan.season.reduce((sum, weight) => sum + weight, 0) / 12;
  const repMonth = (month) =>
    (plan.quota / 12) * (plan.attainment / 100) * (1 - (plan.nonSelling === null ? 0 : plan.nonSelling) / 100) * (plan.season ? plan.season[((month % 12) + 12) % 12] / mean : 1);

  // Move every month's bookings later by the lag.
  const landed = [];
  for (let i = 0; i <= end - first; i++) landed.push(0);
  let after = 0;
  capacity.forEach((reps, month) => {
    const lands = month + lag;
    const amount = reps * repMonth(lands);
    if (lands <= end) landed[lands - first] += amount;
    else if (month >= first) after += amount;
  });
  const booked = planning && plan.booked !== null ? plan.booked : 0;
  const planned = landed.reduce((sum, amount) => sum + amount, 0);
  // The months of people the plan pays for.
  let paid = 0;
  heads.forEach((people) => (paid += people));
  return { first, end, landed, after, planned, total: booked + planned, capacity, heads, booked, paid, dated };
}

// One team of a plan as a plan of its own: the shared fields, and the
// team's own numbers. Nothing is booked so far for a team by itself.
function teamPlan(plan, team) {
  const own = team === null ? { target: plan.teamTarget === undefined ? null : plan.teamTarget } : Object.assign({}, team, { ramp: team.ramp && team.ramp.length > 0 ? team.ramp : plan.ramp });
  return Object.assign({}, plan, own, { booked: null, extra: [] });
}

// The teams a plan has: the first, then each later one with a quota and an attainment.
function teamPlans(plan) {
  const list = [{ number: 1, plan: teamPlan(plan, null) }];
  (plan.extra || []).forEach((team, at) => {
    if (team && team.quota !== null && team.attainment !== null) list.push({ number: at + 2, plan: teamPlan(plan, team) });
  });
  return list;
}

// More fields for a made-up plan: a cost, dated departures and empty seats.
function addDated(random, plan) {
  const pick = (low, high) => low + Math.floor(random() * (high - low + 1));
  const rows = (most, low, high) => {
    const list = [];
    const count = pick(0, most);
    for (let i = 0; i < count; i++) list.push({ month: plan.startMonth + pick(low, high), count: random() < 0.2 ? pick(1, 12) / 4 : pick(1, 3) });
    return list;
  };
  plan.cost = random() < 0.8 ? pick(0, 400) * 1000 : null;
  plan.departures = rows(4, -2, plan.months + 1);
  plan.seats = rows(3, -1, plan.months + 1);
  return plan;
}

// A made-up team after the first.
function anyTeam(random, plan) {
  const pick = (low, high) => low + Math.floor(random() * (high - low + 1));
  const maybe = (chance, make) => (random() < chance ? make() : null);
  const quota = pick(10, 2000) * 1000;
  const rampedReps = pick(0, 20);
  const ramp = [];
  const steps = random() < 0.4 ? 0 : pick(1, 6);
  for (let i = 0; i < steps; i++) ramp.push(Math.min(100, Math.round((100 * i) / steps + random() * 20)));
  const team = addDated(random, { startMonth: plan.startMonth, months: plan.months });
  return {
    target: maybe(0.7, () => Math.round((quota / 12) * plan.months * (rampedReps + 1) * (0.3 + random() * 1.7))),
    quota,
    attainment: Math.round(random() * 15000) / 100,
    ramp,
    rampedReps,
    team: random() < 0.5 ? [{ month: plan.startMonth - pick(1, 12), count: pick(1, 5) }] : [],
    hires: random() < 0.5 ? [{ month: plan.startMonth + pick(0, plan.months + 1), count: pick(1, 4) }] : [],
    departures: team.departures,
    seats: team.seats,
    cost: team.cost,
  };
}

// A made-up plan that uses every field, the three new ones included.
function anyPlan(random) {
  const pick = (low, high) => low + Math.floor(random() * (high - low + 1));
  const maybe = (chance, make) => (random() < chance ? make() : null);
  const startMonth = pick(2020, 2030) * 12 + pick(0, 11);
  const months = pick(1, 36);
  const quota = pick(10, 2000) * 1000;
  const rampedReps = random() < 0.2 ? Math.round(random() * 3000) / 100 : pick(0, 30);
  const ramp = [];
  const steps = pick(0, 8);
  for (let i = 0; i < steps; i++) ramp.push(Math.min(100, Math.round((100 * i) / steps + random() * 20)));
  const rows = (before) => {
    const list = [];
    const count = pick(0, 3);
    for (let i = 0; i < count; i++) list.push({ month: startMonth + (before ? -pick(1, 12) : pick(0, months + 2)), count: random() < 0.2 ? pick(1, 40) / 4 : pick(1, 6) });
    return list;
  };
  return {
    startMonth,
    months,
    target: maybe(0.9, () => Math.round((quota / 12) * months * (rampedReps + 1) * (0.3 + random() * 1.7))),
    quota,
    attainment: Math.round(random() * 15000) / 100,
    ramp,
    rampedReps,
    team: rows(true),
    hires: rows(false),
    attrition: maybe(0.6, () => Math.round(random() * 600) / 10),
    backfill: maybe(0.5, () => pick(0, 6)),
    season: maybe(0.5, () => Array.from({ length: 12 }, () => Math.round((0.2 + random() * 1.8) * 10) / 10)),
    nonSelling: maybe(0.4, () => pick(0, 30)),
    earliestHire: maybe(0.5, () => startMonth + pick(0, months)),
    planMonth: maybe(0.6, () => startMonth + pick(-1, months + 1)),
    booked: maybe(0.6, () => Math.round(random() * (quota / 12) * months * (rampedReps + 1) * 0.5)),
    lag: maybe(0.75, () => (random() < 0.15 ? pick(0, 36) : pick(0, 6))),
    whatIfAttainment: null,
    whatIfAttrition: null,
  };
}

const close = (actual, expected, what) =>
  assert.ok(Math.abs(actual - expected) <= 1e-7 * Math.max(1, Math.abs(expected)), `${what}: got ${actual}, the simulation gives ${expected}`);

// Checks one plan every way the simulation can, and says what kind it was.
function check(plan, label) {
  const result = Calc.calculate(plan);
  const sim = simulate(plan);
  assert.equal(result.ready, true, label);
  assert.equal(result.firstMonth, sim.first, label + " first month");
  assert.equal(result.months.length, sim.landed.length, label + " months");
  result.months.forEach((month, i) => {
    assert.equal(month.month, sim.first + i, label);
    close(month.bookings, sim.landed[i], `${label} bookings in month ${i}`);
    close(month.ramped, sim.capacity.get(month.month), `${label} ramped reps in month ${i}`);
    close(month.reps, sim.heads.get(month.month), `${label} reps in month ${i}`);
  });
  close(result.planned, sim.planned, label + " planned");
  close(result.total, sim.total, label + " total");
  close(result.after, sim.after, label + " lands after the period");
  close(result.months[result.months.length - 1].cumulative, sim.total, label + " last cumulative");
  const kind = { lag: result.lag > 0, planning: result.planning.state === "on", short: false, tooLate: false, hires: 0 };
  if (plan.target === null || plan.target === 0) return kind;

  const gap = plan.target - sim.total;
  // A gap within a hair of the half unit line could fall either way.
  if (Math.abs(gap - 0.5) < 1e-6) return kind;
  assert.equal(result.short, gap >= 0.5, label + " short");
  if (!result.short) {
    close(result.surplus, Math.max(0, -gap), label + " surplus");
    return kind;
  }
  kind.short = true;
  close(result.gap, gap, label + " gap");

  // What one more hire adds, for every start month: the plan with that hire
  // minus the plan without.
  const earliest = plan.earliestHire === null ? 0 : Math.max(0, plan.earliestHire - sim.first);
  let best = -1;
  let bestValue = 0;
  result.hire.byStart.forEach((row) => {
    const added = simulate(plan, [{ month: sim.first + row.offset, count: 1 }]).total - sim.total;
    assert.ok(Math.abs(row.value - added) <= 1e-7 * Math.max(1, sim.total), `${label} a hire at ${row.offset} adds ${row.value}, the simulation gives ${added}`);
    // Too late means the simulation also sees nothing land in the period.
    if (row.hires === null) assert.ok(added < 1e-6, `${label} start ${row.offset} is flagged too late but adds ${added}`);
    else assert.ok(added > 0, `${label} start ${row.offset} is not flagged but adds nothing`);
    if (row.offset >= earliest && added > 1e-9 && added > bestValue * (1 + 1e-9)) {
      best = row.offset;
      bestValue = added;
    }
  });
  // With a lag, a hire who starts in the last `lag` months lands nothing in the period.
  result.hire.byStart.forEach((row) => {
    if (row.offset + result.lag >= result.months.length) assert.equal(row.hires, null, `${label} start ${row.offset} lands after the period`);
  });
  if (best === -1) {
    assert.equal(result.hire.tooLate, true, label + " too late");
    kind.tooLate = true;
    return kind;
  }
  assert.equal(result.hire.tooLate, false, label);
  // Two start months worth the same to the last digit could each be named.
  close(result.hire.value, bestValue, label + " best value");
  const exact = gap / bestValue;
  if (Math.abs(exact - Math.round(exact)) > 1e-6) assert.equal(result.hire.needed, Math.max(1, Math.ceil(exact)), label + " hires needed");
  kind.hires = result.hire.needed;

  // The latest start months: add exactly those hires and the gap is closed.
  if (result.hire.needed <= 100000) {
    const schedule = result.hire.schedule.map((group) => ({ month: sim.first + group.offset, count: group.count }));
    assert.equal(schedule.reduce((sum, row) => sum + row.count, 0), result.hire.needed, label + " schedule count");
    const withHires = simulate(plan, schedule).total;
    assert.ok(withHires >= plan.target - 1e-6 * Math.max(1, plan.target), `${label} the schedule leaves ${plan.target - withHires} short`);
    // One hire fewer, all in the best month, does not close it.
    if (Math.abs(exact - Math.round(exact)) > 1e-6 && result.hire.needed > 1) {
      const fewer = simulate(plan, [{ month: sim.first + best, count: result.hire.needed - 1 }]).total;
      assert.ok(fewer < plan.target, `${label} one hire fewer would have been enough`);
    }
    schedule.forEach((row) => assert.ok(row.month >= sim.first + earliest && row.month <= sim.end, label + " schedule month"));
  }
  checkCost(plan, plan.cost, result.cost, { first: sim.first, best: result.hire.best, needed: result.hire.needed }, sim, label);
  if (result.cost) kind.cost = true;
  return kind;
}

// The cost of the hires needed: the plan with those hires, all starting in
// the month named, pays for so many more months of people than the plan
// without, and books so much more.
function checkCost(plan, perYear, cost, hire, sim, label) {
  if (perYear === null || perYear === undefined || hire.needed > 100000) {
    if (perYear === null || perYear === undefined) assert.equal(cost, null, label + " no cost typed");
    return;
  }
  const withHires = simulate(plan, [{ month: hire.first + hire.best, count: hire.needed }]);
  const scale = Math.max(1, sim.total, withHires.total);
  const spend = (perYear / 12) * (withHires.paid - sim.paid);
  const added = withHires.total - sim.total;
  assert.ok(Math.abs(cost.spend - spend) <= 1e-7 * Math.max(scale, spend), `${label} cost ${cost.spend}, the simulation gives ${spend}`);
  assert.ok(Math.abs(cost.added - added) <= 1e-7 * scale, `${label} bookings added ${cost.added}, the simulation gives ${added}`);
  assert.equal(cost.hires, hire.needed, label + " hires costed");
  if (spend > 1e-6) assert.ok(Math.abs(cost.ratio - added / spend) <= 1e-6 * Math.max(1, added / spend), `${label} ratio ${cost.ratio}`);
  else assert.equal(cost.ratio, null, label + " nothing to divide by");
}

// Checks a plan with more than one team: each team against its own
// simulation, the sum against the overall target, and the hires that close
// the overall gap in each team alone.
function checkTeams(plan, label) {
  const result = Calc.calculate(plan);
  const teams = teamPlans(plan);
  const sims = teams.map((team) => simulate(team.plan));
  const kind = { teams: teams.length, short: false, options: 0, cost: 0, ownShort: 0, dated: 0 };
  assert.equal(result.ready, true, label);
  assert.equal(result.teams.length, teams.length, label + " team count");
  const first = sims[0].first;
  const booked = result.planning.state === "on" && plan.booked !== null ? plan.booked : 0;
  let planned = 0;
  let after = 0;
  result.teams.forEach((team, at) => {
    const sim = sims[at];
    const name = `${label} team ${teams[at].number}`;
    assert.equal(team.number, teams[at].number, name);
    team.months.forEach((month, i) => {
      close(month.bookings, sim.landed[i], `${name} bookings in month ${i}`);
      close(month.ramped, sim.capacity.get(month.month), `${name} ramped reps in month ${i}`);
      close(month.reps, sim.heads.get(month.month), `${name} reps in month ${i}`);
    });
    close(team.total, sim.planned, name + " total");
    close(team.known.gone, sim.dated, name + " dated departures");
    if (sim.dated > 0) kind.dated += 1;
    planned += sim.planned;
    after += sim.after;
    // The team against its own target.
    const target = teams[at].plan.target;
    if (target !== null && target > 0 && Math.abs(target - sim.planned - 0.5) > 1e-6) {
      assert.equal(team.short, target - sim.planned >= 0.5, name + " short");
      if (team.short) {
        close(team.gap, target - sim.planned, name + " gap");
        kind.ownShort += 1;
        if (!team.hire.tooLate) checkCost(teams[at].plan, teams[at].plan.cost, team.cost, { first, best: team.hire.best, needed: team.hire.needed }, sim, name + " own gap");
      }
    }
  });
  // The months of every team added up.
  result.months.forEach((month, i) => {
    let bookings = 0;
    let ramped = 0;
    let people = 0;
    sims.forEach((sim) => {
      bookings += sim.landed[i];
      ramped += sim.capacity.get(month.month);
      people += sim.heads.get(month.month);
    });
    close(month.bookings, bookings, `${label} bookings in month ${i}`);
    close(month.ramped, ramped, `${label} ramped reps in month ${i}`);
    close(month.reps, people, `${label} reps in month ${i}`);
  });
  const total = booked + planned;
  close(result.planned, planned, label + " planned");
  close(result.total, total, label + " total");
  close(result.after, after, label + " lands after the period");
  if (plan.target === null || plan.target === 0) return kind;
  const gap = plan.target - total;
  if (Math.abs(gap - 0.5) < 1e-6) return kind;
  assert.equal(result.short, gap >= 0.5, label + " short");
  if (!result.short) {
    close(result.surplus, Math.max(0, -gap), label + " surplus");
    assert.deepEqual(result.options, [], label);
    return kind;
  }
  kind.short = true;
  close(result.gap, gap, label + " gap");
  assert.equal(result.options.length, teams.length, label + " options");
  const earliest = plan.earliestHire === null ? 0 : Math.max(0, plan.earliestHire - first);
  const length = result.months.length;
  result.options.forEach((option, at) => {
    const sim = sims[at];
    const name = `${label} all hires in team ${teams[at].number}`;
    // What one more hire in this team adds, for every start month allowed.
    let best = -1;
    let bestValue = 0;
    for (let offset = earliest; offset < length; offset++) {
      const added = simulate(teams[at].plan, [{ month: first + offset, count: 1 }]).planned - sim.planned;
      if (added > 1e-9 && added > bestValue * (1 + 1e-9)) {
        best = offset;
        bestValue = added;
      }
    }
    if (best === -1) {
      assert.equal(option.plan.tooLate, true, name + " too late");
      assert.equal(option.cost, null, name);
      return;
    }
    assert.equal(option.plan.tooLate, false, name);
    assert.ok(Math.abs(option.plan.value - bestValue) <= 1e-7 * Math.max(1, sim.planned, bestValue), `${name} one hire adds ${option.plan.value}, the simulation gives ${bestValue}`);
    const exact = gap / bestValue;
    if (Math.abs(exact - Math.round(exact)) > 1e-6) assert.equal(option.plan.needed, Math.max(1, Math.ceil(exact)), name + " hires needed");
    kind.options += 1;
    // Those hires, in that team alone, close the overall gap.
    if (option.plan.needed <= 100000) {
      const withHires = simulate(teams[at].plan, [{ month: first + option.plan.best, count: option.plan.needed }]).planned;
      assert.ok(total - sim.planned + withHires >= plan.target - 1e-6 * Math.max(1, plan.target), `${name} leaves the plan short`);
    }
    checkCost(teams[at].plan, teams[at].plan.cost, option.cost, { first, best: option.plan.best, needed: option.plan.needed }, sim, name);
    if (option.cost) kind.cost += 1;
  });
  return kind;
}

test("the simulation agrees with a plan worked by hand", () => {
  // Ten ramped reps at 100,000 a month, one hire in January, ramp 0 then 50, lag of one month.
  const plan = {
    startMonth: 2027 * 12, months: 12, target: null, quota: 1200000, attainment: 100, ramp: [0, 50], rampedReps: 10, team: [], hires: [{ month: 2027 * 12, count: 1 }],
    attrition: null, backfill: null, season: null, nonSelling: null, earliestHire: null, planMonth: null, booked: null, lag: 1,
  };
  const sim = simulate(plan);
  // The ten book twelve months. The hire's 0, 0.5, then nine full months land by December: 9.5.
  assert.equal(sim.total, 12000000 + 950000);
  // December's capacity, eleven reps, lands in January.
  assert.equal(sim.after, 1100000);
  assert.deepEqual(sim.landed.slice(0, 4), [1000000, 1000000, 1050000, 1100000]);
});

test("400 made-up plans from a fixed seed give the same figures as a month by month simulation", () => {
  const random = seeded(4242);
  const seen = { lag: 0, planning: 0, both: 0, short: 0, tooLate: 0, withHires: 0 };
  for (let i = 0; i < 400; i++) {
    const kind = check(anyPlan(random), "plan " + i);
    if (kind.lag) seen.lag += 1;
    if (kind.planning) seen.planning += 1;
    if (kind.lag && kind.planning) seen.both += 1;
    if (kind.short) seen.short += 1;
    if (kind.tooLate) seen.tooLate += 1;
    if (kind.hires > 0) seen.withHires += 1;
  }
  // The cases really do use the lag, the planning month, both together, and the hiring math.
  assert.deepEqual(seen, SEEN);
});

test("300 more plans with no lag and no planning month still agree, so the old path is checked too", () => {
  const random = seeded(77);
  let short = 0;
  for (let i = 0; i < 300; i++) {
    const plan = anyPlan(random);
    plan.lag = null;
    plan.planMonth = null;
    plan.booked = null;
    if (check(plan, "old plan " + i).short) short += 1;
  }
  assert.ok(short > 100, String(short));
});

test("a lag never adds bookings to the period for a hire, and never changes what the team itself is", () => {
  const random = seeded(99);
  for (let i = 0; i < 150; i++) {
    const plan = anyPlan(random);
    plan.planMonth = null;
    plan.booked = null;
    plan.lag = null;
    plan.season = null;
    const without = Calc.calculate(plan);
    const lagged = Calc.calculate(Object.assign({}, plan, { lag: 1 + (i % 6) }));
    lagged.months.forEach((month, at) => {
      assert.equal(month.ramped, without.months[at].ramped);
      assert.equal(month.reps, without.months[at].reps);
    });
    if (without.hire && lagged.hire) {
      lagged.hire.byStart.forEach((row) => {
        const same = without.hire.byStart.find((other) => other.offset === row.offset);
        assert.ok(row.value <= same.value + 1e-6, `plan ${i} start ${row.offset}`);
      });
    }
  }
});

test("the simulation agrees with a dated departure, an empty seat and a cost worked by hand", () => {
  // Ten ramped reps at 100,000 a month. One leaves after March. One seat is filled in July, fully ramped at once.
  const plan = {
    startMonth: 2027 * 12, months: 12, target: 12000000, quota: 1200000, attainment: 100, ramp: [], rampedReps: 10, team: [], hires: [],
    attrition: null, backfill: null, season: null, nonSelling: null, earliestHire: null, planMonth: null, booked: null, lag: null,
    cost: 240000, departures: [{ month: 2027 * 12 + 2, count: 1 }], seats: [{ month: 2027 * 12 + 6, count: 1 }],
  };
  const sim = simulate(plan);
  // Ten for three months, nine for three, ten again for six: 30 + 27 + 60 months of people.
  assert.equal(sim.paid, 117);
  assert.equal(sim.total, 11700000);
  assert.equal(sim.dated, 1);
  const result = Calc.calculate(plan);
  assert.equal(result.total, 11700000);
  // 300,000 short. One hire from January books twelve months, so one hire, at 240,000 for the year.
  assert.equal(result.hire.needed, 1);
  assert.equal(result.cost.spend, 240000);
  assert.equal(result.cost.added, 1200000);
  assert.equal(result.cost.ratio, 5);
  check(plan, "by hand");
});

test("400 made-up plans with dated departures, empty seats and a cost give the same figures as the simulation", () => {
  const random = seeded(3131);
  const extras = seeded(1231);
  const seen = { dated: 0, capped: 0, seats: 0, both: 0, cost: 0, backfilled: 0 };
  for (let i = 0; i < 400; i++) {
    const plan = addDated(extras, anyPlan(random));
    const kind = check(plan, "dated plan " + i);
    const result = Calc.calculate(plan);
    if (result.dated.gone > 0) seen.dated += 1;
    if (result.dated.capped > 0) seen.capped += 1;
    if (result.dated.filled > 0) seen.seats += 1;
    if (result.attritionUse === "both") seen.both += 1;
    if (kind.cost) seen.cost += 1;
    if (result.dated.gone > 0 && plan.backfill !== null) seen.backfilled += 1;
  }
  // The cases really do use departures, seats, both kinds of attrition together and the cost.
  assert.deepEqual(seen, SEEN_DATED);
});

test("300 made-up plans with two to six teams give the same figures as one simulation for each team, added up", () => {
  const random = seeded(606);
  const extras = seeded(707);
  const seen = { six: 0, short: 0, options: 0, cost: 0, ownShort: 0, dated: 0, planning: 0, lag: 0, skipped: 0 };
  for (let i = 0; i < 300; i++) {
    const plan = addDated(extras, anyPlan(random));
    plan.teamTarget = extras() < 0.7 ? Math.round((plan.quota / 12) * plan.months * (plan.rampedReps + 1) * (0.3 + extras() * 1.7)) : null;
    plan.extra = [];
    const count = 1 + Math.floor(extras() * 5);
    for (let t = 0; t < count; t++) plan.extra.push(anyTeam(extras, plan));
    // Now and then a team in the middle has no quota, and is left out with its number kept.
    if (count > 2 && extras() < 0.2) {
      plan.extra[1].quota = null;
      seen.skipped += 1;
    }
    // The overall target is sized for all the teams together.
    if (plan.target !== null) plan.target = Math.round(plan.target * (1 + count * extras()));
    const kind = checkTeams(plan, "teams plan " + i);
    const result = Calc.calculate(plan);
    if (kind.teams === 6) seen.six += 1;
    if (kind.short) seen.short += 1;
    seen.options += kind.options;
    seen.cost += kind.cost;
    seen.ownShort += kind.ownShort;
    seen.dated += kind.dated;
    if (result.planning.state === "on") seen.planning += 1;
    if (result.lag > 0) seen.lag += 1;
  }
  assert.deepEqual(seen, SEEN_TEAMS);
});

test("a plan with one team is the same plan whether or not the fields for teams exist", () => {
  const random = seeded(4242);
  for (let i = 0; i < 200; i++) {
    const plan = anyPlan(random);
    const before = Calc.calculate(plan);
    // A blank second team, a team with no quota and a target for team 1 change nothing.
    const after = Calc.calculate(Object.assign({}, plan, { cost: null, departures: [], seats: [], teamTarget: 5, extra: [null, { rampedReps: 4, attainment: 80 }] }));
    assert.equal(after.teams, null, "plan " + i);
    assert.deepEqual(after.months, before.months, "plan " + i);
    assert.equal(after.total, before.total, "plan " + i);
    assert.equal(after.gap, before.gap, "plan " + i);
    assert.deepEqual(after.hire, before.hire, "plan " + i);
    assert.deepEqual(after.whatIf, before.whatIf, "plan " + i);
    assert.deepEqual(after.waiting, [3]);
    assert.equal(after.teamTargetUnused, true);
  }
});
