// Writes CSV text. No dependencies. Works in the browser and in Node.
// Every cell is made safe to open in a spreadsheet before it is written.
(function (root) {
  "use strict";

  // Spreadsheet programs run a cell as a formula if it starts with one of these
  // characters. A leading apostrophe makes them treat it as plain text instead.
  // A real number cannot be a formula, so it is written as it is.
  function safeCell(value) {
    if (typeof value === "number" && isFinite(value)) return String(value);
    var text = value === null || value === undefined ? "" : String(value);
    return /^[=+\-@\t\r]/.test(text) ? "'" + text : text;
  }

  function quote(text) {
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }

  // Writes rows as CSV text. Every cell goes through safeCell.
  function serialize(rows) {
    return rows
      .map(function (row) {
        return row
          .map(function (value) {
            return quote(safeCell(value));
          })
          .join(",");
      })
      .join("\r\n");
  }

  var api = { serialize: serialize, safeCell: safeCell };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SalesCapacityCsv = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
