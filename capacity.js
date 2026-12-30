// The math. Numbers and lists of reps in, numbers out: no DOM and no network.
// It predicts nothing and holds no benchmarks. Every rate is one the user typed.
//
// A month is a whole number: the year times 12, plus the month counted from 0.
// Inside the period, months are counted from 0 (the first month).
//
// The rules, in order:
//   ramp          a rep in the first month on the team works at the first
//                 percent in the ramp list, the next month at the second, and
//                 so on. After the list ends the rep is fully ramped (100%).
//   attrition     each month, annual attrition / 12 of a group of reps leaves,
//                 counted on the size the group had when it joined the plan.
//                 Leavers work through the month and are gone the next.
//   backfill      a leaver's seat stays empty for the months to backfill, then
//                 a new rep starts at the first ramp month. With no time to
//                 backfill typed, leavers are not replaced.
//   ramped reps   the sum over every group of reps x ramp percent.
//   bookings      ramped-equivalent reps x quota / 12 x attainment
//                 x (1 - non-selling time) x the month's seasonality.
//   seasonality   a month's weight / the average of the twelve weights.
//   lag           with a sales cycle lag, the bookings that land in a month
//                 come from the ramped-equivalent reps of the month the lag
//                 earlier, at the landing month's seasonality. Capacity
//                 whose bookings would land after the period is not counted.
//                 For the months before the plan starts, the team typed is
//                 taken as it was then: each rep earlier on the ramp, and
//                 nobody who has since left.
//   booked so far with a month the plan is made in that is after the first
//                 month, the months before it are not worked out. What was
//                 booked in them is one typed total, and everything else
//                 runs from the planning month to the end of the period.
//   hires needed  gap / the bookings one new hire adds by the end of the
//                 period, rounded up.
(function (root) {
  "use strict";

  var MAX_MONEY = 1e12;
  var MAX_REPS = 100000;
  var MAX_MONTHS = 36;
  var MAX_RAMP = 36;
  var MAX_ROWS = 30;
  var MAX_ATTAINMENT = 1000;
  var MAX_BACKFILL = 36;
  var MAX_LAG = 36;
  var MAX_WEIGHT = 1000000;
  var MIN_MONTH = 1990 * 12;
  var MAX_MONTH = 2100 * 12 + 11;
  var DEFAULT_MONTHS = 12;
  // Below this, an amount of money or a share of a rep counts as nothing.
  var TINY = 1e-9;
  // Money is shown rounded to the whole unit. A gap of less than half a unit
  // would be shown as zero, so it counts as on plan.
  var HALF_UNIT = 0.5;

  function num(value, max) {
    return typeof value === "number" && isFinite(value) && value >= 0 && value <= max ? value : null;
  }

  function whole(value, min, max) {
    var checked = num(value, max);
    return checked !== null && checked >= min && Math.floor(checked) === checked ? checked : null;
  }

  function monthOrNull(value) {
    return typeof value === "number" && isFinite(value) && Math.floor(value) === value && value >= MIN_MONTH && value <= MAX_MONTH ? value : null;
  }

  // Rows of { month, count }. A row with no month, no count or a count of
  // zero is left out.
  function cleanRows(rows) {
    var kept = [];
    if (!Array.isArray(rows)) return kept;
    rows.slice(0, MAX_ROWS).forEach(function (row) {
      if (!row) return;
      var month = monthOrNull(row.month);
      var count = num(row.count, MAX_REPS);
      if (month !== null && count !== null && count > 0) kept.push({ month: month, count: count });
    });
    return kept;
  }

  // The ramp as percents from 0 to 100. A list with anything else in it is
  // not used at all, so a rep counts as fully ramped from the first month.
  function cleanRamp(list) {
    if (!Array.isArray(list)) return [];
    var kept = [];
    var items = list.slice(0, MAX_RAMP);
    for (var i = 0; i < items.length; i++) {
      var value = num(items[i], 100);
      if (value === null) return [];
      kept.push(value);
    }
    return kept;
  }

  // Twelve weights, January to December, or null when there are not exactly
  // twelve usable numbers or they are all zero.
  function cleanSeason(list) {
    if (!Array.isArray(list) || list.length !== 12) return null;
    var sum = 0;
    for (var i = 0; i < 12; i++) {
      if (num(list[i], MAX_WEIGHT) === null) return null;
      sum += list[i];
    }
    return sum > 0 ? list.slice() : null;
  }

  function clean(raw) {
    var source = raw || {};
    var months = whole(source.months, 1, MAX_MONTHS);
    return {
      startMonth: monthOrNull(source.startMonth),
      months: months === null ? DEFAULT_MONTHS : months,
      target: num(source.target, MAX_MONEY),
      quota: num(source.quota, MAX_MONEY),
      attainment: num(source.attainment, MAX_ATTAINMENT),
      ramp: cleanRamp(source.ramp),
      rampedReps: num(source.rampedReps, MAX_REPS),
      team: cleanRows(source.team),
      hires: cleanRows(source.hires),
      attrition: num(source.attrition, 100),
      backfill: whole(source.backfill, 0, MAX_BACKFILL),
      season: cleanSeason(source.season),
      nonSelling: num(source.nonSelling, 100),
      earliestHire: monthOrNull(source.earliestHire),
      whatIfAttainment: num(source.whatIfAttainment, MAX_ATTAINMENT),
      whatIfAttrition: num(source.whatIfAttrition, 100),
      booked: num(source.booked, MAX_MONEY),
      planMonth: monthOrNull(source.planMonth),
      lag: whole(source.lag, 0, MAX_LAG),
    };
  }

  // What the month the plan is made in does to the plan.
  //   off    no planning month, so the whole period is worked out
  //   on     the months before the planning month are not worked out, and
  //          the booked so far total stands in for them
  //   early  the planning month is the first month or before it: not used
  //   late   the planning month is after the period ends: not used
  // `noMonth` is true when a booked so far total was typed with no planning
  // month, so it cannot be used.
  function planView(c) {
    var view = { state: "off", noMonth: false, first: c.startMonth, skipped: 0, length: c.months, booked: 0, lag: c.lag === null ? 0 : c.lag };
    if (c.planMonth === null) {
      view.noMonth = c.booked !== null && c.booked > 0;
      return view;
    }
    if (c.planMonth <= c.startMonth) view.state = "early";
    else if (c.planMonth > c.startMonth + c.months - 1) view.state = "late";
    else {
      view.state = "on";
      view.first = c.planMonth;
      view.skipped = c.planMonth - c.startMonth;
      view.length = c.months - view.skipped;
      view.booked = c.booked === null ? 0 : c.booked;
    }
    return view;
  }

  function zeros(length) {
    var list = [];
    for (var i = 0; i < length; i++) list.push(0);
    return list;
  }

  // The share of full productivity at an age in months, counted from 0.
  function rampAt(ramp, age) {
    if (age < 0) return 0;
    return age < ramp.length ? ramp[age] / 100 : 1;
  }

  // The share of a group still on the team after `months` of attrition.
  function surviving(rate, months) {
    var share = 1 - rate * months;
    return share < 1e-12 ? 0 : share;
  }

  // Walks the groups of reps through the period, month by month.
  //   length    months in the period
  //   ramp      percents by month on the team
  //   rate      the share of a group that leaves each month
  //   backfill  months a seat stays empty, or null when leavers are not replaced
  //   groups    [{ start, size, ramped }], start counted from the first month
  //             of the period and below zero for a rep already on the team
  // Returns the reps on the team, the ramped-equivalent reps, the leavers and
  // the backfill starts for each month.
  function walk(length, ramp, rate, backfill, groups) {
    var reps = zeros(length);
    var ramped = zeros(length);
    var leavers = zeros(length);
    var refills = zeros(length);

    function add(start, size, alwaysRamped) {
      var from = Math.max(start, 0);
      for (var i = from; i < length; i++) {
        var share = surviving(rate, i - from);
        if (share <= 0) break;
        var heads = size * share;
        reps[i] += heads;
        ramped[i] += heads * (alwaysRamped ? 1 : rampAt(ramp, i - start));
        var gone = size * (share - surviving(rate, i - from + 1));
        if (gone > 0) {
          leavers[i] += gone;
          var seat = i + 1 + (backfill === null ? length : backfill);
          if (seat < length) refills[seat] += gone;
        }
      }
    }

    groups.forEach(function (group) {
      if (group.start < length && group.size > 0) add(group.start, group.size, group.ramped === true);
    });
    // A backfill is a new group that starts later than the leaver it
    // replaces, so one pass from the first month to the last covers them all.
    for (var m = 0; m < length; m++) if (refills[m] > 0) add(m, refills[m], false);
    return { reps: reps, ramped: ramped, leavers: leavers, refills: refills };
  }

  // What one fully ramped rep is expected to book in each of `count` months,
  // counted from the month `first`.
  function unitBookings(c, attainment, first, count) {
    var base = c.quota === null || attainment === null ? 0 : (c.quota / 12) * (attainment / 100) * (1 - (c.nonSelling === null ? 0 : c.nonSelling) / 100);
    var mean = 1;
    if (c.season) {
      mean = 0;
      c.season.forEach(function (weight) {
        mean += weight / 12;
      });
    }
    var factors = [];
    var units = [];
    for (var i = 0; i < count; i++) {
      var calendar = (((first + i) % 12) + 12) % 12;
      var factor = c.season ? c.season[calendar] / mean : 1;
      factors.push(factor);
      units.push(base * factor);
    }
    return { base: base, factors: factors, units: units };
  }

  function groupsOf(c, start) {
    var groups = [];
    if (c.rampedReps !== null && c.rampedReps > 0) groups.push({ start: 0, size: c.rampedReps, ramped: true });
    c.team.concat(c.hires).forEach(function (row) {
      groups.push({ start: row.month - start, size: row.count, ramped: false });
    });
    return groups;
  }

  // The ramped-equivalent reps in each of the `lag` months before the month
  // `first`, nearest month first. The team is taken as typed: the ramped
  // reps were ramped then too, each row is that much earlier on the ramp,
  // and a row that had not started yet counts as nothing. Nobody who left
  // before the plan starts is known, so nobody is counted.
  function before(c, first, lag) {
    var list = [];
    var rows = c.team.concat(c.hires);
    for (var back = 1; back <= lag; back++) {
      var sum = c.rampedReps === null ? 0 : c.rampedReps;
      for (var r = 0; r < rows.length; r++) sum += rows[r].count * rampAt(c.ramp, first - back - rows[r].month);
      list.push(sum);
    }
    return list;
  }

  // How many more hires close a gap, and the latest month each can start.
  //   gap       the bookings still missing
  //   values    what one new hire adds by the end of the period, by start month
  //   earliest  the first month a new hire can start, counted from 0
  function hirePlan(gap, values, earliest) {
    var length = values.length;
    var best = -1;
    var bestValue = 0;
    var lastUseful = -1;
    for (var s = 0; s < length; s++) {
      if (values[s] > TINY) lastUseful = s;
      if (s >= earliest && values[s] > TINY && values[s] > bestValue * (1 + 1e-12)) {
        best = s;
        bestValue = values[s];
      }
    }
    var plan = {
      earliest: earliest,
      best: best === -1 ? null : best,
      value: best === -1 ? 0 : bestValue,
      lastUseful: lastUseful === -1 ? null : lastUseful,
      // No rep books anything in any month, so no hire can help.
      noBookings: lastUseful === -1,
      tooLate: best === -1,
      exact: null,
      needed: null,
      schedule: [],
      byStart: [],
    };
    for (var m = Math.max(0, earliest); m < length; m++) {
      var value = values[m] > TINY ? values[m] : 0;
      var exact = value > 0 ? gap / value : null;
      plan.byStart.push({ offset: m, value: value, exact: exact, hires: exact === null ? null : Math.max(1, Math.ceil(exact - 1e-9)) });
    }
    if (best === -1) return plan;

    plan.exact = gap / bestValue;
    plan.needed = Math.max(1, Math.ceil(plan.exact - 1e-9));

    // Work backwards. Rounding up leaves some room to spare. The last hire
    // takes the latest month that room allows, then the one before it, and
    // so on. Whoever is left starts in the best month.
    var counts = zeros(length);
    var room = plan.needed * bestValue - gap;
    var tolerance = 1e-9 * Math.max(1, gap);
    var left = plan.needed;
    for (var step = 0; step < 500 && left > 0; step++) {
      var pick = best;
      for (var late = length - 1; late > best; late--) {
        if (bestValue - values[late] <= room + tolerance) {
          pick = late;
          break;
        }
      }
      var cost = bestValue - values[pick];
      if (pick === best || cost <= tolerance) {
        counts[pick] += left;
        left = 0;
      } else {
        counts[pick] += 1;
        left -= 1;
        room -= cost;
      }
    }
    counts[best] += left;
    var first = 1;
    for (var at = 0; at < length; at++) {
      if (counts[at] === 0) continue;
      plan.schedule.push({ offset: at, count: counts[at], first: first, last: first + counts[at] - 1, value: values[at] });
      first += counts[at];
    }
    return plan;
  }

  // One run of the plan with a given attainment and attrition.
  //   view  from planView(): the first month worked out, how many months,
  //         what is already booked, and the sales cycle lag
  function evaluate(c, view, attainment, attrition) {
    var length = view.length;
    var lag = view.lag;
    var unit = unitBookings(c, attainment, view.first, length + lag);
    var rate = (attrition === null ? 0 : attrition) / 1200;
    var path = walk(length, c.ramp, rate, c.backfill, groupsOf(c, view.first));
    var earlier = before(c, view.first, lag);
    var months = [];
    var total = view.booked;
    var planned = 0;
    for (var i = 0; i < length; i++) {
      // The capacity behind this month's bookings: this month's own, or
      // with a lag the capacity of the month that many months earlier.
      var from = i - lag;
      var source = from >= 0 ? path.ramped[from] : earlier[-from - 1];
      var bookings = source * unit.units[i];
      total += bookings;
      planned += bookings;
      months.push({
        offset: i,
        month: view.first + i,
        reps: path.reps[i],
        ramped: path.ramped[i],
        leavers: path.leavers[i],
        refills: path.refills[i],
        factor: unit.factors[i],
        unit: unit.units[i],
        source: source,
        sourceMonth: view.first + from,
        bookings: bookings,
        cumulative: total,
        left: c.target === null ? null : Math.max(0, c.target - total),
      });
    }
    // What the capacity of the last `lag` months would book after the period.
    var after = 0;
    for (var late = Math.max(0, length - lag); late < length; late++) after += path.ramped[late] * unit.units[late + lag];
    var hasTarget = c.target !== null && c.target > 0;
    var difference = hasTarget ? c.target - total : null;
    var short = hasTarget && difference >= HALF_UNIT;
    var result = {
      months: months,
      total: total,
      planned: planned,
      after: after,
      unit: unit,
      hasTarget: hasTarget,
      short: short,
      gap: hasTarget ? (short ? difference : 0) : null,
      surplus: hasTarget ? (short ? 0 : Math.max(0, -difference)) : null,
      hire: null,
    };
    if (short) {
      var values = [];
      for (var s = 0; s < length; s++) {
        var alone = walk(length, c.ramp, rate, c.backfill, [{ start: s, size: 1, ramped: false }]);
        var value = 0;
        // Only the bookings that land inside the period count.
        for (var j = 0; j + lag < length; j++) value += alone.ramped[j] * unit.units[j + lag];
        values.push(value);
      }
      var earliest = c.earliestHire === null ? 0 : Math.max(0, c.earliestHire - view.first);
      result.hire = hirePlan(difference, values, earliest);
    }
    return result;
  }

  // The few figures a what-if is compared on.
  function brief(run) {
    return {
      total: run.total,
      after: run.after,
      gap: run.gap,
      surplus: run.surplus,
      short: run.short,
      needed: run.hire ? run.hire.needed : run.hasTarget ? 0 : null,
      exact: run.hire ? run.hire.exact : run.hasTarget ? 0 : null,
      best: run.hire ? run.hire.best : null,
      tooLate: run.hire ? run.hire.tooLate : false,
    };
  }

  // inputs: { startMonth, months, target, quota, attainment, ramp, rampedReps,
  //           team, hires, attrition, backfill, season, nonSelling,
  //           earliestHire, whatIfAttainment, whatIfAttrition, booked,
  //           planMonth, lag }
  // Anything missing, negative, not a number or over its cap counts as blank.
  function calculate(raw) {
    var c = clean(raw);
    var missing = [];
    if (c.startMonth === null) missing.push("startMonth");
    if (c.quota === null) missing.push("quota");
    if (c.attainment === null) missing.push("attainment");
    var result = { inputs: c, ready: missing.length === 0, missing: missing };
    if (!result.ready) return result;

    var view = planView(c);
    var length = view.length;
    var run = evaluate(c, view, c.attainment, c.attrition);
    Object.keys(run).forEach(function (key) {
      result[key] = run[key];
    });
    result.endMonth = c.startMonth + c.months - 1;
    // The first month worked out: the first month of the period, or the
    // planning month when there is one inside the period.
    result.firstMonth = view.first;
    result.length = length;
    result.planning = { state: view.state, noMonth: view.noMonth, skipped: view.skipped, booked: view.booked };
    result.lag = view.lag;
    result.repMonth = run.unit.base;
    result.startReps = run.months[0].reps;
    result.endReps = run.months[length - 1].reps;
    var leavers = 0;
    var refills = 0;
    var ramped = 0;
    run.months.forEach(function (month) {
      leavers += month.leavers;
      refills += month.refills;
      ramped += month.ramped;
    });
    result.leavers = leavers;
    result.refills = refills;
    result.averageRamped = ramped / length;

    // Rows that fall after the period ends do nothing in it.
    var after = function (row) {
      return row.month > result.endMonth;
    };
    result.outside = { team: c.team.filter(after).length, hires: c.hires.filter(after).length };
    result.earliestOutside = c.earliestHire !== null && c.earliestHire > result.endMonth;

    result.whatIf = {
      attainment: c.whatIfAttainment === null ? null : brief(evaluate(c, view, c.whatIfAttainment, c.attrition)),
      attrition: c.whatIfAttrition === null ? null : brief(evaluate(c, view, c.attainment, c.whatIfAttrition)),
    };
    result.asTyped = brief(run);
    return result;
  }

  var api = {
    MAX_MONEY: MAX_MONEY,
    MAX_REPS: MAX_REPS,
    MAX_MONTHS: MAX_MONTHS,
    MAX_RAMP: MAX_RAMP,
    MAX_ROWS: MAX_ROWS,
    MAX_ATTAINMENT: MAX_ATTAINMENT,
    MAX_BACKFILL: MAX_BACKFILL,
    MAX_LAG: MAX_LAG,
    MAX_WEIGHT: MAX_WEIGHT,
    MIN_MONTH: MIN_MONTH,
    MAX_MONTH: MAX_MONTH,
    DEFAULT_MONTHS: DEFAULT_MONTHS,
    clean: clean,
    rampAt: rampAt,
    walk: walk,
    hirePlan: hirePlan,
    calculate: calculate,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SalesCapacityCalc = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
