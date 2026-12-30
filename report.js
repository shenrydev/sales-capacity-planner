// Builds the words: the verdict line, the rows of every table, the working,
// the Markdown summary and the rows of the CSV download. Pure data in, pure
// text out: no DOM and no network.
//
// Every function takes the result of calculate() in capacity.js, a currency
// code and the functions in format.js.
(function (root) {
  "use strict";

  var TITLE = "Sales Capacity Planner";
  var NEEDS_MORE = "Needs more inputs";
  var DISCLAIMER =
    "Arithmetic on the numbers typed in. It predicts nothing and uses no benchmarks: the quota, attainment, ramp and attrition are the user's own. It is not a forecast.";
  var MISSING = {
    startMonth: "the first month of the period",
    quota: "the quota for a ramped rep",
    attainment: "the attainment you expect",
  };

  // Cuts text to a limit without splitting a character in two.
  function cut(text, limit) {
    if (text.length <= limit) return text;
    var kept = text.slice(0, limit);
    var last = kept.charCodeAt(kept.length - 1);
    if (last >= 0xd800 && last <= 0xdbff) kept = kept.slice(0, -1);
    return kept + "...";
  }

  // Makes one value safe to place in Markdown. Backslash goes first so the
  // escapes added after it are not escaped again.
  function escapeMarkdown(value, limit) {
    var text = String(value === undefined || value === null ? "" : value);
    text = text.replace(/[\u0000-\u001f\u007f\u0085\u2028\u2029]+/g, " ").trim();
    text = cut(text, limit > 0 ? limit : 300);
    return text
      .replace(/\\/g, "\\\\")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/[|`*_\[\]~#]/g, "\\$&")
      .replace(/\b(https?|ftp|mailto):/gi, "$1\\:")
      .replace(/\bwww\./gi, function (match) {
        return match.slice(0, 3) + "\\.";
      });
  }

  var esc = escapeMarkdown;

  // For a list of cells, where the position must not be read as a limit.
  function one(value) {
    return escapeMarkdown(value);
  }

  // "a", "a and b" or "a, b and c".
  function join(items) {
    if (items.length < 2) return items.join("");
    return items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
  }

  function period(result, F) {
    return F.month(result.inputs.startMonth) + " to " + F.month(result.endMonth);
  }

  // True when the months before a planning month are left to the booked so
  // far total, and the plan runs from the planning month on.
  function midPeriod(result) {
    return result.planning.state === "on";
  }

  // What the page says about the planning month and the booked so far
  // total, or "" when neither is typed.
  function planNote(result, currency, F) {
    if (!result.ready) return "";
    var c = result.inputs;
    var plan = result.planning;
    if (plan.state === "on")
      return (
        "Planning from " + F.month(result.firstMonth) + ". " +
        (plan.skipped === 1 ? F.month(c.startMonth) + " is" : F.month(c.startMonth) + " to " + F.month(result.firstMonth - 1) + " are") +
        " not worked out, and " +
        (c.booked === null ? "with no booked so far total typed " + (plan.skipped === 1 ? "it counts" : "they count") + " as " + F.money(0, currency)
          : F.money(plan.booked, currency) + " booked so far stands in for " + (plan.skipped === 1 ? "it" : "them")) +
        ". " + (result.length === 1 ? "1 month is left." : F.count(result.length) + " months are left.")
      );
    if (plan.state === "early") return "The planning month is not after the first month of the period, so the whole period is worked out and a booked so far total is not used.";
    if (plan.state === "late") return "The planning month is after the period ends, so the whole period is worked out and a booked so far total is not used.";
    if (plan.noMonth) return "Type the month you are planning in to use the booked so far total. Until then it is not used.";
    return "";
  }

  // What the page says above the table of months, or "".
  function monthNote(result, F) {
    var parts = [];
    if (midPeriod(result)) parts.push("Months before " + F.month(result.firstMonth) + " are not worked out. The first row is the total booked in them.");
    if (result.lag > 0) {
      var early = Math.min(result.lag, result.length);
      parts.push(
        "With a sales cycle lag of " + F.plural(result.lag, "month", "months") + ", the bookings in a row come from the ramped-equivalent reps " +
          F.plural(result.lag, "month", "months") + " earlier" + (result.inputs.season ? ", at the row's own seasonality" : "") + ". " +
          (early === 1 ? "The first month uses" : "The first " + F.count(early) + " months use") + " the team as it was before " + F.month(result.firstMonth) + "."
      );
    }
    return parts.join(" ");
  }

  // "3 (2.64 before rounding up)", or just "3" when nothing was rounded.
  function hiresText(needed, exact, F) {
    if (needed === null || exact === null) return NEEDS_MORE;
    if (Math.abs(needed - exact) < 0.005) return F.count(needed);
    return F.count(needed) + " (" + F.decimal(exact) + " before rounding up)";
  }

  // The one line that answers the question.
  function verdict(result, currency, F) {
    var money = function (value) {
      return F.money(value, currency);
    };
    if (!result.ready)
      return (
        "Type " +
        join(
          result.missing.map(function (name) {
            return MISSING[name];
          })
        ) +
        " to see the plan."
      );
    // Said only when a planning month puts part of the period behind.
    var counting = midPeriod(result) ? ", counting " + money(result.planning.booked) + " booked before " + F.month(result.firstMonth) : "";
    if (!result.hasTarget) return "Expected bookings for " + period(result, F) + " are " + money(result.total) + counting + ". Type a target to see the gap.";
    if (!result.short)
      return result.surplus >= 0.5
        ? "On plan" + counting + ". Expected bookings of " + money(result.total) + " are " + money(result.surplus) + " over the target. No more hires are needed."
        : "On plan" + counting + ". Expected bookings of " + money(result.total) + " meet the target. No more hires are needed.";

    var start = "Short by " + money(result.gap) + counting + ".";
    var hire = result.hire;
    if (hire.noBookings)
      return (
        start + " With these inputs a new hire books nothing in this period, so no number of hires closes the gap. Check the quota, the attainment, the ramp" +
        (result.lag > 0 ? ", the non-selling time and the sales cycle lag." : " and the non-selling time.")
      );
    if (hire.tooLate)
      return result.earliestOutside
        ? start + " It is too late in this period for a new hire to help: the earliest a new hire can start is after " + F.month(result.endMonth) + "."
        : start + " It is too late in this period for a new hire to help: one who starts in " + F.month(result.firstMonth + hire.earliest) +
            " or later books nothing before the end of " + F.month(result.endMonth) + ".";
    var rounded = Math.abs(hire.needed - hire.exact) < 0.005 ? "" : " (" + F.decimal(hire.exact) + " before rounding up)";
    return start + " You need " + F.plural(hire.needed, "more hire", "more hires") + " starting in " + F.month(result.firstMonth + hire.best) + rounded + ".";
  }

  // The four figures under the short answer: { label, text }.
  function cards(result, currency, F) {
    var money = function (value) {
      return F.money(value, currency);
    };
    var hire = result.hire;
    var list = [{ label: "Expected bookings", text: money(result.total) }];
    if (!result.hasTarget) list.push({ label: "Gap to target", text: "Type a target" });
    else if (result.short) list.push({ label: "Gap to target", text: money(result.gap) });
    else list.push({ label: "Over target by", text: money(result.surplus) });
    list.push({
      label: "More hires needed",
      text: !result.hasTarget ? "Type a target" : !result.short ? "0" : hire.noBookings ? "No number" : hire.tooLate ? "Too late" : F.count(hire.needed),
    });
    list.push({
      label: "New hires start in",
      text: !result.hasTarget ? "Type a target" : !result.short ? "Not needed" : hire.tooLate ? "Too late" : F.month(result.firstMonth + hire.best),
    });
    return list;
  }

  // The rows of the summary table: { label, text, value }. `value` is the
  // plain number for the CSV download, or "" when there is none.
  function measures(result, currency, F) {
    var money = function (value) {
      return F.money(value, currency);
    };
    var num = function (value) {
      return value === null || value === undefined ? "" : Math.round(value * 100) / 100;
    };
    var c = result.inputs;
    var rows = [];
    function row(label, text, value) {
      rows.push({ label: label, text: text, value: value });
    }
    var on = midPeriod(result);
    var from = F.month(result.firstMonth);
    row("Period", period(result, F) + " (" + F.plural(c.months, "month", "months") + ")", "");
    if (on) row("Planning from", from + " (" + F.plural(result.length, "month", "months") + " left)", F.isoMonth(result.firstMonth));
    row("Bookings target", result.hasTarget ? money(c.target) : "Type a target", result.hasTarget ? num(c.target) : "");
    if (on) {
      row("Booked before " + from, money(result.planning.booked), num(result.planning.booked));
      row("Expected from " + from + " on", money(result.planned), num(result.planned));
    }
    row("Expected bookings", money(result.total), num(result.total));
    if (result.hasTarget && !result.short) row("Over target by", money(result.surplus), num(result.surplus));
    else row("Gap to target", result.hasTarget ? money(result.gap) : "Type a target", num(result.gap));
    row("One fully ramped rep, in an average month", money(result.repMonth), num(result.repMonth));
    if (result.lag > 0) {
      row("Sales cycle lag", F.plural(result.lag, "month", "months"), result.lag);
      row("Lands after the period, not counted", money(result.after), num(result.after));
    }
    var span = on ? "the months planned" : "the period";
    row(on ? "Reps on the team, first month planned" : "Reps on the team, first month", F.decimal(result.startReps), num(result.startReps));
    row("Reps on the team, last month", F.decimal(result.endReps), num(result.endReps));
    row("Ramped-equivalent reps, average over " + span, F.decimal(result.averageRamped), num(result.averageRamped));
    row("Reps expected to leave in " + span, F.decimal(result.leavers), num(result.leavers));
    row(
      "Backfills that start in " + span,
      c.backfill === null ? "None, leavers are not replaced" : F.decimal(result.refills),
      c.backfill === null ? 0 : num(result.refills)
    );
    if (result.hasTarget) {
      var hire = result.hire;
      row(
        "More hires needed",
        !result.short ? "0" : hire.noBookings ? "No number of hires is enough" : hire.tooLate ? "Too late in this period" : hiresText(hire.needed, hire.exact, F),
        !result.short ? 0 : hire.needed === null ? "" : hire.needed
      );
      if (result.short && !hire.tooLate) {
        row("New hires start in", F.month(result.firstMonth + hire.best), F.isoMonth(result.firstMonth + hire.best));
        row("One new hire starting then adds", money(hire.value), num(hire.value));
      }
      if (result.short && hire.lastUseful !== null)
        row("Last start month in which a new hire still adds bookings", F.month(result.firstMonth + hire.lastUseful), F.isoMonth(result.firstMonth + hire.lastUseful));
    }
    return rows;
  }

  // One row for each month: the cells as text, and the plain numbers.
  // With a planning month, the first row is the total booked before it.
  function monthRows(result, currency, F) {
    var rows = [];
    if (midPeriod(result)) {
      var booked = result.planning.booked;
      var left = result.hasTarget ? Math.max(0, result.inputs.target - booked) : null;
      rows.push({
        label: "Booked before " + F.month(result.firstMonth),
        iso: "Booked before " + F.isoMonth(result.firstMonth),
        cells: ["Booked before " + F.month(result.firstMonth), "", "", F.money(booked, currency), F.money(booked, currency), left === null ? "" : F.money(left, currency)],
        values: ["", "", Math.round(booked * 100) / 100, Math.round(booked * 100) / 100, left === null ? "" : Math.round(left * 100) / 100],
      });
    }
    return rows.concat(result.months.map(monthRow));

    function monthRow(month) {
      return {
        label: F.month(month.month),
        iso: F.isoMonth(month.month),
        cells: [
          F.month(month.month),
          F.decimal(month.reps),
          F.decimal(month.ramped),
          F.money(month.bookings, currency),
          F.money(month.cumulative, currency),
          month.left === null || !result.hasTarget ? "" : F.money(month.left, currency),
        ],
        values: [
          Math.round(month.reps * 10000) / 10000,
          Math.round(month.ramped * 10000) / 10000,
          Math.round(month.bookings * 100) / 100,
          Math.round(month.cumulative * 100) / 100,
          month.left === null || !result.hasTarget ? "" : Math.round(month.left * 100) / 100,
        ],
      };
    }
  }

  // The bars of the chart: what was booked before a planning month, if there
  // is one, then cumulative expected bookings for each month, then the target.
  function chartRows(result, currency, F) {
    var rows = midPeriod(result) ? [{ label: "So far", value: result.planning.booked, text: F.money(result.planning.booked, currency), kind: "bar-month" }] : [];
    result.months.forEach(function (month) {
      rows.push({ label: F.month(month.month), value: Math.max(0, month.cumulative), text: F.money(month.cumulative, currency), kind: "bar-month" });
    });
    if (result.hasTarget) rows.push({ label: "Target", value: result.inputs.target, text: F.money(result.inputs.target, currency), kind: "bar-target" });
    return rows;
  }

  // What the hiring section says before its tables.
  function hireNote(result, currency, F) {
    var money = function (value) {
      return F.money(value, currency);
    };
    if (!result.hasTarget) return "Type a bookings target to see how many more hires it takes.";
    if (!result.short) return "The team and the hires already planned reach the target, so no more hires are needed.";
    var hire = result.hire;
    var c = result.inputs;
    if (hire.noBookings) return "With these inputs a new hire books nothing in this period, whenever the start. No number of hires closes the gap.";
    var last = " A hire who starts after " + F.month(result.firstMonth + hire.lastUseful) + " adds nothing in this period" +
      (result.lag > 0 ? ", because the bookings would land after it ends." : ".");
    if (hire.tooLate)
      return (
        "It is too late in this period for a new hire to help. " +
        (result.earliestOutside
          ? "The earliest month you typed for a new hire is after the period ends."
          : "A hire who starts in " + F.month(result.firstMonth + hire.earliest) + " or later books nothing before the period ends.") +
        last
      );
    return (
      "One new hire who starts in " + F.month(result.firstMonth + hire.best) + " adds " + money(hire.value) + " by the end of " + F.month(result.endMonth) +
      (result.lag > 0 ? ", after ramp, attrition, backfill and the sales cycle lag of " + F.plural(result.lag, "month", "months") + ". " : ", after ramp, attrition and backfill. ") + money(result.gap) + " / " + money(hire.value) + " = " + F.decimal(hire.exact) +
      (Math.abs(hire.needed - hire.exact) < 0.005 ? "." : ", rounded up to " + F.count(hire.needed) + ".") + last
    );
  }

  // One row for each month a new hire could start: { cells, values }.
  function startRows(result, currency, F) {
    if (!result.short) return [];
    return result.hire.byStart.map(function (row) {
      var month = result.firstMonth + row.offset;
      return {
        iso: F.isoMonth(month),
        cells: [F.month(month), F.money(row.value, currency), row.hires === null ? "Too late, adds nothing" : hiresText(row.hires, row.exact, F)],
        values: [Math.round(row.value * 100) / 100, row.hires === null ? "" : row.hires, row.exact === null ? "" : Math.round(row.exact * 10000) / 10000],
      };
    });
  }

  // The latest start month for each hire: { label, text, iso, count }.
  function scheduleRows(result, F) {
    if (!result.short || result.hire.tooLate) return [];
    return result.hire.schedule.map(function (group) {
      var month = result.firstMonth + group.offset;
      return {
        label: group.count === 1 ? "Hire " + F.count(group.first) : "Hires " + F.count(group.first) + " to " + F.count(group.last),
        text: F.month(month),
        iso: F.isoMonth(month),
        count: group.count,
      };
    });
  }

  function scheduleNote(result, F) {
    if (!result.short || result.hire.tooLate) return "";
    var hire = result.hire;
    if (hire.schedule.length === 1 && hire.schedule[0].offset === hire.best)
      return "Working backwards from the end of the period, no hire can start later than " + F.month(result.firstMonth + hire.best) + " and still close the gap with " + F.plural(hire.needed, "hire", "hires") + ".";
    return "Rounding up leaves some room, so not every hire has to start in " + F.month(result.firstMonth + hire.best) + ". Working backwards from the end of the period, these are the latest start months that still close the gap with " + F.plural(hire.needed, "hire", "hires") + ".";
  }

  // The headings of the what-if table, after "Measure".
  function whatIfHeadings(result, F) {
    var list = ["As typed"];
    if (result.whatIf.attainment) list.push("Attainment at " + F.percent(result.inputs.whatIfAttainment));
    if (result.whatIf.attrition) list.push("Attrition at " + F.percent(result.inputs.whatIfAttrition) + " a year");
    return list;
  }

  // The what-if, side by side: { label, cells, values }. Empty when neither
  // what-if is typed.
  function whatIfRows(result, currency, F) {
    var w = result.whatIf;
    if (!w.attainment && !w.attrition) return [];
    var c = result.inputs;
    var runs = [{ run: result.asTyped, attainment: c.attainment, attrition: c.attrition === null ? 0 : c.attrition }];
    if (w.attainment) runs.push({ run: w.attainment, attainment: c.whatIfAttainment, attrition: runs[0].attrition });
    if (w.attrition) runs.push({ run: w.attrition, attainment: c.attainment, attrition: c.whatIfAttrition });
    var num = function (value) {
      return value === null || value === undefined ? "" : Math.round(value * 100) / 100;
    };
    function row(label, text, value) {
      return { label: label, cells: runs.map(text), values: runs.map(value) };
    }
    return [
      row("Attainment", function (r) {
        return F.percent(r.attainment);
      }, function (r) {
        return r.attainment;
      }),
      row("Annual attrition", function (r) {
        return F.percent(r.attrition);
      }, function (r) {
        return r.attrition;
      }),
      row("Expected bookings", function (r) {
        return F.money(r.run.total, currency);
      }, function (r) {
        return num(r.run.total);
      }),
      row("Gap to target", function (r) {
        if (r.run.gap === null) return "Type a target";
        return r.run.short ? F.money(r.run.gap, currency) : F.money(0, currency) + " (over by " + F.money(r.run.surplus, currency) + ")";
      }, function (r) {
        return num(r.run.gap);
      }),
      row("More hires needed", function (r) {
        if (r.run.gap === null) return "Type a target";
        if (!r.run.short) return "0";
        return r.run.tooLate ? "Too late in this period" : hiresText(r.run.needed, r.run.exact, F);
      }, function (r) {
        return r.run.needed === null ? "" : r.run.needed;
      }),
    ];
  }

  function whatIfNote(result) {
    var w = result.whatIf;
    if (!w.attainment && !w.attrition) return "";
    return "Each column changes one number you typed and works the whole plan out again. They are your own what-ifs, not measured rates, and they are not part of the short answer above.";
  }

  // The arithmetic behind the answer, one plain line at a time.
  function working(result, currency, F) {
    var money = function (value) {
      return F.money(value, currency);
    };
    var c = result.inputs;
    var lines = [];
    var selling = c.nonSelling === null || c.nonSelling === 0 ? "" : " x (1 - " + F.percent(c.nonSelling) + ")";
    lines.push("One fully ramped rep, in an average month: " + money(c.quota) + " / 12 x " + F.percent(c.attainment) + selling + " = " + money(result.repMonth) + ".");

    var on = midPeriod(result);
    var lag = result.lag;
    var first = result.months[0];
    if (on)
      lines.push(
        "Booked so far: " + money(result.planning.booked) + " closed before " + F.month(result.firstMonth) + ". The plan is worked out for the " +
          F.plural(result.length, "month", "months") + " from " + F.month(result.firstMonth) + " to " + F.month(result.endMonth) + ", with the team as it is in " + F.month(result.firstMonth) + "."
      );
    // The reps behind a month, as a sum: the ramped reps, then each row at
    // its point of the ramp in that month.
    function termsAt(month) {
      var terms = [];
      if (c.rampedReps !== null && c.rampedReps > 0) terms.push(F.decimal(c.rampedReps) + " ramped");
      c.team.concat(c.hires).forEach(function (row) {
        var age = month - row.month;
        if (age < 0) return;
        var share = age < c.ramp.length ? c.ramp[age] : 100;
        terms.push(F.decimal(row.count) + " x " + F.percent(share));
      });
      return terms;
    }
    var terms = termsAt(first.month);
    if (terms.length > 1 && terms.length <= 8)
      lines.push("Ramped-equivalent reps in " + F.month(first.month) + ": " + terms.join(" + ") + " = " + F.decimal(first.ramped) + ".");
    if (lag > 0) {
      lines.push(
        "Sales cycle lag: bookings land " + F.plural(lag, "month", "months") + " after the capacity exists" +
          (c.season ? ", at the seasonality of the month they land in" : "") + ". So " + F.month(first.month) + " is booked by the team of " + F.month(first.sourceMonth) +
          ", taken as the team typed was then."
      );
      var earlier = termsAt(first.sourceMonth);
      if (earlier.length > 1 && earlier.length <= 8)
        lines.push("Ramped-equivalent reps in " + F.month(first.sourceMonth) + ": " + earlier.join(" + ") + " = " + F.decimal(first.source) + ".");
    }
    lines.push(
      "Expected bookings in " + F.month(first.month) + ": " + F.decimal(first.source) + " ramped-equivalent reps" + (lag > 0 ? " in " + F.month(first.sourceMonth) : "") + " x " + money(result.repMonth) +
        (c.season ? " x " + F.decimal(first.factor) + " for seasonality" : "") + " = " + money(first.bookings) + "."
    );
    if (c.attrition !== null && c.attrition > 0)
      lines.push(
        "Attrition: " + F.percent(c.attrition) + " a year / 12 = " + F.decimal(c.attrition / 12) + "% of each group of reps leaves each month. " +
          (c.backfill === null
            ? "Leavers are not replaced."
            : c.backfill === 0
              ? "Each seat is filled the month after, by a rep at the first ramp month."
              : "Each seat is empty for " + F.plural(c.backfill, "month", "months") + ", then filled by a rep at the first ramp month.")
      );
    if (lag > 0) {
      var lateFrom = result.firstMonth + Math.max(0, result.length - lag);
      lines.push(
        "Lands after the period: the capacity of " + (lateFrom === result.endMonth ? F.month(lateFrom) : F.month(lateFrom) + " to " + F.month(result.endMonth)) +
          " would book " + money(result.after) + " after " + F.month(result.endMonth) + ". It is not counted toward the target."
      );
    }
    var sum = on
      ? "The period: " + money(result.planning.booked) + " booked so far + " + money(result.planned) + " from " + F.month(result.firstMonth) + " on = " + money(result.total) + "."
      : "The period: the months add up to " + money(result.total) + ".";
    if (!result.hasTarget) {
      lines.push(sum);
      return lines;
    }
    if (!result.short) {
      lines.push(sum + " " + money(result.total) + " - " + money(c.target) + " = " + money(result.surplus) + " over the target.");
      return lines;
    }
    lines.push(sum + " " + money(c.target) + " - " + money(result.total) + " = " + money(result.gap) + " short.");
    var hire = result.hire;
    if (!hire.tooLate)
      lines.push(
        "More hires: one hire starting in " + F.month(result.firstMonth + hire.best) + " adds " + money(hire.value) + (lag > 0 ? " that lands by the end of the period. " : " by the end of the period. ") +
          money(result.gap) + " / " + money(hire.value) + " = " + F.decimal(hire.exact) +
          (Math.abs(hire.needed - hire.exact) < 0.005 ? "." : ", rounded up to " + F.count(hire.needed) + ".")
      );
    return lines;
  }

  // What the page says about rows that do nothing, or "" when there are none.
  function outsideNote(result, F) {
    var parts = [];
    if (result.outside.team > 0) parts.push(F.plural(result.outside.team, "team row starts", "team rows start") + " after the period ends");
    if (result.outside.hires > 0) parts.push(F.plural(result.outside.hires, "planned hire row starts", "planned hire rows start") + " after the period ends");
    return parts.length === 0 ? "" : "Left out: " + join(parts) + ".";
  }

  // The Markdown summary.
  function buildSummary(result, currency, F) {
    var lines = ["## " + TITLE, "", "**" + verdict(result, currency, F) + "**", "", DISCLAIMER, ""];
    if (!result.ready) return lines.join("\n");

    lines.push("| Measure | Value |", "| --- | --- |");
    measures(result, currency, F).forEach(function (row) {
      lines.push("| " + esc(row.label) + " | " + esc(row.text) + " |");
    });

    var plan = planNote(result, currency, F);
    if (plan !== "") lines.push("", plan);

    lines.push("", "### Capacity by month", "");
    var note = monthNote(result, F);
    if (note !== "") lines.push(note, "");
    lines.push( "| Month | Reps on the team | Ramped-equivalent reps | Expected bookings | Cumulative bookings | Target left |", "| --- | --- | --- | --- | --- | --- |");
    monthRows(result, currency, F).forEach(function (row) {
      lines.push("| " + row.cells.map(one).join(" | ") + " |");
    });
    var outside = outsideNote(result, F);
    if (outside !== "") lines.push("", outside);

    lines.push("", "### More hires", "", hireNote(result, currency, F));
    var starts = startRows(result, currency, F);
    if (starts.length > 0) {
      lines.push("", "| If every new hire starts in | One hire adds | Hires needed |", "| --- | --- | --- |");
      starts.forEach(function (row) {
        lines.push("| " + row.cells.map(one).join(" | ") + " |");
      });
    }
    var schedule = scheduleRows(result, F);
    if (schedule.length > 0) {
      lines.push("", scheduleNote(result, F), "", "| Hire | Latest start month |", "| --- | --- |");
      schedule.forEach(function (row) {
        lines.push("| " + esc(row.label) + " | " + esc(row.text) + " |");
      });
    }

    var whatIf = whatIfRows(result, currency, F);
    if (whatIf.length > 0) {
      var headings = whatIfHeadings(result, F);
      lines.push("", "### What-if", "", whatIfNote(result), "", "| Measure | " + headings.map(one).join(" | ") + " |", "| --- |" + headings.map(function () {
        return " --- |";
      }).join(""));
      whatIf.forEach(function (row) {
        lines.push("| " + esc(row.label) + " | " + row.cells.map(one).join(" | ") + " |");
      });
    }

    lines.push("", "### The working", "");
    working(result, currency, F).forEach(function (line) {
      lines.push("- " + esc(line, 600));
    });
    return lines.join("\n") + "\n";
  }

  var CSV_HEADERS = [
    "Section", "Item", "Value", "Reps on the team", "Ramped-equivalent reps", "Expected bookings", "Cumulative bookings", "Target left",
    "One hire adds", "Hires needed", "Hires needed before rounding up",
  ];

  // The rows of the CSV download: the summary, what was typed, one row for
  // each month, the hiring tables and the what-if. Numbers stay numbers.
  // csv.js makes every text cell safe before it is written.
  function buildCsvRows(result, currency, F) {
    var rows = [CSV_HEADERS];
    function pad(row) {
      while (row.length < CSV_HEADERS.length) row.push("");
      rows.push(row);
    }
    var blank = function (value) {
      return value === null || value === undefined ? "" : value;
    };
    pad(["Summary", "Verdict", verdict(result, currency, F)]);
    pad(["Summary", "Currency", Object.prototype.hasOwnProperty.call(F.CURRENCIES, currency) ? currency : "USD"]);
    if (!result.ready) return rows;
    measures(result, currency, F).forEach(function (row) {
      pad(["Summary", row.label, row.value === "" ? row.text : row.value]);
    });

    var c = result.inputs;
    var plan = planNote(result, currency, F);
    pad(["Typed", "First month of the period", F.isoMonth(c.startMonth)]);
    pad(["Typed", "Months in the period", c.months]);
    pad(["Typed", "Quota for a fully ramped rep, a year", blank(c.quota)]);
    pad(["Typed", "Attainment %", blank(c.attainment)]);
    pad(["Typed", "Ramp, % by month on the team", c.ramp.length === 0 ? "None, fully ramped from the first month" : c.ramp.join(" ")]);
    pad(["Typed", "Fully ramped reps today", blank(c.rampedReps)]);
    c.team.forEach(function (row) {
      pad(["Typed", "Team, reps who started in " + F.isoMonth(row.month), row.count]);
    });
    c.hires.forEach(function (row) {
      pad(["Typed", "Planned hires who start in " + F.isoMonth(row.month), row.count]);
    });
    pad(["Typed", "Annual attrition %", c.attrition === null ? 0 : c.attrition]);
    pad(["Typed", "Months to backfill", c.backfill === null ? "Leavers are not replaced" : c.backfill]);
    pad(["Typed", "Seasonality weights, Jan to Dec", c.season ? c.season.join(" ") : "None, every month the same"]);
    pad(["Typed", "Non-selling time %", c.nonSelling === null ? 0 : c.nonSelling]);
    pad(["Typed", "Earliest month a new hire can start", F.isoMonth(c.earliestHire === null ? result.firstMonth : c.earliestHire)]);
    // The three fields added later are written only when they are typed, so
    // a plan without them downloads as it always did.
    if (c.planMonth !== null) pad(["Typed", "Month the plan is made in", F.isoMonth(c.planMonth)]);
    if (c.booked !== null) pad(["Typed", "Booked so far", c.booked]);
    if (c.lag !== null) pad(["Typed", "Sales cycle lag, months", c.lag]);
    if (plan !== "") pad(["Typed", "Planning month and booked so far", plan]);

    monthRows(result, currency, F).forEach(function (row) {
      pad(["Month", row.iso, ""].concat(row.values));
    });
    startRows(result, currency, F).forEach(function (row) {
      pad(["New hire by start month", row.iso, "", "", "", "", "", ""].concat(row.values));
    });
    scheduleRows(result, F).forEach(function (row) {
      pad(["Latest start month", row.label, row.iso, "", "", "", "", "", "", row.count]);
    });
    var headings = whatIfHeadings(result, F);
    whatIfRows(result, currency, F).forEach(function (row) {
      row.cells.forEach(function (text, index) {
        pad(["What-if: " + headings[index], row.label, row.values[index] === "" ? text : row.values[index]]);
      });
    });
    working(result, currency, F).forEach(function (line, index) {
      pad(["Working", "Step " + (index + 1), line]);
    });
    return rows;
  }

  var api = {
    TITLE: TITLE,
    NEEDS_MORE: NEEDS_MORE,
    DISCLAIMER: DISCLAIMER,
    CSV_HEADERS: CSV_HEADERS,
    escapeMarkdown: escapeMarkdown,
    verdict: verdict,
    cards: cards,
    measures: measures,
    monthRows: monthRows,
    monthNote: monthNote,
    planNote: planNote,
    chartRows: chartRows,
    hireNote: hireNote,
    startRows: startRows,
    scheduleRows: scheduleRows,
    scheduleNote: scheduleNote,
    whatIfHeadings: whatIfHeadings,
    whatIfRows: whatIfRows,
    whatIfNote: whatIfNote,
    working: working,
    outsideNote: outsideNote,
    hiresText: hiresText,
    buildSummary: buildSummary,
    buildCsvRows: buildCsvRows,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SalesCapacityReport = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
