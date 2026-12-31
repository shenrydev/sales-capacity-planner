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
//   departures    a dated departure takes that many fully ramped reps off
//                 the team after the month named. They are kept apart from
//                 the evenly spread attrition, which runs on the rest. The
//                 seat is backfilled by the same rule as any other.
//   empty seats   a seat that is empty when the plan starts and is filled in
//                 a month named is a new rep who starts that month, at the
//                 first ramp month.
//   cost          the cost of the hires needed = hires x cost for a year / 12
//                 x the months one such hire is on the team in the period.
//   teams         up to six teams, each with its own quota, attainment,
//                 ramp, reps, hires, departures, empty seats and cost. The
//                 period, attrition, backfill, seasonality, non-selling time
//                 and the lag are shared. The months of the teams are added
//                 up and compared with the one overall target.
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
  var MAX_TEAMS = 6;
  // The most rows in a list of departures or empty seats, and in each list
  // of a team after the first.
  var MAX_DATED = 12;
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
  function cleanRows(rows, most) {
    var kept = [];
    if (!Array.isArray(rows)) return kept;
    rows.slice(0, most === undefined ? MAX_ROWS : most).forEach(function (row) {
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

  // The teams after the first, each in its own place: the first item is team
  // 2 and the fifth is team 6. A team counts once it has a quota and an
  // attainment. A team with something typed but not both is left out, and
  // `ready` says so. A team with no ramp of its own uses the first team's.
  function cleanExtra(list) {
    var kept = [];
    if (!Array.isArray(list)) return kept;
    list.slice(0, MAX_TEAMS - 1).forEach(function (item, index) {
      var source = item || {};
      var ramp = Array.isArray(source.ramp) && source.ramp.length > 0 ? cleanRamp(source.ramp) : [];
      var team = {
        number: index + 2,
        target: num(source.target, MAX_MONEY),
        quota: num(source.quota, MAX_MONEY),
        attainment: num(source.attainment, MAX_ATTAINMENT),
        ramp: ramp.length > 0 ? ramp : null,
        rampedReps: num(source.rampedReps, MAX_REPS),
        team: cleanRows(source.team, MAX_DATED),
        hires: cleanRows(source.hires, MAX_DATED),
        departures: cleanRows(source.departures, MAX_DATED),
        seats: cleanRows(source.seats, MAX_DATED),
        cost: num(source.cost, MAX_MONEY),
      };
      team.ready = team.quota !== null && team.attainment !== null;
      team.typed =
        team.ready || team.target !== null || team.quota !== null || team.attainment !== null || team.ramp !== null || team.rampedReps !== null || team.cost !== null ||
        team.team.length + team.hires.length + team.departures.length + team.seats.length > 0;
      if (team.typed) kept.push(team);
    });
    return kept;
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
      cost: num(source.cost, MAX_MONEY),
      departures: cleanRows(source.departures, MAX_DATED),
      seats: cleanRows(source.seats, MAX_DATED),
      teamTarget: num(source.teamTarget, MAX_MONEY),
      extra: cleanExtra(source.extra),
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
  //             of the period and below zero for a rep already on the team.
  //             A group with `until` is a dated departure: ramped reps who
  //             are all there through that month and all gone the next.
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

    // Reps with a known last month. Evenly spread attrition does not touch
    // them. Their seats are backfilled by the same rule as any other.
    function dated(size, until) {
      for (var i = 0; i <= until; i++) {
        reps[i] += size;
        ramped[i] += size;
      }
      leavers[until] += size;
      var seat = until + 1 + (backfill === null ? length : backfill);
      if (seat < length) refills[seat] += size;
    }

    groups.forEach(function (group) {
      if (!(group.start < length && group.size > 0)) return;
      if (typeof group.until === "number") dated(group.size, Math.min(group.until, length - 1));
      else add(group.start, group.size, group.ramped === true);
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

  // The dated departures and the empty seats, as the plan uses them.
  //   A departure before the first month planned has already happened, and
  //   one after the period changes nothing in it: both are left out.
  //   Departures come out of the fully ramped reps, earliest first, and stop
  //   when there are none left. `capped` is the reps that could not be taken.
  //   A seat filled before the first month planned is not empty, and one
  //   filled after the period stays empty all through it: both are left out.
  function known(c, first, length) {
    var info = { departures: [], gone: 0, capped: 0, early: 0, late: 0, seats: [], filled: 0, seatsEarly: 0, seatsLate: 0, stillEmpty: 0 };
    var pool = c.rampedReps === null ? 0 : c.rampedReps;
    c.departures
      .map(function (row, index) {
        return { offset: row.month - first, count: row.count, index: index };
      })
      .sort(function (a, b) {
        return a.offset - b.offset || a.index - b.index;
      })
      .forEach(function (row) {
        if (row.offset < 0) info.early += 1;
        else if (row.offset >= length) info.late += 1;
        else {
          var take = Math.min(row.count, pool - info.gone);
          if (take < row.count) info.capped += row.count - Math.max(0, take);
          if (take > 0) {
            info.departures.push({ offset: row.offset, count: take });
            info.gone += take;
          }
        }
      });
    c.seats.forEach(function (row) {
      var offset = row.month - first;
      if (offset < 0) info.seatsEarly += 1;
      else if (offset >= length) {
        info.seatsLate += 1;
        info.stillEmpty += row.count;
      } else {
        info.seats.push({ offset: offset, count: row.count });
        info.filled += row.count;
      }
    });
    return info;
  }

  function groupsOf(c, start, info) {
    var groups = [];
    // With no dated departure this is the count as typed, to the last digit.
    var pool = (c.rampedReps === null ? 0 : c.rampedReps) - info.gone;
    if (pool > 0) groups.push({ start: 0, size: pool, ramped: true });
    c.team.concat(c.hires).forEach(function (row) {
      groups.push({ start: row.month - start, size: row.count, ramped: false });
    });
    info.departures.forEach(function (row) {
      groups.push({ start: 0, size: row.count, ramped: true, until: row.offset });
    });
    info.seats.forEach(function (row) {
      groups.push({ start: row.offset, size: row.count, ramped: false });
    });
    return groups;
  }

  // The cost of the hires a plan names, beside the bookings they add.
  //   cost   the fully loaded cost of one rep for a year, or null
  //   plan   from hirePlan()
  //   heads  the months one hire is on the team in the period, by start
  //          month, after attrition and backfill
  // The hires are costed as the short answer puts them: all starting in the
  // one month it names.
  function costOf(cost, plan, heads) {
    if (cost === null || !plan || plan.tooLate || plan.needed === null) return null;
    var months = heads[plan.best];
    var spend = plan.needed * (cost / 12) * months;
    var added = plan.needed * plan.value;
    return { perYear: cost, hires: plan.needed, start: plan.best, months: months, spend: spend, added: added, ratio: spend > TINY ? added / spend : null };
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
  //   every true when what a new hire adds is wanted even if this plan is
  //         not short on its own, as it is for one team of several
  function evaluate(c, view, attainment, attrition, every) {
    var length = view.length;
    var lag = view.lag;
    var unit = unitBookings(c, attainment, view.first, length + lag);
    var rate = (attrition === null ? 0 : attrition) / 1200;
    var info = known(c, view.first, length);
    var path = walk(length, c.ramp, rate, c.backfill, groupsOf(c, view.first, info));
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
      cost: null,
      known: info,
      values: null,
      heads: null,
    };
    if (short || every) {
      var values = [];
      var heads = [];
      for (var s = 0; s < length; s++) {
        var alone = walk(length, c.ramp, rate, c.backfill, [{ start: s, size: 1, ramped: false }]);
        var value = 0;
        var paid = 0;
        // Only the bookings that land inside the period count.
        for (var j = 0; j + lag < length; j++) value += alone.ramped[j] * unit.units[j + lag];
        // The hire is paid for every month on the team, lag or no lag.
        for (var k = 0; k < length; k++) paid += alone.reps[k];
        values.push(value);
        heads.push(paid);
      }
      result.values = values;
      result.heads = heads;
    }
    if (short) {
      result.hire = hirePlan(difference, result.values, earliestOf(c, view));
      result.cost = costOf(c.cost, result.hire, result.heads);
    }
    return result;
  }

  function earliestOf(c, view) {
    return c.earliestHire === null ? 0 : Math.max(0, c.earliestHire - view.first);
  }

  // A copy of the cleaned inputs with one team's own numbers in place.
  function teamInputs(c, team) {
    var copy = {};
    Object.keys(c).forEach(function (key) {
      copy[key] = c[key];
    });
    if (team === null) {
      copy.target = c.teamTarget;
      return copy;
    }
    ["target", "quota", "attainment", "rampedReps", "team", "hires", "departures", "seats", "cost"].forEach(function (key) {
      copy[key] = team[key];
    });
    copy.ramp = team.ramp === null ? c.ramp : team.ramp;
    return copy;
  }

  // The teams of a plan: the first, then each later team that has a quota
  // and an attainment. One team means the plan is the plan it always was.
  function teamsOf(c) {
    var list = [{ number: 1, inputs: c }];
    c.extra.forEach(function (team) {
      if (team.ready) list.push({ number: team.number, inputs: teamInputs(c, team) });
    });
    if (list.length > 1) list[0].inputs = teamInputs(c, null);
    return list;
  }

  // One run of a plan with more than one team. Each team is worked out on
  // its own, against its own target if it has one. Then the months are
  // added up and compared with the one overall target.
  //   attainment  null for each team's own, or one number for every team
  function combine(c, view, list, attainment, attrition) {
    var length = view.length;
    var own = { state: view.state, noMonth: view.noMonth, first: view.first, skipped: view.skipped, length: length, booked: 0, lag: view.lag };
    var runs = list.map(function (team) {
      return evaluate(team.inputs, own, attainment === null ? team.inputs.attainment : attainment, attrition, true);
    });
    var months = [];
    var total = view.booked;
    var planned = 0;
    for (var i = 0; i < length; i++) {
      var month = { offset: i, month: view.first + i, reps: 0, ramped: 0, leavers: 0, refills: 0, bookings: 0 };
      for (var t = 0; t < runs.length; t++) {
        var part = runs[t].months[i];
        month.reps += part.reps;
        month.ramped += part.ramped;
        month.leavers += part.leavers;
        month.refills += part.refills;
        month.bookings += part.bookings;
      }
      total += month.bookings;
      planned += month.bookings;
      month.cumulative = total;
      month.left = c.target === null ? null : Math.max(0, c.target - total);
      months.push(month);
    }
    var after = 0;
    runs.forEach(function (run) {
      after += run.after;
    });
    var hasTarget = c.target !== null && c.target > 0;
    var difference = hasTarget ? c.target - total : null;
    var short = hasTarget && difference >= HALF_UNIT;
    var earliest = earliestOf(c, view);
    return {
      months: months,
      total: total,
      planned: planned,
      after: after,
      unit: null,
      hasTarget: hasTarget,
      short: short,
      gap: hasTarget ? (short ? difference : 0) : null,
      surplus: hasTarget ? (short ? 0 : Math.max(0, -difference)) : null,
      hire: null,
      cost: null,
      known: null,
      teams: list.map(function (team, at) {
        return { number: team.number, inputs: team.inputs, run: runs[at] };
      }),
      // What it takes to close the overall gap with hires in one team alone.
      options: short
        ? list.map(function (team, at) {
            var plan = hirePlan(difference, runs[at].values, earliest);
            return { number: team.number, plan: plan, cost: costOf(team.inputs.cost, plan, runs[at].heads) };
          })
        : [],
    };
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
      options: (run.options || []).map(function (option) {
        return { number: option.number, needed: option.plan.needed, exact: option.plan.exact, tooLate: option.plan.tooLate };
      }),
    };
  }

  // The figures of one team of several, as the report reads them.
  function teamFigures(team, length) {
    var run = team.run;
    var ramped = 0;
    run.months.forEach(function (month) {
      ramped += month.ramped;
    });
    return {
      number: team.number,
      inputs: team.inputs,
      months: run.months,
      total: run.total,
      after: run.after,
      repMonth: run.unit.base,
      startReps: run.months[0].reps,
      endReps: run.months[length - 1].reps,
      averageRamped: ramped / length,
      hasTarget: run.hasTarget,
      short: run.short,
      gap: run.gap,
      surplus: run.surplus,
      hire: run.hire,
      cost: run.cost,
      known: run.known,
    };
  }

  // Which attrition a plan uses: "none", "even" for the evenly spread
  // percent, "dated" for dated departures, or "both".
  function attritionUse(c, infos) {
    var even = c.attrition !== null && c.attrition > 0;
    var dated = infos.some(function (info) {
      return info.departures.length > 0;
    });
    return even ? (dated ? "both" : "even") : dated ? "dated" : "none";
  }

  // inputs: { startMonth, months, target, quota, attainment, ramp, rampedReps,
  //           team, hires, attrition, backfill, season, nonSelling,
  //           earliestHire, whatIfAttainment, whatIfAttrition, booked,
  //           planMonth, lag, cost, departures, seats, teamTarget, extra }
  // `extra` is the list of teams after the first, each { target, quota,
  // attainment, ramp, rampedReps, team, hires, departures, seats, cost }.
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
    var list = teamsOf(c);
    var many = list.length > 1;
    var again = function (attainment, attrition) {
      return many ? combine(c, view, list, attainment, attrition) : evaluate(c, view, attainment === null ? c.attainment : attainment, attrition);
    };
    var run = again(null, c.attrition);
    Object.keys(run).forEach(function (key) {
      if (key !== "values" && key !== "heads" && key !== "teams") result[key] = run[key];
    });
    // With one team these are null and empty, and the plan is the plan it
    // always was.
    result.teams = many
      ? run.teams.map(function (team) {
          return teamFigures(team, length);
        })
      : null;
    result.options = many ? run.options : [];
    var infos = many
      ? run.teams.map(function (team) {
          return team.run.known;
        })
      : [run.known];
    result.attritionUse = attritionUse(c, infos);
    var sum = function (key) {
      var all = 0;
      infos.forEach(function (info) {
        all += info[key];
      });
      return all;
    };
    result.dated = {
      gone: sum("gone"), capped: sum("capped"), early: sum("early"), late: sum("late"),
      filled: sum("filled"), seatsEarly: sum("seatsEarly"), seatsLate: sum("seatsLate"), stillEmpty: sum("stillEmpty"),
    };
    // Later teams with something typed but no quota or no attainment, and a
    // target for the first team with no second team to compare it with.
    result.waiting = c.extra
      .filter(function (team) {
        return !team.ready;
      })
      .map(function (team) {
        return team.number;
      });
    result.teamTargetUnused = !many && c.teamTarget !== null;
    result.endMonth = c.startMonth + c.months - 1;
    // The first month worked out: the first month of the period, or the
    // planning month when there is one inside the period.
    result.firstMonth = view.first;
    result.length = length;
    result.planning = { state: view.state, noMonth: view.noMonth, skipped: view.skipped, booked: view.booked };
    result.lag = view.lag;
    result.repMonth = many ? null : run.unit.base;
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
    var outside = { team: 0, hires: 0 };
    list.forEach(function (team) {
      outside.team += team.inputs.team.filter(after).length;
      outside.hires += team.inputs.hires.filter(after).length;
    });
    result.outside = outside;
    result.earliestOutside = c.earliestHire !== null && c.earliestHire > result.endMonth;

    result.whatIf = {
      attainment: c.whatIfAttainment === null ? null : brief(again(c.whatIfAttainment, c.attrition)),
      attrition: c.whatIfAttrition === null ? null : brief(again(null, c.whatIfAttrition)),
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
    MAX_TEAMS: MAX_TEAMS,
    MAX_DATED: MAX_DATED,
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
