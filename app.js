// Reads the inputs, runs the math in capacity.js, and writes the result to
// the page. Nothing here stores or sends anything.
(function () {
  "use strict";

  var F = window.SalesCapacityFormat;
  var P = window.SalesCapacityParse;
  var Calc = window.SalesCapacityCalc;
  var Share = window.SalesCapacityShare;
  var Csv = window.SalesCapacityCsv;
  var Report = window.SalesCapacityReport;
  var Chart = window.SalesCapacityChart;
  var Sample = window.SalesCapacitySample;

  var CSV_NAME = "sales-capacity-plan.csv";
  // The ramp the page starts with. It is an example to edit, not a standard.
  var RAMP_EXAMPLE = [0, 25, 50, 75, 100];

  // Plain numbers: the field's id, the most it may be, and what to say when
  // it is over that.
  var NUMBER_FIELDS = [
    ["target", Calc.MAX_MONEY, "That is more than this tool can use."],
    ["quota", Calc.MAX_MONEY, "That is more than this tool can use."],
    ["attainment", Calc.MAX_ATTAINMENT, "Use a percent from 0 to 1,000."],
    ["nonSelling", 100, "Use a percent from 0 to 100."],
    ["rampedReps", Calc.MAX_REPS, "That is more than this tool can use."],
    ["attrition", 100, "Use a percent from 0 to 100."],
    ["whatIfAttainment", Calc.MAX_ATTAINMENT, "Use a percent from 0 to 1,000."],
    ["whatIfAttrition", 100, "Use a percent from 0 to 100."],
    ["booked", Calc.MAX_MONEY, "That is more than this tool can use."],
    ["cost", Calc.MAX_MONEY, "That is more than this tool can use."],
    ["teamTarget", Calc.MAX_MONEY, "That is more than this tool can use."],
  ];
  // Whole numbers: the field's id, the least and the most.
  var WHOLE_FIELDS = [
    ["months", 1, Calc.MAX_MONTHS],
    ["backfill", 0, Calc.MAX_BACKFILL],
    ["lag", 0, Calc.MAX_LAG],
  ];
  // The planning month is picked by the person. The page never reads the
  // clock on the device.
  var MONTH_FIELDS = ["startMonth", "earliestHire", "planMonth"];
  var MONTH_IDS = { startMonth: "start", earliestHire: "earliestHire", planMonth: "planMonth" };
  // The two lists of rows: the words for a row's labels.
  var ROW_WORDS = { team: ["Group", "reps"], hire: ["Planned hire", "count"] };

  // The fields of a team after the first: the key, the words of its label,
  // the most characters it takes, and how it is read.
  var EXTRA_FIELDS = [
    ["target", "target, optional", 24, "money"],
    ["quota", "quota for a fully ramped rep, for a year", 24, "money"],
    ["attainment", "expected attainment (%)", 24, "attainment"],
    ["ramp", "ramp, blank for the same as team 1", 300, "ramp"],
    ["rampedReps", "fully ramped reps today", 24, "reps"],
    ["team", "reps still ramping, by start month", 300, "rows"],
    ["hires", "planned hires, by start month", 300, "rows"],
    ["departures", "known departures, by last month", 300, "rows"],
    ["seats", "empty seats, by the month each is filled", 300, "rows"],
    ["cost", "cost of one rep, for a year, optional", 24, "money"],
  ];
  var EXTRA_MOST = { money: Calc.MAX_MONEY, attainment: Calc.MAX_ATTAINMENT, reps: Calc.MAX_REPS };

  // The rows as typed. All of it lives only in this page.
  var state = { team: [], hire: [] };
  // The teams after the first, as typed. The first item is team 2.
  var extra = [];
  var lastResult = null;

  function byId(id) {
    return document.getElementById(id);
  }

  function make(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function empty(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function cell(row, text, head) {
    var node = make(head ? "th" : "td", "", text);
    if (head) node.setAttribute("scope", head === "col" ? "col" : "row");
    row.appendChild(node);
    return node;
  }

  function currency() {
    var value = byId("currency").value;
    return Share.CURRENCIES.indexOf(value) === -1 ? "USD" : value;
  }

  function showError(id, text) {
    var node = byId(id);
    node.textContent = text;
    node.hidden = text === "";
  }

  // One number as typed. Returns a number, or null when the field is blank
  // or does not hold a number of zero or more.
  function readNumber(id, max, tooBig) {
    var value = P.number(byId(id).value);
    var message = "";
    if (value !== null && isNaN(value)) {
      message = "Use a number of zero or more.";
      value = null;
    } else if (value !== null && value > max) {
      message = tooBig;
      value = null;
    }
    showError(id + "-error", message);
    return value;
  }

  function readWhole(id, min, max) {
    var value = P.number(byId(id).value);
    var ok = value === null || (!isNaN(value) && Math.floor(value) === value && value >= min && value <= max);
    showError(id + "-error", ok ? "" : "Use a whole number from " + min + " to " + max + ".");
    return ok ? value : null;
  }

  function readMonth(id) {
    var value = P.month(byId(id).value);
    var ok = value === null || !isNaN(value);
    showError(id + "-error", ok ? "" : "Use a year and a month, such as 2027-03 or Mar 2027.");
    return ok ? value : null;
  }

  // The ramp: up to 36 percents from 0 to 100. A list that cannot be read is
  // not used at all.
  function readRamp() {
    var read = P.list(byId("ramp").value, Calc.MAX_RAMP);
    var bad = read.bad || read.values.some(function (value) {
      return value > 100;
    });
    showError("ramp-error", bad ? "Use up to 36 percents from 0 to 100, with commas between them. Until then a rep counts as fully ramped from the first month." : "");
    return bad ? [] : read.values;
  }

  // Seasonality: exactly twelve weights, not all zero, or nothing.
  function readSeason() {
    var read = P.list(byId("season").value, 12);
    if (!read.bad && read.values.length === 0) {
      showError("season-error", "");
      return null;
    }
    var sum = 0;
    read.values.forEach(function (value) {
      sum += value;
    });
    var bad = read.bad || read.values.length !== 12 || sum <= 0 || read.values.some(function (value) {
      return value > Calc.MAX_WEIGHT;
    });
    showError("season-error", bad ? "Use twelve numbers, January to December, that are not all zero. Until then every month counts the same." : "");
    return bad ? null : read.values;
  }

  // The rows of one list, as month numbers and counts. A row left empty is
  // skipped. A row that is half filled or cannot be read is left out, and
  // the page says which.
  function readRows(kind) {
    var rows = [];
    var bad = [];
    state[kind].forEach(function (row, index) {
      var month = P.month(row.month);
      var count = P.number(row.count);
      if (month === null && count === null) return;
      if (month === null || isNaN(month) || count === null || isNaN(count) || count <= 0 || count > Calc.MAX_REPS) bad.push(index + 1);
      else rows.push({ month: month, count: count });
    });
    showError(
      kind + "-error",
      bad.length === 0
        ? ""
        : (bad.length === 1 ? "Row " + bad[0] + " needs" : "Rows " + bad.join(", ") + " each need") +
            " a start month, such as 2027-03, and a count above zero. Left out until then."
    );
    return rows;
  }

  // A list of months with a count for each, such as "2027-05 x 2, Jun 2027".
  // A list that cannot be read is not used at all.
  function readDated(id) {
    var read = P.rows(byId(id).value, Calc.MAX_DATED, Calc.MAX_REPS);
    showError(id + "-error", read.bad ? "Use up to 12 months with commas between, such as 2027-05 or 2027-05 x 2. Left out until then." : "");
    return read.rows;
  }

  // The teams after the first, as numbers, months and lists. A field that
  // cannot be read counts as blank, and the page names it by fixed words.
  function readExtra() {
    var problems = [];
    var teams = extra.map(function (typed, index) {
      var team = {};
      var bad = [];
      EXTRA_FIELDS.forEach(function (field) {
        var key = field[0];
        var kind = field[3];
        if (kind === "rows") {
          var rows = P.rows(typed[key], Calc.MAX_DATED, Calc.MAX_REPS);
          if (rows.bad) bad.push(field[1]);
          team[key] = rows.rows;
        } else if (kind === "ramp") {
          var list = P.list(typed[key], Calc.MAX_RAMP);
          var wrong = list.bad || list.values.some(function (value) {
            return value > 100;
          });
          if (wrong) bad.push(field[1]);
          team[key] = wrong ? [] : list.values;
        } else {
          var value = P.number(typed[key]);
          if (value !== null && (isNaN(value) || value > EXTRA_MOST[kind])) {
            bad.push(field[1]);
            value = null;
          }
          team[key] = value;
        }
      });
      if (bad.length > 0) problems.push("Team " + (index + 2) + ": " + bad.join("; ") + ".");
      return team;
    });
    showError("extra-error", problems.length === 0 ? "" : "Not read, and left out until fixed. " + problems.join(" "));
    return teams;
  }

  function readInputs() {
    var inputs = {};
    NUMBER_FIELDS.forEach(function (field) {
      inputs[field[0]] = readNumber(field[0], field[1], field[2]);
    });
    WHOLE_FIELDS.forEach(function (field) {
      inputs[field[0]] = readWhole(field[0], field[1], field[2]);
    });
    MONTH_FIELDS.forEach(function (name) {
      inputs[name] = readMonth(MONTH_IDS[name]);
    });
    inputs.ramp = readRamp();
    inputs.season = readSeason();
    inputs.team = readRows("team");
    inputs.hires = readRows("hire");
    inputs.departures = readDated("departures");
    inputs.seats = readDated("seats");
    inputs.extra = readExtra();
    return inputs;
  }

  // One input of a row, with its label.
  function rowField(id, labelText, row, key, most) {
    var wrap = make("div", "field");
    var label = make("label", "", labelText);
    label.setAttribute("for", id);
    var input = make("input");
    input.type = "text";
    input.id = id;
    input.maxLength = most === 300 ? 300 : 24;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.value = row[key];
    input.addEventListener("input", function () {
      row[key] = input.value;
      render();
    });
    wrap.appendChild(label);
    wrap.appendChild(input);
    return wrap;
  }

  // Builds the rows of one list again. Called when a row is added or taken
  // away, or the whole list is replaced, and never while typing, so the
  // cursor stays where it is.
  function buildRows(kind) {
    var box = byId(kind + "-rows");
    var words = ROW_WORDS[kind];
    empty(box);
    state[kind].forEach(function (row, index) {
      var name = words[0] + " " + (index + 1);
      var line = make("div", "row");
      line.appendChild(rowField(kind + "-month-" + index, name + " start month", row, "month"));
      line.appendChild(rowField(kind + "-count-" + index, name + " " + words[1], row, "count"));
      var remove = make("button", "button", "Remove");
      remove.type = "button";
      remove.setAttribute("aria-label", "Remove " + name.toLowerCase());
      remove.addEventListener("click", function () {
        state[kind].splice(index, 1);
        if (state[kind].length === 0) state[kind].push({ month: "", count: "" });
        buildRows(kind);
        render();
        byId("add-" + kind).focus();
      });
      line.appendChild(remove);
      box.appendChild(line);
    });
  }

  // Builds the box of every team after the first again. Called when a team
  // is added or taken away, or the whole list is replaced, and never while
  // typing.
  function buildExtra() {
    var box = byId("extra-teams");
    empty(box);
    extra.forEach(function (team, index) {
      var name = "Team " + (index + 2);
      var block = make("div", "team");
      block.appendChild(make("h4", "", name));
      var grid = make("div", "grid");
      EXTRA_FIELDS.forEach(function (field) {
        var key = field[0];
        grid.appendChild(rowField("extra-" + key + "-" + index, name + " " + field[1], team, key, field[2]));
      });
      block.appendChild(grid);
      var actions = make("div", "actions");
      var remove = make("button", "button", "Remove " + name.toLowerCase());
      remove.type = "button";
      remove.addEventListener("click", function () {
        extra.splice(index, 1);
        buildExtra();
        render();
        byId("add-extra").focus();
      });
      actions.appendChild(remove);
      block.appendChild(actions);
      box.appendChild(block);
    });
  }

  function blankTeam() {
    var team = {};
    EXTRA_FIELDS.forEach(function (field) {
      team[field[0]] = "";
    });
    return team;
  }

  function addExtra() {
    if (extra.length >= Calc.MAX_TEAMS - 1) {
      showError("extra-error", "This page takes " + Calc.MAX_TEAMS + " teams at most.");
      return;
    }
    extra.push(blankTeam());
    buildExtra();
    render();
    byId("extra-target-" + (extra.length - 1)).focus();
  }

  function addRow(kind) {
    if (state[kind].length >= Calc.MAX_ROWS) {
      showError(kind + "-error", "This list takes " + Calc.MAX_ROWS + " rows at most.");
      return;
    }
    state[kind].push({ month: "", count: "" });
    buildRows(kind);
    render();
    byId(kind + "-month-" + (state[kind].length - 1)).focus();
  }

  // Replaces the rows of a table body. Each row is a list of plain text
  // cells, and the first cell is the row's heading.
  function fillRows(id, rows) {
    var body = byId(id);
    empty(body);
    rows.forEach(function (texts) {
      var row = make("tr");
      texts.forEach(function (text, index) {
        cell(row, text, index === 0);
      });
      body.appendChild(row);
    });
  }

  // Fills a table's heading row from a fixed list of words.
  function fillHead(id, headings) {
    var head = byId(id);
    empty(head);
    headings.forEach(function (text) {
      cell(head, text, "col");
    });
  }

  // Runs the math on what the page holds and redraws everything.
  function render() {
    var inputs = readInputs();
    var result = Calc.calculate(inputs);
    lastResult = result;
    var code = currency();

    byId("months-help").textContent = result.ready
      ? "The period runs from " + F.month(result.inputs.startMonth) + " to " + F.month(result.endMonth) + "."
      : "From 1 to 36. Left blank, it is 12.";

    byId("plan-note").textContent = Report.planNote(result, code, F);
    // Which attrition is in use, said beside the fields and again in the results.
    byId("attrition-note").textContent = Report.attritionNote(result, F);
    byId("teams-note").textContent = Report.teamsNote(result, F);
    byId("verdict").textContent = Report.verdict(result, code, F);
    byId("results-body").hidden = !result.ready;
    byId("copy-box").hidden = true;
    if (!result.ready) return;

    Report.cards(result, code, F).forEach(function (card, index) {
      byId("card-" + index + "-label").textContent = card.label;
      byId("card-" + index).textContent = card.text;
    });

    Chart.draw(byId("chart"), Report.chartRows(result, code, F));
    fillRows("month-rows", Report.monthRows(result, code, F).map(function (row) {
      return row.cells;
    }));
    byId("month-note").textContent = Report.monthNote(result, F);
    byId("outside-note").textContent = Report.outsideNote(result, F);
    byId("dated-note").textContent = Report.datedNote(result, F);
    byId("attrition-use").textContent = Report.attritionNote(result, F);

    var teams = Report.teamRows(result, code, F);
    byId("teams-results").hidden = teams.length === 0;
    byId("byteam-note").textContent = Report.teamNote(result, F);
    fillHead("byteam-head", Report.TEAM_HEADINGS);
    fillRows("byteam-rows", teams.map(function (row) {
      return row.cells;
    }));
    fillRows("measure-rows", Report.measures(result, code, F).map(function (row) {
      return [row.label, row.text];
    }));

    byId("hire-note").textContent = Report.hireNote(result, code, F);
    var starts = Report.startRows(result, code, F);
    byId("start-wrap").hidden = starts.length === 0;
    fillRows("start-rows", starts.map(function (row) {
      return row.cells;
    }));
    var schedule = Report.scheduleRows(result, F);
    byId("schedule-wrap").hidden = schedule.length === 0;
    byId("schedule-note").textContent = Report.scheduleNote(result, F);
    fillRows("schedule-rows", schedule.map(function (row) {
      return [row.label, row.text];
    }));

    var options = Report.optionRows(result, code, F);
    byId("option-wrap").hidden = options.length === 0;
    fillHead("option-head", Report.OPTION_HEADINGS);
    fillRows("option-rows", options.map(function (row) {
      return row.cells;
    }));

    var costNote = Report.costNote(result, code, F);
    var costs = Report.costRows(result, code, F);
    byId("cost-results").hidden = costNote === "";
    byId("cost-note").textContent = costNote;
    byId("cost-wrap").hidden = costs.length === 0;
    fillHead("cost-head", Report.COST_HEADINGS);
    fillRows("cost-rows", costs.map(function (row) {
      return row.cells;
    }));

    var whatIf = Report.whatIfRows(result, code, F);
    byId("whatif-results").hidden = whatIf.length === 0;
    byId("whatif-note").textContent = Report.whatIfNote(result);
    var head = byId("whatif-head");
    empty(head);
    ["Measure"].concat(Report.whatIfHeadings(result, F)).forEach(function (text) {
      cell(head, text, "col");
    });
    fillRows("whatif-rows", whatIf.map(function (row) {
      return [row.label].concat(row.cells);
    }));

    var list = byId("working");
    empty(list);
    Report.working(result, code, F).forEach(function (line) {
      list.appendChild(make("li", "", line));
    });
  }

  function setStatus(id, text) {
    var status = byId(id);
    status.textContent = text;
    setTimeout(function () {
      if (status.textContent === text) status.textContent = "";
    }, 6000);
  }

  // Shows text in a read-only box to copy by hand, for when the clipboard is not available.
  function showCopyBox(text, label) {
    byId("copy-box-label").textContent = label;
    var area = byId("copy-text");
    area.value = text;
    byId("copy-box").hidden = false;
    area.focus();
    area.select();
  }

  function copyText(text, doneMessage, boxLabel) {
    function done() {
      setStatus("copy-status", doneMessage);
    }
    function fallback() {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.className = "offscreen";
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (error) {}
      document.body.removeChild(area);
      if (ok) done();
      else showCopyBox(text, boxLabel);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else fallback();
  }

  // The download is built in the browser and saved straight to the device.
  // The file name is always the fixed name above.
  function saveFile(text, type, fileName, doneMessage) {
    try {
      var blob = new Blob([text], { type: type });
      var url = URL.createObjectURL(blob);
      var link = make("a", "offscreen");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
      setStatus("copy-status", doneMessage);
    } catch (error) {
      setStatus("copy-status", "The download did not work in this browser.");
    }
  }

  // The inputs travel in the part of the address after the "#", which a
  // browser never sends to a server. The link is only built when someone
  // asks for it. The address bar is never updated while typing, so the
  // numbers stay out of browser history. Only values that were read as
  // numbers and months go in: no typed text is ever put in a link.
  function inputsLink() {
    var inputs = readInputs();
    inputs.currency = currency();
    return location.href.split("#")[0] + "#" + Share.encode(inputs);
  }

  function numberText(value) {
    return typeof value === "number" && isFinite(value) ? String(value) : "";
  }

  function listText(list) {
    return Array.isArray(list) ? list.map(numberText).join(", ") : "";
  }

  function rowTexts(rows) {
    var texts = (Array.isArray(rows) ? rows : []).map(function (row) {
      return { month: F.isoMonth(row.month), count: numberText(row.count) };
    });
    return texts.length === 0 ? [{ month: "", count: "" }] : texts;
  }

  // A list of months with a count for each, written the way the page reads it.
  function datedText(rows) {
    return (Array.isArray(rows) ? rows : []).map(function (row) {
      return F.isoMonth(row.month) + " x " + numberText(row.count);
    }).join(", ");
  }

  // The teams after the first, as the text of their fields. Every piece is
  // written out again from a number or a month number.
  function extraTexts(list) {
    return (Array.isArray(list) ? list : []).slice(0, Calc.MAX_TEAMS - 1).map(function (team) {
      var source = team || {};
      var texts = {};
      EXTRA_FIELDS.forEach(function (field) {
        var key = field[0];
        texts[key] = field[3] === "rows" ? datedText(source[key]) : field[3] === "ramp" ? listText(source[key]) : numberText(source[key]);
      });
      return texts;
    });
  }

  // Puts a set of inputs into the fields. Each value is a number, a month
  // number, a list of numbers or a currency code that has already been
  // checked, and is written out again from that.
  function applyValues(values) {
    byId("currency").value = Share.CURRENCIES.indexOf(values.currency) === -1 ? "USD" : values.currency;
    NUMBER_FIELDS.concat(WHOLE_FIELDS).forEach(function (field) {
      byId(field[0]).value = numberText(values[field[0]]);
    });
    MONTH_FIELDS.forEach(function (name) {
      byId(MONTH_IDS[name]).value = F.isoMonth(values[name]);
    });
    byId("ramp").value = listText(values.ramp);
    byId("season").value = listText(values.season);
    byId("departures").value = datedText(values.departures);
    byId("seats").value = datedText(values.seats);
    state.team = rowTexts(values.team);
    state.hire = rowTexts(values.hires);
    extra = extraTexts(values.extra);
    buildRows("team");
    buildRows("hire");
    buildExtra();
  }

  // Fills the fields from a shared link, then removes the numbers from the
  // address. A fragment that is not a well formed link is left alone and ignored.
  function readHash() {
    var values = Share.decode(location.hash);
    if (values === null) return false;
    applyValues(values);
    try {
      history.replaceState(null, "", location.href.split("#")[0]);
    } catch (error) {
      // Some browsers refuse this for local files. The tool still works.
    }
    return true;
  }

  applyValues({ ramp: RAMP_EXAMPLE });
  var opened = readHash();
  render();
  if (opened) setStatus("start-status", "Numbers loaded from the link.");

  window.addEventListener("hashchange", function () {
    if (readHash()) {
      render();
      setStatus("start-status", "Numbers loaded from the link.");
    }
  });

  ["currency", "start", "earliestHire", "planMonth", "ramp", "season", "departures", "seats"]
    .concat(
      NUMBER_FIELDS.concat(WHOLE_FIELDS).map(function (field) {
        return field[0];
      })
    )
    .forEach(function (id) {
      byId(id).addEventListener("input", render);
      byId(id).addEventListener("change", render);
    });

  byId("add-team").addEventListener("click", function () {
    addRow("team");
  });

  byId("add-hire").addEventListener("click", function () {
    addRow("hire");
  });

  byId("load-example").addEventListener("click", function () {
    applyValues(Sample.EXAMPLE);
    render();
    setStatus("start-status", "Example loaded. Every number in it is made up.");
  });

  byId("load-example-mid").addEventListener("click", function () {
    applyValues(Sample.MID_PERIOD);
    render();
    setStatus("start-status", "Mid-period example loaded. Every number in it is made up.");
  });

  byId("add-extra").addEventListener("click", addExtra);

  byId("load-example-teams").addEventListener("click", function () {
    applyValues(Sample.TEAMS);
    render();
    setStatus("start-status", "Two team example loaded. Every number in it is made up.");
  });

  byId("clear").addEventListener("click", function () {
    applyValues({ ramp: RAMP_EXAMPLE });
    render();
    setStatus("start-status", "Cleared.");
  });

  byId("copy-summary").addEventListener("click", function () {
    copyText(Report.buildSummary(lastResult, currency(), F), "Summary copied.", "Copy this summary by hand");
  });

  byId("copy-link").addEventListener("click", function () {
    copyText(inputsLink(), "Link copied. It holds the numbers you typed.", "Copy this link by hand");
  });

  byId("save-csv").addEventListener("click", function () {
    var rows = Report.buildCsvRows(lastResult, currency(), F);
    saveFile("\ufeff" + Csv.serialize(rows), "text/csv;charset=utf-8", CSV_NAME, "Saved " + CSV_NAME + ".");
  });

  byId("print").addEventListener("click", function () {
    window.print();
  });
})();
