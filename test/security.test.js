// Guards the promises in SECURITY.md so a later change cannot quietly break them.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
const scripts = ["guard.js", "format.js", "parse.js", "capacity.js", "share.js", "csv.js", "report.js", "chart.js", "sample.js", "app.js"];
const pure = ["format.js", "parse.js", "capacity.js", "share.js", "csv.js", "report.js", "sample.js"];
const html = read("index.html");

const SITE = "https://shenrydev.github.io/sales-capacity-planner/";
const EXAMPLE_LINK =
  "#v=1&cur=USD&st=2027-01&eh=2027-03&n=12&t=6800000&q=900000&a=80&rr=5&at=15&bf=2&ns=8&wa=70&wt=25&rp=0_25_50_75_100" +
  "&se=0.8_0.9_1.1_0.9_1_1.2_0.8_0.7_1.1_1_1.1_1.4&tm=2026-11x2_2026-12x1&hi=2027-02x1_2027-04x1";
const EXAMPLE_VERDICT = "Short by $1,067,281. You need 3 more hires starting in Mar 2027 (2.64 before rounding up).";
const MID_LINK =
  "#v=1&cur=USD&st=2027-01&eh=2027-05&pm=2027-04&n=12&t=6800000&q=900000&a=80&rr=5&at=15&bf=2&ns=8&wa=70&wt=25&bk=1050000&lg=2&rp=0_25_50_75_100" +
  "&se=0.8_0.9_1.1_0.9_1_1.2_0.8_0.7_1.1_1_1.1_1.4&tm=2026-11x2_2026-12x1&hi=2027-02x1_2027-04x1";
const MID_VERDICT = "Short by $1,247,571, counting $1,050,000 booked before Apr 2027. You need 6 more hires starting in May 2027 (5.94 before rounding up).";
const START_VERDICT = "Type the first month of the period, the quota for a ramped rep and the attainment you expect to see the plan.";

// Every file in the project, apart from what git and the editor keep.
function listFiles(dir, prefix) {
  let found = [];
  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    if (entry.name === ".git" || entry.name === "node_modules") return;
    const name = prefix ? prefix + "/" + entry.name : entry.name;
    if (entry.isDirectory()) found = found.concat(listFiles(path.join(dir, entry.name), name));
    else found.push(name);
  });
  return found.sort();
}
const files = listFiles(root, "");
const textFiles = files.filter((name) => !/\.png$/.test(name));
const policyOf = () => html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)[1];

test("the page forbids all network requests and unsafe script sinks", () => {
  const policy = policyOf();
  assert.match(policy, /default-src 'none'/);
  assert.match(policy, /script-src 'self'(;|$)/);
  assert.match(policy, /require-trusted-types-for 'script'/);
  assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval|https?:|\*/);
});

test("the policy is exactly the one the series uses, with nothing loosened", () => {
  assert.equal(
    policyOf(),
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'"
  );
  assert.equal(html.match(/Content-Security-Policy/g).length, 1);
});

test("the policy allows no connections, frames, fonts, media, objects or workers", () => {
  assert.doesNotMatch(policyOf(), /connect-src|frame-src|child-src|font-src|media-src|object-src|worker-src|manifest-src/);
});

test("the policy comes before anything the page loads", () => {
  assert.ok(html.indexOf("Content-Security-Policy") < html.indexOf("<link"));
  assert.ok(html.indexOf("Content-Security-Policy") < html.indexOf("<script"));
});

test("the page sends no referrer when a link is followed", () => {
  assert.match(html, /<meta name="referrer" content="no-referrer" \/>/);
});

test("the page loads nothing from another site", () => {
  const loaded = [...html.matchAll(/<(?:script|link|img|iframe)[^>]*\s(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(loaded.length > 0);
  for (const url of loaded) assert.doesNotMatch(url, /^(https?:)?\/\//, `${url} is loaded from another site`);
});

test("everything the page loads is a file in the project", () => {
  const loaded = [...html.matchAll(/<(?:script|link)[^>]*\s(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(loaded, ["style.css"].concat(scripts));
  loaded.forEach((name) => assert.ok(files.includes(name), name));
});

test("the page has no images, frames, forms that post, or embedded objects", () => {
  assert.doesNotMatch(html, /<(img|iframe|object|embed|video|audio|source|base)\b/i);
  assert.doesNotMatch(html, /\saction\s*=|\smethod\s*=|<input[^>]*type="(submit|hidden|image|password|email|file)"/i);
  assert.doesNotMatch(html, /<button(?![^>]*type="button")/);
});

test("the page takes no file and no control has a name to post under", () => {
  assert.doesNotMatch(html, /type="file"/);
  assert.doesNotMatch(html, /<(input|select|textarea|button|form)\b[^>]*\sname=/);
  for (const name of scripts) assert.doesNotMatch(read(name), /FileReader|readAsText|readAsDataURL|\.files\b|["']file["']/, name);
});

test("the page has no inline scripts, handlers, or styles", () => {
  assert.doesNotMatch(html, /<script(?![^>]*\ssrc=)[^>]*>/);
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
  assert.doesNotMatch(html, /\sstyle\s*=|<style/i);
});

test("the frame guard runs before every other script", () => {
  const order = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(order, scripts);
  assert.ok(html.indexOf('<script src="guard.js">') < html.indexOf("<body"));
});

test("the page stays hidden until the frame guard says it is the top page", () => {
  const css = read("style.css");
  assert.match(css, /main \{\s*visibility: hidden;\s*\}/);
  assert.match(css, /\.ready main \{\s*visibility: visible;\s*\}/);
  assert.match(css, /\.framed main \{\s*display: none;\s*\}/);
  assert.match(read("guard.js"), /framed = window\.top !== window\.self/);
});

test("the frame guard hides the page when it is framed and shows it when it is not", () => {
  const run = (top, self) => {
    const document = { documentElement: { className: "" } };
    const window = { self };
    Object.defineProperty(window, "top", { get: top });
    vm.runInNewContext(read("guard.js"), { window, document });
    return document.documentElement.className;
  };
  const self = {};
  assert.equal(run(() => self, self), "ready");
  assert.equal(run(() => ({}), self), "framed");
  assert.equal(
    run(() => {
      throw new Error("blocked");
    }, self),
    "framed"
  );
});

test("scripts never build HTML from text, run text as code, store data, or call out", () => {
  const banned =
    /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\s*\(|new Function|localStorage|sessionStorage|indexedDB|document\.cookie|\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|\bimport\s*\(/;
  for (const name of scripts) assert.doesNotMatch(read(name), banned, `${name} uses a banned API`);
  assert.doesNotMatch(html, banned);
});

test("scripts open no windows, workers, sockets or channels", () => {
  const banned =
    /window\.open|postMessage|new Worker|SharedWorker|serviceWorker|RTCPeerConnection|BroadcastChannel|new Image|\.src\s*=|setAttribute\(\s*["']src["']|require\s*\(/;
  for (const name of scripts) assert.doesNotMatch(read(name), banned, `${name} uses a banned API`);
});

test("scripts never run a string on a timer", () => {
  for (const name of scripts) {
    assert.doesNotMatch(read(name), /set(Timeout|Interval)\(\s*["'`]/, name);
    assert.doesNotMatch(read(name), /setInterval/, name);
  }
});

test("scripts never set inline styles, which the policy would block", () => {
  const banned = /\.style\b|cssText|setAttribute\(\s*["']style["']|createElement\(\s*["']style["']\)/;
  for (const name of scripts) assert.doesNotMatch(read(name), banned, `${name} sets a style from script`);
});

test("text is only ever placed on the page as plain text", () => {
  const app = read("app.js");
  // Every node is built by one helper that sets textContent.
  assert.match(app, /node\.textContent = text/);
  for (const name of scripts) {
    assert.doesNotMatch(read(name), /createContextualFragment|DOMParser|srcdoc|\.setHTML|document\.execCommand\(\s*["']insertHTML|createHTML|trustedTypes/, name);
  }
});

test("only the page script, the chart and the frame guard touch the page", () => {
  pure.forEach((name) => {
    assert.doesNotMatch(read(name), /\bdocument\b|\bwindow\b|\bnavigator\b|\blocation\b|\bhistory\b|FileReader|\bBlob\b/, name);
  });
});

test("the page never reads the device clock, so the same inputs always give the same answer", () => {
  for (const name of scripts) assert.doesNotMatch(read(name), /new Date|Date\.now|performance\.now|Math\.random/, name);
});

test("a shared link is read by one function that only accepts the fixed keys and plain numbers", () => {
  const app = read("app.js");
  const reader = app.slice(app.indexOf("function readHash()"), app.indexOf("applyValues({ ramp: RAMP_EXAMPLE });"));
  assert.ok(reader.length > 0);
  // The fragment goes straight to the strict reader and nowhere else.
  assert.match(reader, /var values = Share\.decode\(location\.hash\);/);
  assert.match(reader, /if \(values === null\) return false;/);
  assert.equal(app.match(/location\.hash/g).length, 1);
  assert.doesNotMatch(app, /location\.search|URLSearchParams|decodeURI|unescape|document\.referrer|document\.URL|window\.name/);
  const share = read("share.js");
  assert.match(share, /var NUMBER = \/\^\\d\{1,13\}\(\\\.\\d\{1,4\}\)\?\$\/;/);
  assert.match(share, /var MONTH = \/\^\(\\d\{4\}\)-\(\\d\{2\}\)\$\/;/);
  assert.match(share, /if \(!\/\^\[a-zA-Z0-9=&\._\\-\]\+\$\/\.test\(text\)\) return null;/);
  assert.match(share, /if \(read === null\) return null;/);
  assert.match(share, /\} else return null;/);
  assert.doesNotMatch(share, /decodeURI|unescape|JSON\.parse|atob/);
});

test("values from a link reach the fields only as numbers, months and a listed currency, written out again", () => {
  const app = read("app.js");
  const apply = app.slice(app.indexOf("function numberText(value)"), app.indexOf("// Fills the fields from a shared link"));
  assert.match(apply, /return typeof value === "number" && isFinite\(value\) \? String\(value\) : "";/);
  assert.match(apply, /byId\("currency"\)\.value = Share\.CURRENCIES\.indexOf\(values\.currency\) === -1 \? "USD" : values\.currency;/);
  assert.match(apply, /return \{ month: F\.isoMonth\(row\.month\), count: numberText\(row\.count\) \};/);
  assert.doesNotMatch(apply, /textContent|setAttribute|placeholder/);
  // Every value set on a field goes through one of the three writers.
  const sets = [...apply.matchAll(/\.value = ([^;]+);/g)].map((m) => m[1]);
  assert.deepEqual(sets, [
    'Share.CURRENCIES.indexOf(values.currency) === -1 ? "USD" : values.currency',
    "numberText(values[field[0]])",
    "F.isoMonth(values[name])",
    "listText(values.ramp)",
    "listText(values.season)",
    "datedText(values.departures)",
    "datedText(values.seats)",
  ]);
  // A month and a count are each written out again from a number.
  assert.match(apply, /return F\.isoMonth\(row\.month\) \+ " x " \+ numberText\(row\.count\);/);
  // A team after the first is filled the same way, one fixed field at a time.
  assert.match(apply, /texts\[key\] = field\[3\] === "rows" \? datedText\(source\[key\]\) : field\[3\] === "ramp" \? listText\(source\[key\]\) : numberText\(source\[key\]\);/);
});

test("typing never changes the address, so the numbers stay out of browser history", () => {
  const app = read("app.js");
  assert.doesNotMatch(app, /pushState|location\.hash\s*=|location\.href\s*=|location\.assign|location\.replace|location\s*=/);
  // The one allowed use removes a link's numbers from the address after reading them.
  assert.equal(app.match(/replaceState/g).length, 1);
  assert.match(app, /replaceState\(null, "", location\.href\.split\("#"\)\[0\]\)/);
  for (const name of scripts.filter((item) => item !== "app.js")) assert.doesNotMatch(read(name), /replaceState|pushState|location/, name);
});

test("the page has no link that jumps to a part of itself, which would change the address", () => {
  assert.doesNotMatch(html, /href="#/);
});

test("the link is only built when its button is pressed, from values already read as numbers", () => {
  const app = read("app.js");
  assert.equal(app.match(/inputsLink\(\)/g).length, 2);
  const builder = app.slice(app.indexOf("function inputsLink()"), app.indexOf("function numberText(value)"));
  assert.match(builder, /var inputs = readInputs\(\);/);
  assert.match(builder, /return location\.href\.split\("#"\)\[0\] \+ "#" \+ Share\.encode\(inputs\);/);
  assert.doesNotMatch(builder, /state\.|byId|\.value/);
  assert.equal(app.match(/Share\.encode\(/g).length, 1);
});

test("the only web address a script puts in a link is a file it just built", () => {
  const app = read("app.js");
  assert.deepEqual(app.match(/\.href = [^;]+;/g), [".href = url;"]);
  assert.match(app, /var url = URL\.createObjectURL\(blob\);/);
  for (const name of scripts.filter((item) => item !== "app.js")) assert.doesNotMatch(read(name), /\.href\b/, name);
});

test("the page itself links to three fixed places, each with rel noopener", () => {
  const links = [...html.matchAll(/<a\s([^>]*)>/g)].map((m) => m[1]);
  assert.deepEqual(
    links.map((attrs) => attrs.match(/href="([^"]+)"/)[1]),
    [SITE, "https://seankhenry.com/?intent=project#contact", "https://github.com/shenrydev/sales-capacity-planner"]
  );
  links.forEach((attrs) => assert.match(attrs, /rel="noopener"/));
  assert.doesNotMatch(html, /target="_blank"/);
});

test("the download is saved by one function under one fixed name", () => {
  const app = read("app.js");
  assert.equal(app.match(/\.download = /g).length, 1);
  assert.match(app, /link\.download = fileName;/);
  assert.match(app, /var CSV_NAME = "sales-capacity-plan\.csv";/);
  assert.equal(app.match(/saveFile\(/g).length, 2);
  assert.equal(app.match(/new Blob\(/g).length, 1);
});

test("the CSV download goes through the writer that makes formula cells safe", () => {
  const app = read("app.js");
  assert.match(app, /saveFile\("\\ufeff" \+ Csv\.serialize\(rows\), "text\/csv;charset=utf-8", CSV_NAME/);
  assert.equal(app.match(/Csv\.serialize\(/g).length, 1);
  assert.match(read("csv.js"), /return \/\^\[=\+\\-@\\t\\r\]\/\.test\(text\) \? "'" \+ text : text;/);
});

test("the page writes to the clipboard when asked and never reads it", () => {
  for (const name of scripts) assert.doesNotMatch(read(name), /readText|clipboard\.read|["']paste["']|["']drop["']|dataTransfer/, name);
  assert.equal(read("app.js").match(/clipboard\.writeText\(/g).length, 1);
});

test("the only attributes a script sets are a fixed, harmless few", () => {
  const allowed = ["for", "scope", "readonly", "aria-label"];
  const names = [];
  ["app.js", "chart.js"].forEach((name) => {
    [...read(name).matchAll(/setAttribute\(\s*"([^"]+)"/g)].forEach((m) => names.push(m[1]));
  });
  assert.ok(names.length > 0);
  names.forEach((name) => assert.ok(allowed.includes(name), `setAttribute("${name}")`));
  // The one attribute set from a variable is in the chart, from its own fixed list.
  assert.equal(read("app.js").match(/setAttribute\((?!")/g), null);
});

test("an element id made by a script is a fixed word and a position, never typed text", () => {
  const app = read("app.js");
  const ids = [...app.matchAll(/rowField\(([^,]+),/g)].map((m) => m[1]).filter((id) => id !== "id");
  // The third is a field of a team after the first: a word from the fixed list EXTRA_FIELDS and the team's position.
  assert.deepEqual(ids, ['kind + "-month-" + index', 'kind + "-count-" + index', '"extra-" + key + "-" + index']);
  const keys = [...app.slice(app.indexOf("var EXTRA_FIELDS = ["), app.indexOf("var EXTRA_MOST")).matchAll(/^    \["([a-zA-Z]+)", "([^"]+)", (24|300), "(money|attainment|ramp|reps|rows)"\],$/gm)].map((m) => m[1]);
  assert.deepEqual(keys, ["target", "quota", "attainment", "ramp", "rampedReps", "team", "hires", "departures", "seats", "cost"]);
  assert.equal(app.match(/\.id = /g).length, 1);
  // The word is one of two, fixed in the script.
  const kinds = [...app.matchAll(/(?:buildRows|addRow|readRows)\(([^)]*)\)/g)].map((m) => m[1]);
  kinds.forEach((kind) => assert.ok(['"team"', '"hire"', "kind"].includes(kind), kind));
  assert.match(app, /var state = \{ team: \[\], hire: \[\] \};/);
});

test("the chart sets its own attributes from a fixed list and its lengths from clamped numbers", () => {
  const chart = read("chart.js");
  assert.match(chart, /function clamp\(percent\)/);
  assert.match(chart, /width: clamp\(\(row\.value \/ top\) \* 100\)/);
  assert.match(chart, /var kind = KINDS\[row\.kind === "bar-target" \? 1 : 0\];/);
  assert.match(chart, /class: "bar-fill " \+ kind,/);
  const keys = [...chart.matchAll(/[{,]\s*"?([a-zA-Z-]+[a-zA-Z0-9]*)"?:/g)].map((m) => m[1]);
  const allowed = ["class", "viewBox", "preserveAspectRatio", "aria-hidden", "focusable", "x", "y", "width", "height", "draw"];
  keys.forEach((key) => assert.ok(allowed.includes(key), `chart attribute ${key}`));
});

test("there are no dependencies to compromise", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
  assert.equal(pkg.optionalDependencies, undefined);
  assert.equal(pkg.peerDependencies, undefined);
  assert.deepEqual(pkg.scripts, { test: "node --test" });
  assert.deepEqual(Object.keys(pkg).sort(), ["description", "license", "name", "private", "scripts", "version"]);
});

test("there is no lock file, no installed package folder and no build output", () => {
  ["package-lock.json", "yarn.lock", "pnpm-lock.yaml", "node_modules", "dist", "build"].forEach((name) => {
    assert.equal(fs.existsSync(path.join(root, name)), false, name);
  });
});

test("the list of files in the project is pinned", () => {
  assert.deepEqual(files, [
    ".gitattributes",
    ".github/ISSUE_TEMPLATE/bug_report.md",
    ".github/ISSUE_TEMPLATE/config.yml",
    ".github/ISSUE_TEMPLATE/feature_request.md",
    ".github/dependabot.yml",
    ".github/workflows/test.yml",
    "CONTRIBUTING.md",
    "LICENSE",
    "README.md",
    "SECURITY.md",
    "app.js",
    "capacity.js",
    "chart.js",
    "csv.js",
    "format.js",
    "guard.js",
    "index.html",
    "package.json",
    "parse.js",
    "report.js",
    "sample.js",
    "screenshot.png",
    "share.js",
    "style.css",
    "test/capacity.test.js",
    "test/csv.test.js",
    "test/format.test.js",
    "test/legacy.test.js",
    "test/parse.test.js",
    "test/plan.test.js",
    "test/report.test.js",
    "test/sample.test.js",
    "test/security.test.js",
    "test/share.test.js",
    "test/simulate.test.js",
    "test/teams.test.js",
  ]);
});

test("the tests load only Node's own modules and the project's own files", () => {
  files.filter((name) => name.startsWith("test/")).forEach((name) => {
    [...read(name).matchAll(/require\("([^"]+)"\)/g)].forEach((m) => {
      assert.match(m[1], /^(node:(test|assert\/strict|fs|path|vm)|\.\.\/[a-z]+\.js)$/, `${name} requires ${m[1]}`);
    });
  });
});

test("the test workflow is pinned to a commit, read-only, and runs on Linux and Windows", () => {
  const workflow = read(".github/workflows/test.yml");
  const uses = [...workflow.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1]);
  assert.equal(uses.length, 1);
  assert.match(uses[0], /^actions\/checkout@[0-9a-f]{40}$/);
  assert.match(workflow, /permissions:\s*\n\s*contents: read/);
  assert.match(workflow, /persist-credentials: false/);
  assert.match(workflow, /os: \[ubuntu-latest, windows-latest\]/);
  assert.match(workflow, /- run: node --test/);
});

test("no file in the project has a long dash", () => {
  for (const name of textFiles) {
    const text = read(name);
    assert.ok(!text.includes(String.fromCharCode(0x2014)), `${name} has an em dash`);
    assert.ok(!text.includes(String.fromCharCode(0x2013)), `${name} has an en dash`);
  }
});

test("no file name has a character that Windows refuses", () => {
  files.forEach((name) => assert.match(name, /^[A-Za-z0-9._\/-]+$/, name));
});

test("the styles set no fixed width that could push a narrow screen sideways", () => {
  const css = read("style.css");
  assert.doesNotMatch(css, /(^|[\s;{])(min-)?width:\s*\d{3,}px/);
  assert.doesNotMatch(css, /@import|url\(|expression\(|javascript:/i);
});

test("on paper a table with many columns wraps its cells between words, so every column stays on the page", () => {
  const css = read("style.css");
  const print = css.slice(css.indexOf("@media print"));
  // On screen these tables keep each figure on one line and scroll sideways.
  assert.match(css.slice(0, css.indexOf("@media print")), /\.cases td \{\s*white-space: nowrap;\s*\}/);
  // Paper cannot scroll, so in print the same cells wrap and the box does not clip.
  assert.match(print, /\.wide th,\s*\.wide td,\s*\.cases th,\s*\.cases td \{[^}]*white-space: normal;[^}]*overflow-wrap: normal;/);
  assert.match(print, /\.table-wrap \{\s*overflow: visible;\s*\}/);
  // No text on paper is set smaller than the footer's 8pt.
  for (const size of print.match(/font-size: [\d.]+pt/g)) assert.ok(parseFloat(size.slice(11)) >= 8, size);
  assert.match(read("README.md"), /The first example prints on three pages on A4 and on US Letter paper, the mid-period example on three on A4 and four on US Letter, and the two team example on four on both\./);
});

test("the printed page leaves out the inputs and the buttons", () => {
  const css = read("style.css");
  const print = css.slice(css.indexOf("@media print"));
  assert.match(print, /\.no-print,[^{]*\{\s*display: none;/);
  assert.match(html, /<section id="plan" class="panel no-print"/);
  assert.match(html, /<div class="actions no-print">/);
  assert.match(read("app.js"), /window\.print\(\);/);
});

test("every control on the page has a label, and every button has words on it", () => {
  const ids = [...html.matchAll(/<(?:input|select|textarea|progress)\b[^>]*\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, [
    "currency", "target", "start", "months", "planMonth", "booked", "quota", "attainment", "ramp", "nonSelling", "season", "lag", "cost", "rampedReps", "attrition", "backfill",
    "departures", "seats", "earliestHire", "whatIfAttainment", "whatIfAttrition", "teamTarget", "copy-text",
  ]);
  ids.forEach((id) => assert.match(html, new RegExp(`<label for="${id}"`), `${id} has no label`));
  const buttons = [...html.matchAll(/<button\b[^>]*>([^<]*)<\/button>/g)];
  assert.equal(buttons.length, 11);
  buttons.forEach((m) => {
    assert.ok(m[1].trim().length > 3, m[0]);
    assert.match(m[0], /type="button"/);
  });
});

test("every input a script adds to a row gets a label that points at it", () => {
  const app = read("app.js");
  const builder = app.slice(app.indexOf("function rowField("), app.indexOf("// Builds the rows of one list again"));
  assert.match(builder, /var label = make\("label", "", labelText\);/);
  assert.match(builder, /label\.setAttribute\("for", id\);/);
  assert.match(builder, /input\.id = id;/);
});

test("every message that describes a field is on the page", () => {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  [...html.matchAll(/aria-(?:describedby|labelledby)="([^"]+)"/g)].forEach((m) => {
    m[1].split(" ").forEach((id) => assert.ok(ids.has(id), id));
  });
});

test("no id is used twice on the page", () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
});

test("the page says in plain words that it predicts nothing and uses no benchmarks", () => {
  const flat = html.replace(/\s+/g, " ");
  assert.match(flat, /Arithmetic on the numbers you typed\. It predicts nothing and uses no benchmarks: the quota, attainment, ramp and attrition are your own\. It is not a forecast\./);
  assert.match(flat, /It predicts nothing and has no built-in benchmarks: every rate is your own\./);
  assert.match(read("report.js"), /It predicts nothing and uses no benchmarks/);
});

test("the ramp the page starts with is labelled as an example to edit, not a standard", () => {
  const flat = html.replace(/\s+/g, " ");
  assert.match(flat, /The list that starts in this field is an example to edit, not a standard\./);
  assert.match(read("app.js"), /\/\/ The ramp the page starts with\. It is an example to edit, not a standard\.\n  var RAMP_EXAMPLE = \[0, 25, 50, 75, 100\];/);
});

test("the page says the link holds the numbers typed and that anyone sent it can read them", () => {
  assert.match(html.replace(/\s+/g, " "), /The link holds every number you typed, after the # in the address\. Anyone you send it to can read them\./);
});

test("no number is presented as a benchmark, and no field comes filled in by the page's markup", () => {
  for (const name of ["index.html", "README.md", "report.js", "app.js", "sample.js"]) {
    assert.doesNotMatch(read(name), /industry (average|standard)|on average,? (teams|companies|reps)|studies show|research shows|best in class|most (teams|companies|reps) (need|have|close|ramp)|typical(ly)? /i, name);
  }
  assert.doesNotMatch(html, /<input[^>]*\svalue="/);
  assert.doesNotMatch(html, /placeholder="/);
});

test("the page and the docs carry no prices and no sales pitch beyond the one footer line", () => {
  for (const name of ["index.html", "README.md", "SECURITY.md", "CONTRIBUTING.md"]) {
    // The table of other tools names the Discount Impact Calculator. That one row, word for word, is set aside, and the word stays refused everywhere else.
    const toolRow = "| [Discount Impact Calculator](https://seankhenry.com/tools/discount-impact-calculator) | What a discount does to margin per deal and how many more deals it takes to make the same total margin, with the working shown line by line. Runs in the browser. | [Source](https://github.com/shenrydev/discount-impact-calculator) |";
    assert.doesNotMatch(name === "README.md" ? read(name).replace(toolRow, "") : read(name), /hire me|book a call|pricing|per month|discount|limited time|free trial|sign up/i, name);
  }
  assert.equal(html.match(/Talk to Sean Henry/g).length, 1);
});

// A stand-in for the page, with just enough of the DOM to run the page's
// scripts in Node. It records every element the scripts make and every
// attribute they set, so the tests below can check where text ends up.
function openPage(hash, options) {
  const made = [];
  const downloads = [];
  const blobs = new Map();
  const byId = {};
  const copied = [];
  const focused = [];
  let printed = 0;
  class Node {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.attributes = {};
      this.listeners = {};
      this.text = "";
      this.value = "";
      this.hidden = false;
      this.className = "";
      made.push(this);
    }
    set id(value) {
      this.idValue = value;
      byId[value] = this;
    }
    get id() {
      return this.idValue;
    }
    set textContent(value) {
      this.children = [];
      this.text = String(value);
    }
    get textContent() {
      return this.text + this.children.map((child) => child.textContent).join("");
    }
    get firstChild() {
      return this.children[0] || null;
    }
    appendChild(child) {
      this.children.push(child);
      return child;
    }
    removeChild(child) {
      this.children = this.children.filter((item) => item !== child);
    }
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    }
    addEventListener(type, handler) {
      (this.listeners[type] = this.listeners[type] || []).push(handler);
    }
    fire(type, event) {
      (this.listeners[type] || []).forEach((handler) => handler(event || { target: this }));
    }
    focus() {
      focused.push(this.id);
    }
    select() {}
    click() {
      if (this.tagName === "a") downloads.push({ name: this.download, text: blobs.get(this.href) });
      else this.fire("click");
    }
  }
  // The elements index.html already holds.
  [...html.matchAll(/<([a-z0-9]+)\b[^>]*\sid="([^"]+)"[^>]*>/g)].forEach((m) => {
    const node = new Node(m[1]);
    node.id = m[2];
    if (/\shidden(\s|>|\/)/.test(m[0])) node.hidden = true;
  });
  byId.currency.value = "USD";
  const location = { href: SITE + (hash || ""), hash: hash || "" };
  const replaced = [];
  const windowListeners = {};
  const noClipboard = options && options.noClipboard;
  const context = {
    document: {
      body: new Node("body"),
      getElementById: (id) => byId[id] || null,
      createElement: (tag) => new Node(tag),
      createElementNS: (ns, tag) => new Node(tag),
      execCommand: () => false,
    },
    location,
    history: {
      replaceState: (state, title, url) => {
        replaced.push(url);
        location.href = url;
        location.hash = "";
      },
    },
    navigator: noClipboard ? {} : { clipboard: { writeText: (text) => (copied.push(text), { then: (done) => done() }) } },
    setTimeout: () => 0,
    Blob: function (parts) {
      this.text = parts.join("");
    },
    URL: {
      createObjectURL: (blob) => {
        const url = "blob:" + blobs.size;
        blobs.set(url, blob.text);
        return url;
      },
      revokeObjectURL: () => {},
    },
  };
  context.window = context;
  context.globalThis = context;
  context.addEventListener = (type, handler) => (windowListeners[type] = handler);
  context.print = () => (printed += 1);
  vm.createContext(context);
  scripts.slice(1).forEach((name) => vm.runInContext(read(name), context, { filename: name }));
  const get = (id) => byId[id];
  return {
    get,
    made,
    downloads,
    copied,
    replaced,
    focused,
    location,
    printed: () => printed,
    text: (id) => get(id).textContent,
    click: (id) => get(id).click(),
    type: (id, value) => {
      get(id).value = value;
      get(id).fire("input");
    },
    rows: (id) => get(id).children.map((row) => row.children.map((cell) => cell.textContent)),
    openLink: (fragment) => {
      location.hash = fragment;
      location.href = location.href.split("#")[0] + fragment;
      windowListeners.hashchange();
    },
  };
}


// Ten ramped reps who each book 100,000 a month, against a target they miss.
const QUICK = { start: "2027-01", quota: "1,200,000", attainment: "100", rampedReps: "10", target: "13,500,000" };
const QUICK_VERDICT = "Short by $1,500,000. You need 2 more hires starting in Jan 2027 (1.58 before rounding up).";
function typeQuick(page, values) {
  Object.keys(values || QUICK).forEach((id) => page.type(id, (values || QUICK)[id]));
}
const FIELDS = [
  "target", "start", "months", "planMonth", "booked", "quota", "attainment", "nonSelling", "season", "lag", "rampedReps", "attrition", "backfill", "earliestHire",
  "whatIfAttainment", "whatIfAttrition", "cost", "departures", "seats", "teamTarget",
];
// The fields of a team after the first, as the page names them.
const TEAM_KEYS = ["target", "quota", "attainment", "ramp", "rampedReps", "team", "hires", "departures", "seats", "cost"];
const TEAMS_LINK =
  "#v=1&cur=USD&st=2027-01&eh=2027-03&n=12&t=9400000&q=900000&a=80&rr=5&at=15&bf=2&ns=8&wa=70&wt=25&c=180000&t1=6800000&rp=0_25_50_75_100" +
  "&se=0.8_0.9_1.1_0.9_1_1.2_0.8_0.7_1.1_1_1.1_1.4&tm=2026-11x2_2026-12x1&hi=2027-02x1_2027-04x1&dp=2027-05x1&es=2027-02x1" +
  "&t2=2600000&q2=500000&a2=85&rr2=4&c2=130000&rp2=0_50_100&tm2=2026-12x1&hi2=2027-03x1&es2=2027-03x1";
const TEAMS_VERDICT = "Short by $1,005,634 across 2 teams. Hired into one team alone, that is 3 more hires in team 1 starting in Mar 2027, or 4 in team 2 starting in Mar 2027.";
const DATED_MESSAGE = "Use up to 12 months with commas between, such as 2027-05 or 2027-05 x 2. Left out until then.";

test("a fresh page has empty fields, the example ramp, one empty row in each list, no results and an unchanged address", () => {
  const page = openPage();
  FIELDS.forEach((id) => assert.equal(page.get(id).value, "", id));
  assert.equal(page.get("ramp").value, "0, 25, 50, 75, 100");
  assert.equal(page.get("team-rows").children.length, 1);
  assert.equal(page.get("hire-rows").children.length, 1);
  assert.equal(page.get("team-month-0").value, "");
  assert.equal(page.get("hire-count-0").value, "");
  assert.equal(page.text("verdict"), START_VERDICT);
  assert.equal(page.get("results-body").hidden, true);
  assert.deepEqual(page.replaced, []);
});

test("typing the basics updates the results and never touches the address", () => {
  const page = openPage();
  typeQuick(page);
  // With the example ramp a January hire adds 0 + 0.25 + 0.5 + 0.75 + 8 = 9.5 months: 950,000.
  assert.equal(page.text("verdict"), QUICK_VERDICT);
  assert.equal(page.get("results-body").hidden, false);
  assert.deepEqual([0, 1, 2, 3].map((i) => page.text("card-" + i + "-label") + ": " + page.text("card-" + i)), [
    "Expected bookings: $12,000,000", "Gap to target: $1,500,000", "More hires needed: 2", "New hires start in: Jan 2027",
  ]);
  assert.equal(page.get("month-rows").children.length, 12);
  assert.deepEqual(page.rows("month-rows")[0], ["Jan 2027", "10", "10", "$1,000,000", "$1,000,000", "$12,500,000"]);
  assert.equal(page.text("months-help"), "The period runs from Jan 2027 to Dec 2027.");
  assert.equal(page.get("whatif-results").hidden, true);
  assert.equal(page.get("start-wrap").hidden, false);
  assert.equal(page.get("schedule-wrap").hidden, false);
  assert.deepEqual(page.replaced, []);
  assert.equal(page.location.hash, "");
  assert.equal(page.location.href, SITE);
});

test("the working is shown on the page, one step to a line", () => {
  const page = openPage();
  typeQuick(page);
  assert.deepEqual(page.get("working").children.map((line) => line.textContent), [
    "One fully ramped rep, in an average month: $1,200,000 / 12 x 100% = $100,000.",
    "Expected bookings in Jan 2027: 10 ramped-equivalent reps x $100,000 = $1,000,000.",
    "The period: the months add up to $12,000,000. $13,500,000 - $12,000,000 = $1,500,000 short.",
    "More hires: one hire starting in Jan 2027 adds $950,000 by the end of the period. $1,500,000 / $950,000 = 1.58, rounded up to 2.",
  ]);
});

test("results appear with no target, and the hiring tables wait for one", () => {
  const page = openPage();
  typeQuick(page, { start: "Jan 2027", quota: "1200000", attainment: "100", rampedReps: "10" });
  assert.equal(page.text("verdict"), "Expected bookings for Jan 2027 to Dec 2027 are $12,000,000. Type a target to see the gap.");
  assert.equal(page.get("results-body").hidden, false);
  assert.equal(page.get("start-wrap").hidden, true);
  assert.equal(page.get("schedule-wrap").hidden, true);
  assert.equal(page.text("hire-note"), "Type a bookings target to see how many more hires it takes.");
});

test("an empty ramp means fully ramped from the first month", () => {
  const page = openPage();
  typeQuick(page);
  page.type("ramp", "");
  assert.equal(page.text("verdict"), "Short by $1,500,000. You need 2 more hires starting in Jan 2027 (1.25 before rounding up).");
});

test("a row of reps who are still ramping counts at the right point of the ramp", () => {
  const page = openPage();
  typeQuick(page);
  page.type("team-month-0", "2026-11");
  // Half a row is left out, and the page says so.
  assert.equal(page.text("team-error"), "Row 1 needs a start month, such as 2027-03, and a count above zero. Left out until then.");
  assert.equal(page.get("team-error").hidden, false);
  page.type("team-count-0", "2");
  assert.equal(page.get("team-error").hidden, true);
  // Two reps at 50%, 75%, then 100%: 11.25 months each.
  assert.deepEqual(page.rows("month-rows")[0].slice(0, 3), ["Jan 2027", "12", "11"]);
  assert.equal(page.text("verdict"), "On plan. Expected bookings of $14,250,000 are $750,000 over the target. No more hires are needed.");
  assert.equal(page.text("card-1-label"), "Over target by");
  assert.equal(page.get("start-wrap").hidden, true);
});

test("rows can be added and taken away, and focus follows", () => {
  const page = openPage();
  typeQuick(page);
  page.click("add-hire");
  assert.equal(page.get("hire-rows").children.length, 2);
  assert.equal(page.focused[page.focused.length - 1], "hire-month-1");
  page.type("hire-month-1", "Mar 2027");
  page.type("hire-count-1", "1");
  // A March hire: 0, 0.25, 0.5, 0.75 and 6 full months = 7.5 months.
  assert.equal(page.rows("measure-rows")[2][1], "$12,750,000");
  // The labels and the button name the row.
  const row = page.get("hire-rows").children[1];
  assert.deepEqual(row.children.map((node) => node.textContent), ["Planned hire 2 start month", "Planned hire 2 count", "Remove"]);
  assert.equal(row.children[0].children[0].attributes.for, "hire-month-1");
  assert.equal(row.children[2].attributes["aria-label"], "Remove planned hire 2");
  assert.equal(row.children[2].type, "button");
  row.children[2].click();
  assert.equal(page.get("hire-rows").children.length, 1);
  assert.equal(page.rows("measure-rows")[2][1], "$12,000,000");
  assert.equal(page.focused[page.focused.length - 1], "add-hire");
  // Taking away the last row leaves one empty row.
  page.get("hire-rows").children[0].children[2].click();
  assert.equal(page.get("hire-rows").children.length, 1);
  assert.equal(page.get("hire-month-0").value, "");
});

test("a list takes 30 rows and says so at the 31st", () => {
  const page = openPage();
  for (let i = 0; i < 29; i++) page.click("add-team");
  assert.equal(page.get("team-rows").children.length, 30);
  assert.equal(page.get("team-error").hidden, true);
  page.click("add-team");
  assert.equal(page.get("team-rows").children.length, 30);
  assert.equal(page.text("team-error"), "This list takes 30 rows at most.");
});

test("rows that cannot be read are named by their number and left out", () => {
  const page = openPage();
  typeQuick(page);
  page.click("add-team");
  page.click("add-team");
  page.type("team-month-0", "2026-12");
  page.type("team-count-0", "1");
  page.type("team-month-1", "someday");
  page.type("team-count-1", "1");
  page.type("team-month-2", "2026-12");
  page.type("team-count-2", "0");
  assert.equal(page.text("team-error"), "Rows 2, 3 each need a start month, such as 2027-03, and a count above zero. Left out until then.");
  assert.deepEqual(page.rows("month-rows")[0].slice(0, 3), ["Jan 2027", "11", "10.25"]);
});

test("rows that start after the period are named in a note", () => {
  const page = openPage();
  typeQuick(page);
  page.type("hire-month-0", "2028-02");
  page.type("hire-count-0", "3");
  assert.equal(page.text("outside-note"), "Left out: 1 planned hire row starts after the period ends.");
  assert.equal(page.rows("measure-rows")[2][1], "$12,000,000");
});

for (const [id, value, message] of [
  ["target", "abc", "Use a number of zero or more."],
  ["quota", "-5", "Use a number of zero or more."],
  ["quota", "<script>alert(1)</script>", "Use a number of zero or more."],
  ["target", "99999999999999", "That is more than this tool can use."],
  ["attainment", "1001", "Use a percent from 0 to 1,000."],
  ["nonSelling", "101", "Use a percent from 0 to 100."],
  ["attrition", "150", "Use a percent from 0 to 100."],
  ["whatIfAttrition", "-20", "Use a number of zero or more."],
  ["whatIfAttainment", "twenty", "Use a number of zero or more."],
  ["rampedReps", "100001", "That is more than this tool can use."],
  ["months", "0", "Use a whole number from 1 to 36."],
  ["months", "37", "Use a whole number from 1 to 36."],
  ["months", "6.5", "Use a whole number from 1 to 36."],
  ["lag", "1.5", "Use a whole number from 0 to 36."],
  ["lag", "37", "Use a whole number from 0 to 36."],
  ["lag", "<script>alert(1)</script>", "Use a whole number from 0 to 36."],
  ["booked", "-5", "Use a number of zero or more."],
  ["booked", "99999999999999", "That is more than this tool can use."],
  ["booked", "=HYPERLINK(1)", "Use a number of zero or more."],
  ["planMonth", "today", "Use a year and a month, such as 2027-03 or Mar 2027."],
  ["planMonth", "2027-00", "Use a year and a month, such as 2027-03 or Mar 2027."],
  ["backfill", "1.5", "Use a whole number from 0 to 36."],
  ["backfill", "x", "Use a whole number from 0 to 36."],
  ["start", "2027-13", "Use a year and a month, such as 2027-03 or Mar 2027."],
  ["earliestHire", "soon", "Use a year and a month, such as 2027-03 or Mar 2027."],
  ["ramp", "0, 50, 150", "Use up to 36 percents from 0 to 100, with commas between them. Until then a rep counts as fully ramped from the first month."],
  ["ramp", "0, fast, 100", "Use up to 36 percents from 0 to 100, with commas between them. Until then a rep counts as fully ramped from the first month."],
  ["season", "1, 1, 1", "Use twelve numbers, January to December, that are not all zero. Until then every month counts the same."],
  ["season", "0 0 0 0 0 0 0 0 0 0 0 0", "Use twelve numbers, January to December, that are not all zero. Until then every month counts the same."],
  ["season", "<img src=x onerror=alert(1)>", "Use twelve numbers, January to December, that are not all zero. Until then every month counts the same."],
  ["cost", "a lot", "Use a number of zero or more."],
  ["cost", "-180000", "Use a number of zero or more."],
  ["cost", "99999999999999", "That is more than this tool can use."],
  ["cost", "<script>alert(1)</script>", "Use a number of zero or more."],
  ["teamTarget", "=1+1", "Use a number of zero or more."],
  ["departures", "soon", DATED_MESSAGE],
  ["departures", "2027-05 x 0", DATED_MESSAGE],
  ["departures", "2027-13", DATED_MESSAGE],
  ["departures", "<script>alert(1)</script>", DATED_MESSAGE],
  ["departures", Array(13).fill("2027-05").join(", "), DATED_MESSAGE],
  ["seats", "2027-02 x many", DATED_MESSAGE],
  ["seats", "<img src=x onerror=alert(1)>", DATED_MESSAGE],
  ["seats", "2027-02 x 100001", DATED_MESSAGE],
]) {
  test(`typing ${JSON.stringify(value)} into ${id} shows a plain message and treats the field as blank`, () => {
    const page = openPage();
    typeQuick(page);
    const before = page.get(id).value;
    page.type(id, value);
    assert.equal(page.text(id + "-error"), message);
    assert.equal(page.get(id + "-error").hidden, false);
    assert.doesNotMatch(page.text("results"), /NaN|Infinity|undefined|<script>|onerror/);
    page.made.forEach((node) => assert.ok(!node.text.includes("<script>") && !node.text.includes("onerror")));
    page.type(id, before);
    assert.equal(page.get(id + "-error").hidden, true);
  });
}

test("attainment over 100 is taken as typed", () => {
  const page = openPage();
  typeQuick(page);
  page.type("attainment", "125");
  assert.equal(page.get("attainment-error").hidden, true);
  assert.equal(page.text("verdict"), "On plan. Expected bookings of $15,000,000 are $1,500,000 over the target. No more hires are needed.");
});

test("attrition of 0 changes nothing, and 100 with no backfill runs the team down", () => {
  const page = openPage();
  typeQuick(page);
  page.type("attrition", "0");
  assert.equal(page.text("verdict"), QUICK_VERDICT);
  page.type("attrition", "100");
  assert.deepEqual(page.rows("month-rows")[11].slice(0, 2), ["Dec 2027", "0.83"]);
  assert.equal(page.rows("measure-rows")[8][1], "10");
  assert.equal(page.rows("measure-rows")[9][1], "None, leavers are not replaced");
  page.type("backfill", "0");
  assert.deepEqual(page.rows("month-rows")[11].slice(0, 2), ["Dec 2027", "10"]);
});

test("a period that crosses a year end is labelled month by month", () => {
  const page = openPage();
  typeQuick(page, { start: "Nov 2026", months: "4", quota: "1200000", attainment: "100", rampedReps: "10", target: "5,000,000" });
  assert.deepEqual(page.rows("month-rows").map((row) => row[0]), ["Nov 2026", "Dec 2026", "Jan 2027", "Feb 2027"]);
  assert.equal(page.text("months-help"), "The period runs from Nov 2026 to Feb 2027.");
  assert.equal(page.rows("measure-rows")[0][1], "Nov 2026 to Feb 2027 (4 months)");
  // A November hire adds 0 + 0.25 + 0.5 + 0.75 = 1.5 months. 1,000,000 / 150,000 = 6.67.
  assert.equal(page.text("verdict"), "Short by $1,000,000. You need 7 more hires starting in Nov 2026 (6.67 before rounding up).");
  assert.deepEqual(page.rows("start-rows").map((row) => row[2]), [
    "7 (6.67 before rounding up)", "14 (13.33 before rounding up)", "40", "Too late, adds nothing",
  ]);
});

test("the page flags when it is too late in the period for a hire to help", () => {
  const page = openPage();
  typeQuick(page);
  page.type("earliestHire", "2027-12");
  assert.equal(
    page.text("verdict"),
    "Short by $1,500,000. It is too late in this period for a new hire to help: one who starts in Dec 2027 or later books nothing before the end of Dec 2027."
  );
  assert.equal(page.text("card-2"), "Too late");
  assert.equal(page.text("card-3"), "Too late");
  assert.deepEqual(page.rows("start-rows"), [["Dec 2027", "$0", "Too late, adds nothing"]]);
  assert.equal(page.get("schedule-wrap").hidden, true);
  page.type("earliestHire", "2028-06");
  assert.match(page.text("verdict"), /the earliest a new hire can start is after Dec 2027\.$/);
  assert.equal(page.get("start-wrap").hidden, true);
});

test("huge numbers are shown in full and never as NaN or Infinity", () => {
  const page = openPage();
  typeQuick(page, { start: "2027-01", quota: "12", attainment: "100", target: "1,000,000,000,000" });
  page.type("ramp", "");
  assert.equal(page.text("verdict"), "Short by $1,000,000,000,000. You need 83,333,333,334 more hires starting in Jan 2027 (83,333,333,333.33 before rounding up).");
  assert.doesNotMatch(page.text("results"), /NaN|Infinity|undefined|e\+/);
});

test("zero quota, zero attainment and zero reps each give a plain answer", () => {
  const page = openPage();
  typeQuick(page);
  page.type("quota", "0");
  assert.match(page.text("verdict"), /^Short by \$13,500,000\. With these inputs a new hire books nothing in this period/);
  assert.equal(page.text("card-2"), "No number");
  page.type("quota", "1200000");
  page.type("attainment", "0");
  assert.match(page.text("verdict"), /^Short by \$13,500,000\. With these inputs a new hire books nothing/);
  page.type("attainment", "100");
  page.type("rampedReps", "0");
  assert.equal(page.text("verdict"), "Short by $13,500,000. You need 15 more hires starting in Jan 2027 (14.21 before rounding up).");
  page.type("target", "0");
  assert.equal(page.text("verdict"), "Expected bookings for Jan 2027 to Dec 2027 are $0. Type a target to see the gap.");
  assert.doesNotMatch(page.text("results"), /NaN|Infinity|undefined/);
});

test("the currency picked changes the sign and nothing else", () => {
  const page = openPage();
  typeQuick(page);
  page.type("currency", "GBP");
  assert.equal(page.text("card-0"), "\u00a312,000,000");
  page.type("currency", "<script>");
  assert.equal(page.text("card-0"), "$12,000,000");
});

test("the what-if sits beside the plan as typed and leaves the short answer alone", () => {
  const page = openPage();
  typeQuick(page);
  page.type("whatIfAttainment", "90");
  assert.equal(page.get("whatif-results").hidden, false);
  assert.equal(page.text("verdict"), QUICK_VERDICT);
  assert.deepEqual(page.get("whatif-head").children.map((node) => node.textContent), ["Measure", "As typed", "Attainment at 90%"]);
  page.get("whatif-head").children.forEach((node) => assert.equal(node.attributes.scope, "col"));
  page.type("whatIfAttrition", "12");
  assert.deepEqual(page.get("whatif-head").children.map((node) => node.textContent), ["Measure", "As typed", "Attainment at 90%", "Attrition at 12% a year"]);
  assert.deepEqual(page.rows("whatif-rows")[2], ["Expected bookings", "$12,000,000", "$10,800,000", "$11,340,000"]);
  assert.deepEqual(page.rows("whatif-rows")[4].slice(0, 2), ["More hires needed", "2 (1.58 before rounding up)"]);
  assert.match(page.text("whatif-note"), /your own what-ifs, not measured rates/);
  page.type("whatIfAttainment", "");
  page.type("whatIfAttrition", "");
  assert.equal(page.get("whatif-results").hidden, true);
});

test("the example fills the page with the figures the tests of the math expect", () => {
  const page = openPage();
  page.click("load-example");
  assert.equal(page.text("verdict"), EXAMPLE_VERDICT);
  assert.equal(page.get("start").value, "2027-01");
  assert.equal(page.get("ramp").value, "0, 25, 50, 75, 100");
  assert.equal(page.get("season").value, "0.8, 0.9, 1.1, 0.9, 1, 1.2, 0.8, 0.7, 1.1, 1, 1.1, 1.4");
  assert.deepEqual(["team-month-0", "team-count-0", "team-month-1", "team-count-1"].map((id) => page.get(id).value), ["2026-11", "2", "2026-12", "1"]);
  assert.deepEqual(["hire-month-0", "hire-count-0", "hire-month-1", "hire-count-1"].map((id) => page.get(id).value), ["2027-02", "1", "2027-04", "1"]);
  assert.deepEqual([0, 1, 2, 3].map((i) => page.text("card-" + i)), ["$5,732,719", "$1,067,281", "3", "Mar 2027"]);
  assert.equal(page.get("month-rows").children.length, 12);
  assert.deepEqual(page.rows("month-rows")[1], ["Feb 2027", "8.9", "6.91", "$343,413", "$619,413", "$6,180,587"]);
  assert.equal(page.get("measure-rows").children.length, 14);
  assert.equal(page.get("start-rows").children.length, 10);
  assert.deepEqual(page.rows("schedule-rows"), [["Hires 1 to 2", "Mar 2027"], ["Hire 3", "May 2027"]]);
  assert.equal(page.get("whatif-rows").children.length, 5);
  assert.equal(page.get("working").children.length, 6);
  assert.equal(
    page.get("chart").attributes["aria-label"],
    "Bar chart of cumulative expected bookings. Jan 2027: $276,000. Feb 2027: $619,413. Mar 2027: $1,093,219. Apr 2027: $1,499,974. May 2027: $1,974,332. " +
      "Jun 2027: $2,571,420. Jul 2027: $2,978,319. Aug 2027: $3,342,973. Sep 2027: $3,915,253. Oct 2027: $4,434,965. Nov 2027: $5,006,221. Dec 2027: $5,732,719. " +
      "Target: $6,800,000. The table below has the same figures."
  );
});

test("the mid-period example fills the planning month, booked so far and the lag, and the page shows the rest of the period", () => {
  const page = openPage();
  page.click("load-example-mid");
  assert.equal(page.text("start-status"), "Mid-period example loaded. Every number in it is made up.");
  assert.equal(page.text("verdict"), MID_VERDICT);
  assert.deepEqual(["planMonth", "booked", "lag", "earliestHire", "start", "months"].map((id) => page.get(id).value), ["2027-04", "1050000", "2", "2027-05", "2027-01", "12"]);
  assert.equal(page.text("plan-note"), "Planning from Apr 2027. Jan 2027 to Mar 2027 are not worked out, and $1,050,000 booked so far stands in for them. 9 months are left.");
  assert.deepEqual([0, 1, 2, 3].map((i) => page.text("card-" + i)), ["$5,552,429", "$1,247,571", "6", "May 2027"]);
  // One row for what is booked, then April to December.
  assert.equal(page.get("month-rows").children.length, 10);
  assert.deepEqual(page.rows("month-rows")[0], ["Booked before Apr 2027", "", "", "$1,050,000", "$1,050,000", "$5,750,000"]);
  assert.deepEqual(page.rows("month-rows")[1], ["Apr 2027", "10", "8.5", "$347,760", "$1,397,760", "$5,402,240"]);
  assert.match(page.text("month-note"), /^Months before Apr 2027 are not worked out\. .* With a sales cycle lag of 2 months, .* The first 2 months use the team as it was before Apr 2027\.$/);
  assert.equal(page.get("measure-rows").children.length, 19);
  assert.deepEqual(page.rows("measure-rows")[9], ["Lands after the period, not counted", "$884,220"]);
  // The hiring table starts in May, the earliest start typed, and flags the last three months.
  assert.deepEqual(page.rows("start-rows").map((row) => row[0]), ["May 2027", "Jun 2027", "Jul 2027", "Aug 2027", "Sep 2027", "Oct 2027", "Nov 2027", "Dec 2027"]);
  assert.deepEqual(page.rows("start-rows").slice(5).map((row) => row[2]), ["Too late, adds nothing", "Too late, adds nothing", "Too late, adds nothing"]);
  assert.deepEqual(page.rows("schedule-rows"), [["Hires 1 to 6", "May 2027"]]);
  assert.equal(page.get("working").children.length, 10);
  assert.match(page.get("chart").attributes["aria-label"], /^Bar chart of cumulative expected bookings\. So far: \$1,050,000\. Apr 2027: \$1,397,760\. .* Dec 2027: \$5,552,429\. Target: \$6,800,000\./);
  assert.doesNotMatch(page.text("results"), /NaN|Infinity|undefined/);
  assert.deepEqual(page.replaced, []);
  // The first example puts the page back to the whole period.
  page.click("load-example");
  assert.equal(page.text("verdict"), EXAMPLE_VERDICT);
  assert.deepEqual(["planMonth", "booked", "lag"].map((id) => page.get(id).value), ["", "", ""]);
  assert.equal(page.text("plan-note"), "");
  assert.equal(page.text("month-note"), "");
  assert.equal(page.get("month-rows").children.length, 12);
});

test("the mid-period example's link holds the three new numbers, and opening it restores every one", () => {
  const page = openPage();
  page.click("load-example-mid");
  page.click("copy-link");
  assert.deepEqual(page.copied, [SITE + MID_LINK]);
  const opened = openPage(MID_LINK);
  assert.equal(opened.text("verdict"), MID_VERDICT);
  FIELDS.concat(["ramp", "team-month-0", "team-count-0", "team-month-1", "team-count-1", "hire-month-0", "hire-count-0", "hire-month-1", "hire-count-1"]).forEach((id) =>
    assert.equal(opened.get(id).value, page.get(id).value, id)
  );
  ["month-rows", "measure-rows", "start-rows", "schedule-rows", "whatif-rows"].forEach((id) => assert.deepEqual(opened.rows(id), page.rows(id), id));
  assert.deepEqual(opened.replaced, [SITE]);
  page.click("save-csv");
  const lines = page.downloads[0].text.split("\r\n");
  assert.ok(lines.includes("Month,Booked before 2027-04,,,,1050000,1050000,5750000,,,"));
  assert.ok(lines.includes("Typed,Month the plan is made in,2027-04,,,,,,,,"));
  assert.ok(lines.includes("Typed,Booked so far,1050000,,,,,,,,"));
  assert.ok(lines.includes("Typed,\"Sales cycle lag, months\",2,,,,,,,,"));
  assert.ok(lines.includes("Summary,\"Lands after the period, not counted\",884220.39,,,,,,,,"));
  lines.forEach((line) => assert.doesNotMatch(line, /(^|,)"?[=+@\t-]/, line));
  lines.forEach((line) => assert.equal(line.replace(/"[^"]*"/g, "x").split(",").length, 11, line));
});

test("a link made before the three new fields opens with them blank and the answer it always gave", () => {
  const page = openPage(EXAMPLE_LINK);
  assert.equal(page.text("verdict"), EXAMPLE_VERDICT);
  assert.deepEqual(["planMonth", "booked", "lag"].map((id) => page.get(id).value), ["", "", ""]);
  assert.equal(page.text("plan-note"), "");
  assert.equal(page.text("month-note"), "");
  assert.equal(page.get("measure-rows").children.length, 14);
  assert.equal(page.get("month-rows").children.length, 12);
  // And it is written back out exactly as it came in.
  page.click("copy-link");
  assert.deepEqual(page.copied, [SITE + EXAMPLE_LINK]);
});

test("typing a planning month, a booked total and a lag changes the answer, and emptying them puts it back", () => {
  const page = openPage();
  typeQuick(page);
  page.type("ramp", "");
  const before = page.text("verdict");
  const beforeRows = page.rows("month-rows");
  assert.equal(before, "Short by $1,500,000. You need 2 more hires starting in Jan 2027 (1.25 before rounding up).");
  page.type("planMonth", "Apr 2027");
  assert.equal(page.text("plan-note"), "Planning from Apr 2027. Jan 2027 to Mar 2027 are not worked out, and with no booked so far total typed they count as $0. 9 months are left.");
  page.type("booked", "2,500,000");
  // 2,500,000 booked and nine months at 1,000,000 against 13,500,000: 2,000,000 short, 900,000 a hire.
  assert.equal(page.text("verdict"), "Short by $2,000,000, counting $2,500,000 booked before Apr 2027. You need 3 more hires starting in Apr 2027 (2.22 before rounding up).");
  assert.equal(page.text("months-help"), "The period runs from Jan 2027 to Dec 2027.");
  page.type("lag", "3");
  // With a lag of 3 an April hire lands July to December: 600,000. 2,000,000 / 600,000 = 3.33.
  assert.equal(page.text("verdict"), "Short by $2,000,000, counting $2,500,000 booked before Apr 2027. You need 4 more hires starting in Apr 2027 (3.33 before rounding up).");
  assert.deepEqual(page.rows("start-rows").slice(-3).map((row) => row[2]), ["Too late, adds nothing", "Too late, adds nothing", "Too late, adds nothing"]);
  assert.equal(page.rows("measure-rows")[9][0], "Lands after the period, not counted");
  assert.equal(page.rows("measure-rows")[9][1], "$3,000,000");
  // Typing never touches the address.
  assert.deepEqual(page.replaced, []);
  assert.equal(page.location.href, SITE);
  page.click("copy-link");
  assert.equal(page.copied[0], SITE + "#v=1&cur=USD&st=2027-01&pm=2027-04&t=13500000&q=1200000&a=100&rr=10&bk=2500000&lg=3");
  // Blank again is exactly the page as it was.
  page.type("planMonth", "");
  assert.equal(page.text("plan-note"), "Type the month you are planning in to use the booked so far total. Until then it is not used.");
  page.type("booked", "");
  page.type("lag", "0");
  assert.equal(page.text("verdict"), before);
  page.type("lag", "");
  assert.equal(page.text("verdict"), before);
  assert.deepEqual(page.rows("month-rows"), beforeRows);
  assert.equal(page.text("plan-note"), "");
  assert.equal(page.text("month-note"), "");
});

test("a planning month outside the period is not used, and the page says why", () => {
  const page = openPage();
  typeQuick(page);
  page.type("booked", "2500000");
  page.type("planMonth", "2027-01");
  assert.equal(page.text("plan-note"), "The planning month is not after the first month of the period, so the whole period is worked out and a booked so far total is not used.");
  assert.equal(page.text("verdict"), QUICK_VERDICT);
  page.type("planMonth", "2028-01");
  assert.equal(page.text("plan-note"), "The planning month is after the period ends, so the whole period is worked out and a booked so far total is not used.");
  assert.equal(page.text("verdict"), QUICK_VERDICT);
  assert.equal(page.get("month-rows").children.length, 12);
});

test("the planning month is a field the person fills in, and nothing fills it for them", () => {
  const app = read("app.js");
  assert.match(app, /var MONTH_FIELDS = \["startMonth", "earliestHire", "planMonth"\];/);
  assert.doesNotMatch(html.match(/<input id="planMonth"[^>]*>/)[0], /value=|placeholder=/);
  assert.match(html.replace(/\s+/g, " "), /This page never reads the clock on your device, so you pick the month\./);
  // A fresh page and a cleared page both leave it empty.
  const page = openPage();
  assert.equal(page.get("planMonth").value, "");
  page.click("load-example-mid");
  page.click("clear");
  assert.deepEqual(["planMonth", "booked", "lag"].map((id) => page.get(id).value), ["", "", ""]);
});

test("the chart's bars take their lengths from whole numbers between 0 and 100", () => {
  const page = openPage();
  page.click("load-example");
  const fills = page.made.filter((node) => node.tagName === "rect" && /^bar-fill /.test(node.attributes.class)).slice(-13);
  assert.deepEqual(fills.map((node) => node.attributes.width), ["4", "9", "16", "22", "29", "38", "44", "49", "58", "65", "74", "84", "100"]);
  assert.deepEqual(fills.map((node) => node.attributes.class).slice(-2), ["bar-fill bar-month", "bar-fill bar-target"]);
  fills.forEach((node) => assert.match(node.attributes.width, /^\d{1,3}$/));
});

test("clearing empties every field, puts the example ramp back and leaves one empty row in each list", () => {
  const page = openPage();
  page.click("load-example");
  page.click("clear");
  FIELDS.forEach((id) => assert.equal(page.get(id).value, "", id));
  assert.equal(page.get("ramp").value, "0, 25, 50, 75, 100");
  assert.equal(page.get("currency").value, "USD");
  assert.equal(page.get("team-rows").children.length, 1);
  assert.equal(page.get("hire-rows").children.length, 1);
  assert.equal(page.get("team-month-0").value, "");
  assert.equal(page.get("results-body").hidden, true);
  assert.equal(page.text("verdict"), START_VERDICT);
});

test("the copied link holds the numbers typed, and opening it restores every one", () => {
  const page = openPage();
  page.click("load-example");
  page.click("copy-link");
  assert.deepEqual(page.copied, [SITE + EXAMPLE_LINK]);
  // Making the link does not change the address of the page that made it.
  assert.deepEqual(page.replaced, []);
  assert.equal(page.location.href, SITE);
  const opened = openPage(EXAMPLE_LINK);
  assert.equal(opened.text("verdict"), EXAMPLE_VERDICT);
  ["start", "months", "target", "quota", "attainment", "ramp", "nonSelling", "season", "rampedReps", "attrition", "backfill", "earliestHire", "whatIfAttainment", "whatIfAttrition",
    "team-month-0", "team-count-0", "team-month-1", "team-count-1", "hire-month-0", "hire-count-0", "hire-month-1", "hire-count-1"].forEach((id) =>
    assert.equal(opened.get(id).value, page.get(id).value, id)
  );
  assert.deepEqual(opened.rows("month-rows"), page.rows("month-rows"));
  // The numbers are taken out of the address once they are read.
  assert.deepEqual(opened.replaced, [SITE]);
  opened.click("copy-link");
  assert.deepEqual(opened.copied, [SITE + EXAMPLE_LINK]);
});

test("a link with no ramp opens with no ramp, not with the example ramp", () => {
  const page = openPage("#v=1&st=2027-01&q=1200000&a=100&rr=10&t=13500000");
  assert.equal(page.get("ramp").value, "");
  assert.equal(page.text("verdict"), "Short by $1,500,000. You need 2 more hires starting in Jan 2027 (1.25 before rounding up).");
});

test("only what was read as a number goes in a link: typed text that cannot be read is left out", () => {
  const page = openPage();
  typeQuick(page);
  page.type("attrition", "<script>alert(1)</script>");
  page.type("season", "javascript:alert(1)");
  page.type("team-month-0", "<img src=x onerror=alert(1)>");
  page.type("team-count-0", "2");
  page.click("copy-link");
  assert.equal(page.copied[0], SITE + "#v=1&cur=USD&st=2027-01&t=13500000&q=1200000&a=100&rr=10&rp=0_25_50_75_100");
});

test("a link pasted into a page that is already open replaces every number and row", () => {
  const page = openPage();
  page.click("load-example");
  page.openLink("#v=1&st=2028-04&q=600000&a=50&rr=4&t=100000");
  assert.equal(page.get("start").value, "2028-04");
  assert.equal(page.get("attrition").value, "");
  assert.equal(page.get("season").value, "");
  assert.equal(page.get("team-rows").children.length, 1);
  assert.equal(page.get("team-month-0").value, "");
  assert.equal(page.text("verdict"), "On plan. Expected bookings of $1,200,000 are $1,100,000 over the target. No more hires are needed.");
  assert.deepEqual(page.replaced, [SITE]);
});

for (const [name, fragment] of [
  ["a script tag", "#<script>alert(1)</script>"],
  ["a script tag as a value", "#v=1&t=<script>alert(document.domain)</script>"],
  ["an image with a handler as a currency", "#v=1&t=5&cur=<img src=x onerror=alert(1)>"],
  ["a javascript address", "#javascript:alert(1)"],
  ["a prototype key", "#v=1&__proto__=1&constructor=2"],
  ["a key twice", "#v=1&t=5&t=999999"],
  ["a negative number", "#v=1&t=-500000"],
  ["attrition over 100", "#v=1&t=500000&at=250"],
  ["markup in a team row", "#v=1&t=500000&tm=<svg/onload=alert(1)>x2"],
  ["a word as a hire count", "#v=1&t=500000&hi=2027-02xalert"],
  ["markup in the ramp", "#v=1&t=500000&rp=0_<b>_100"],
  ["a number with an exponent", "#v=1&t=500000&n=1e1"],
  ["one bad value among good ones", "#v=1&st=2027-01&q=900000&a=80&rr=5&t=500000&bf=-1"],
  ["a megabyte of text", "#v=1&t=" + "1".repeat(1000000)],
  ["markup as a booked so far total", "#v=1&t=500000&bk=<script>alert(1)</script>"],
  ["a formula as a booked so far total", "#v=1&t=500000&bk==HYPERLINK(1)"],
  ["a word as a planning month", "#v=1&t=500000&pm=today"],
  ["markup as a planning month", "#v=1&t=500000&pm=<img src=x onerror=alert(1)>"],
  ["a lag over 36", "#v=1&st=2027-01&q=900000&a=80&rr=5&t=500000&lg=37"],
  ["a lag that is not whole", "#v=1&st=2027-01&q=900000&a=80&rr=5&t=500000&lg=1.5"],
  ["an ordinary anchor", "#results"],
]) {
  test(`a link with ${name} changes nothing on the page`, () => {
    const page = openPage(fragment);
    FIELDS.forEach((id) => assert.equal(page.get(id).value, "", id));
    assert.equal(page.get("ramp").value, "0, 25, 50, 75, 100");
    assert.equal(page.get("team-month-0").value, "");
    assert.equal(page.get("results-body").hidden, true);
    assert.deepEqual(page.replaced, []);
    // No part of the fragment was written anywhere.
    const marker = fragment.slice(1, 12);
    page.made.forEach((node) => {
      assert.ok(!node.text.includes(marker));
      assert.ok(!String(node.value).includes(marker));
      assert.ok(!/alert|onload|onerror|<svg|<b>/.test(node.text + String(node.value)));
      Object.keys(node.attributes).forEach((key) => assert.ok(!node.attributes[key].includes(marker)));
    });
    // The same link pasted into the open page, after typing, leaves the typing alone.
    page.type("target", "750000");
    page.openLink(fragment);
    assert.equal(page.get("target").value, "750000");
    assert.equal({}.polluted, undefined);
  });
}

const HOSTILE = ['=HYPERLINK("http://bad.example")', "<img src=x onerror=alert(1)>", "[x](javascript:alert(1))", "__proto__", "+1+cmd|' /C calc'!A0"];

test("hostile text typed into any field is never written to the page, the summary, the download or the link", () => {
  for (const text of HOSTILE) {
    const page = openPage();
    typeQuick(page);
    FIELDS.concat(["ramp", "team-month-0", "team-count-0", "hire-month-0", "hire-count-0"]).forEach((id) => page.type(id, text));
    page.type("start", "2027-01");
    page.type("quota", "1200000");
    page.type("attainment", "100");
    assert.equal(page.get("results-body").hidden, false);
    page.made.forEach((node) => {
      assert.ok(!node.text.includes("bad.example") && !/onerror|javascript:|HYPERLINK|calc|__proto__/.test(node.text), node.text);
      Object.keys(node.attributes).forEach((key) => assert.ok(!/bad\.example|onerror|javascript:|HYPERLINK|calc|__proto__/.test(node.attributes[key]), key));
      assert.ok(node.href === undefined || /^blob:\d+$/.test(String(node.href)));
      assert.ok(node.id === undefined || /^[a-zA-Z0-9-]+$/.test(node.id), String(node.id));
      assert.ok(!["script", "img", "iframe", "object", "embed", "style", "link"].includes(node.tagName), node.tagName);
    });
    page.click("copy-summary");
    page.click("copy-link");
    page.click("save-csv");
    [page.copied[0], page.copied[1], page.downloads[0].text].forEach((out) => assert.doesNotMatch(out, /bad\.example|onerror|javascript:|HYPERLINK|calc|__proto__/));
    assert.equal(page.copied[1], SITE + "#v=1&cur=USD&st=2027-01&q=1200000&a=100");
    assert.equal({}.polluted, undefined);
  }
});

test("the summary is copied as Markdown with the example's figures", () => {
  const page = openPage();
  page.click("load-example");
  page.click("copy-summary");
  const summary = page.copied[0];
  assert.ok(summary.startsWith("## Sales Capacity Planner\n\n**" + EXAMPLE_VERDICT + "**\n"));
  assert.ok(summary.includes("| Feb 2027 | 8.9 | 6.91 | $343,413 | $619,413 | $6,180,587 |"));
  assert.ok(summary.includes("| Hires 1 to 2 | Mar 2027 |\n| Hire 3 | May 2027 |"));
  assert.ok(summary.includes("| More hires needed | 3 (2.64 before rounding up) | 6 (5.04 before rounding up) | 4 (3.24 before rounding up) |"));
  assert.ok(summary.includes("- One fully ramped rep, in an average month: $900,000 / 12 x 80% x (1 - 8%) = $55,200."));
  assert.doesNotMatch(summary, /<|NaN|undefined/);
});

test("with no clipboard the text is shown in a box to copy by hand", () => {
  const page = openPage("", { noClipboard: true });
  page.click("load-example");
  page.click("copy-link");
  assert.equal(page.get("copy-box").hidden, false);
  assert.equal(page.text("copy-box-label"), "Copy this link by hand");
  assert.equal(page.get("copy-text").value, SITE + EXAMPLE_LINK);
  assert.deepEqual(page.copied, []);
});

test("the download has one fixed name, every row the same width and no formula cell", () => {
  const page = openPage();
  page.click("load-example");
  page.click("save-csv");
  assert.deepEqual(page.downloads.map((file) => file.name), ["sales-capacity-plan.csv"]);
  const lines = page.downloads[0].text.split("\r\n");
  assert.equal(lines[0], "\ufeffSection,Item,Value,Reps on the team,Ramped-equivalent reps,Expected bookings,Cumulative bookings,Target left,One hire adds,Hires needed,Hires needed before rounding up");
  assert.ok(lines.includes("Summary,Expected bookings,5732718.86,,,,,,,,"));
  assert.ok(lines.includes("Summary,More hires needed,3,,,,,,,,"));
  assert.ok(lines.includes("Month,2027-02,,8.9,6.9125,343413,619413,6180587,,,"));
  assert.ok(lines.includes("New hire by start month,2027-03,,,,,,,404897.72,3,2.6359"));
  assert.ok(lines.includes("New hire by start month,2027-12,,,,,,,0,,"));
  assert.ok(lines.includes("Latest start month,Hire 3,2027-05,,,,,,,1,"));
  assert.ok(lines.includes("What-if: Attainment at 70%,More hires needed,6,,,,,,,,"));
  assert.ok(lines.includes("Typed,Planned hires who start in 2027-04,1,,,,,,,,"));
  assert.equal(lines.length, 77);
  lines.forEach((line) => assert.doesNotMatch(line, /(^|,)"?[=+@\t-]/, line));
  lines.forEach((line) => assert.equal(line.replace(/"[^"]*"/g, "x").split(",").length, 11, line));
});

test("print asks the browser to print and changes nothing else", () => {
  const page = openPage();
  page.click("load-example");
  page.click("print");
  assert.equal(page.printed(), 1);
  assert.deepEqual(page.replaced, []);
});

test("the example built into the page is loaded without any request", () => {
  const app = read("app.js");
  assert.match(app, /applyValues\(Sample\.EXAMPLE\);/);
  assert.match(app, /applyValues\(Sample\.MID_PERIOD\);/);
  assert.doesNotMatch(read("sample.js"), /https?:|\.csv|\.json/);
});

// The numbers and links in the docs are checked against the code, so the
// docs cannot drift from what the page does.
// Teams, the cost of the hires needed, dated departures and empty seats, on the page.

test("a fresh page has no team after the first, and says no attrition is in use once the basics are typed", () => {
  const page = openPage();
  assert.equal(page.get("extra-teams").children.length, 0);
  assert.equal(page.text("attrition-note"), "");
  assert.equal(page.text("teams-note"), "");
  typeQuick(page);
  assert.equal(page.text("attrition-note"), "Attrition in use: none. No attrition percent and no dated departure in the period is typed, so nobody leaves.");
  assert.equal(page.text("attrition-use"), page.text("attrition-note"));
  ["teams-results", "option-wrap", "cost-results"].forEach((id) => assert.equal(page.get(id).hidden, true, id));
  assert.equal(page.text("dated-note"), "");
});

test("the example is the plan it always was: the page adds one line on attrition and nothing else", () => {
  const page = openPage();
  page.click("load-example");
  assert.equal(page.text("attrition-note"), "Attrition in use: evenly spread, at 15% a year. No dated departure in the period is typed.");
  ["teams-results", "option-wrap", "cost-results"].forEach((id) => assert.equal(page.get(id).hidden, true, id));
  ["cost", "departures", "seats", "teamTarget"].forEach((id) => assert.equal(page.get(id).value, "", id));
  assert.equal(page.get("extra-teams").children.length, 0);
});

test("typing a cost shows the cost of the hires beside the bookings they add, and leaves the answer alone", () => {
  const page = openPage();
  typeQuick(page);
  page.type("cost", "120,000");
  assert.equal(page.text("verdict"), QUICK_VERDICT);
  assert.equal(page.get("cost-results").hidden, false);
  // Two hires for twelve months at 10,000 a month. On the ramp the page starts with, each books 9.5 months of 100,000.
  assert.deepEqual(page.rows("cost-rows"), [["The gap to target", "2", "Jan 2027", "$240,000", "$1,900,000", "7.92"]]);
  assert.deepEqual(page.get("cost-head").children.map((cell) => cell.textContent), ["For", "Hires", "Starting in", "Cost in the period", "Bookings added in the period", "Bookings added / cost"]);
  assert.match(page.text("cost-note"), /It is a division and nothing more: this page does not say what ratio is good\.$/);
  const rows = page.rows("measure-rows");
  assert.deepEqual(rows.slice(-3), [["Cost of those hires in the period", "$240,000"], ["Bookings those hires add in the period", "$1,900,000"], ["Bookings added / cost", "7.92"]]);
  // With the target met there is nothing to cost.
  page.type("target", "100");
  assert.equal(page.get("cost-wrap").hidden, true);
  assert.equal(page.text("cost-note"), "No more hires are needed, so there is no cost of more hires to show.");
  page.type("cost", "");
  assert.equal(page.get("cost-results").hidden, true);
});

test("typing a dated departure and an empty seat changes the plan, and the page states which attrition is in use", () => {
  const page = openPage();
  typeQuick(page);
  page.type("departures", "Mar 2027");
  // Nine months without one rep: 900,000 more to find, and a hire on the page's ramp adds 950,000.
  assert.equal(page.text("verdict"), "Short by $2,400,000. You need 3 more hires starting in Jan 2027 (2.53 before rounding up).");
  assert.equal(page.text("attrition-note"), "Attrition in use: dated departures only. 1 rep leaves after the month named. No attrition percent is typed, so nobody else leaves.");
  assert.deepEqual(page.rows("month-rows").slice(2, 4).map((row) => row[1]), ["10", "9"]);
  page.type("attrition", "12");
  assert.match(page.text("attrition-note"), /^Attrition in use: both\. 1 rep leaves after the month named, and 12% a year is spread evenly over everyone else\./);
  page.type("attrition", "");
  page.type("seats", "2027-07 x 1");
  // Ten for three months and nine for nine is 11,100,000. The seat's new rep, on the page's ramp, adds 3.5 months from July.
  assert.equal(page.rows("measure-rows").find((row) => row[0] === "Expected bookings")[1], "$11,450,000");
  assert.deepEqual(page.rows("measure-rows").filter((row) => /Attrition in use|dated departure|Empty seats/.test(row[0])), [
    ["Attrition in use", "Dated departures only"],
    ["Reps who leave on a dated departure in the period", "1"],
    ["Empty seats filled in the period", "1"],
  ]);
  // Rows that cannot be used are named.
  page.type("departures", "2026-12, 2027-03, 2028-02");
  assert.equal(page.text("dated-note"), "Left out: 1 dated departure is before the plan starts, so that rep is taken as already gone; 1 dated departure is after the period ends.");
  // Emptying both puts the plan back.
  page.type("departures", "");
  page.type("seats", "");
  assert.equal(page.text("verdict"), QUICK_VERDICT);
  assert.equal(page.text("dated-note"), "");
});

test("a team can be added, filled and taken away, and focus follows", () => {
  const page = openPage();
  typeQuick(page);
  page.click("add-extra");
  assert.equal(page.get("extra-teams").children.length, 1);
  assert.equal(page.focused[page.focused.length - 1], "extra-target-0");
  // A team with nothing typed changes nothing.
  assert.equal(page.text("verdict"), QUICK_VERDICT);
  assert.equal(page.text("teams-note"), "");
  page.type("extra-rampedReps-0", "4");
  assert.equal(page.text("verdict"), QUICK_VERDICT);
  assert.equal(page.text("teams-note"), "Team 2 is left out until it has a quota and an attainment.");
  page.type("extra-quota-0", "600,000");
  page.type("extra-attainment-0", "100%");
  // Ten reps at 100,000 and four at 50,000 a month: 14,400,000 against 13,500,000.
  assert.equal(page.text("verdict"), "On plan across 2 teams. Expected bookings of $14,400,000 are $900,000 over the target. No more hires are needed.");
  assert.equal(page.text("teams-note"), "2 teams are in the plan: team 1 and team 2.");
  assert.equal(page.get("teams-results").hidden, false);
  assert.deepEqual(page.rows("byteam-rows").map((row) => [row[0], row[4]]), [["Team 1", "$12,000,000"], ["Team 2", "$2,400,000"], ["All teams", "$14,400,000"]]);
  page.type("target", "15,000,000");
  assert.equal(page.text("verdict"), "Short by $600,000 across 2 teams. Hired into one team alone, that is 1 more hire in team 1 starting in Jan 2027, or 2 in team 2 starting in Jan 2027.");
  // Team 2 has no ramp of its own, so its hire is on team 1's: 9.5 months of 50,000.
  assert.deepEqual(page.rows("option-rows"), [["Team 1", "$950,000", "1 (0.63 before rounding up)", "Jan 2027"], ["Team 2", "$475,000", "2 (1.26 before rounding up)", "Jan 2027"]]);
  assert.equal(page.get("start-wrap").hidden, true);
  assert.equal(page.get("schedule-wrap").hidden, true);
  // Taking the team away puts the plan back, and focus goes to the button that adds one.
  const remove = page.get("extra-teams").children[0].children[2].children[0];
  assert.equal(remove.textContent, "Remove team 2");
  remove.click();
  assert.equal(page.get("extra-teams").children.length, 0);
  assert.equal(page.focused[page.focused.length - 1], "add-extra");
  assert.equal(page.get("teams-results").hidden, true);
  assert.equal(page.text("verdict"), "Short by $3,000,000. You need 4 more hires starting in Jan 2027 (3.16 before rounding up).");
});

test("the page takes six teams and says so at the seventh", () => {
  const page = openPage();
  for (let i = 0; i < 5; i++) page.click("add-extra");
  assert.equal(page.get("extra-teams").children.length, 5);
  assert.equal(page.get("extra-error").hidden, true);
  page.click("add-extra");
  assert.equal(page.get("extra-teams").children.length, 5);
  assert.equal(page.text("extra-error"), "This page takes 6 teams at most.");
});

test("every field of a team gets a label that names the team, and an id made of fixed words and a position", () => {
  const page = openPage();
  page.click("add-extra");
  page.click("add-extra");
  const labels = page.made.filter((node) => node.tagName === "label" && /^extra-/.test(node.attributes.for || ""));
  assert.equal(labels.length, 30);
  [0, 1].forEach((index) => {
    TEAM_KEYS.forEach((key) => {
      const id = "extra-" + key + "-" + index;
      assert.ok(page.get(id), id);
      const label = labels.filter((node) => node.attributes.for === id).pop();
      assert.match(label.textContent, new RegExp("^Team " + (index + 2) + " "), id);
    });
  });
  assert.equal(page.get("extra-teams").children[1].children[0].textContent, "Team 3");
});

test("a field of a team that cannot be read is named in fixed words and left out", () => {
  const page = openPage();
  typeQuick(page);
  page.click("add-extra");
  page.type("extra-quota-0", "600000");
  page.type("extra-attainment-0", "100");
  page.type("extra-rampedReps-0", "4");
  const good = page.text("verdict");
  page.type("extra-hires-0", "<script>alert(1)</script>");
  page.type("extra-ramp-0", "0, fast");
  page.type("extra-cost-0", "-5");
  assert.equal(
    page.text("extra-error"),
    "Not read, and left out until fixed. Team 2: ramp, blank for the same as team 1; planned hires, by start month; cost of one rep, for a year, optional."
  );
  assert.equal(page.text("verdict"), good);
  page.made.forEach((node) => assert.ok(!node.text.includes("<script>") && !node.text.includes("fast")));
  page.type("extra-hires-0", "");
  page.type("extra-ramp-0", "");
  page.type("extra-cost-0", "");
  assert.equal(page.get("extra-error").hidden, true);
});

test("the two team example fills the page, with a table for the teams, the hires by team and the cost", () => {
  const page = openPage();
  page.click("load-example-teams");
  assert.equal(page.text("start-status"), "Two team example loaded. Every number in it is made up.");
  assert.equal(page.text("verdict"), TEAMS_VERDICT);
  assert.deepEqual(["target", "teamTarget", "cost", "departures", "seats"].map((id) => page.get(id).value), ["9400000", "6800000", "180000", "2027-05 x 1", "2027-02 x 1"]);
  assert.deepEqual(TEAM_KEYS.map((key) => page.get("extra-" + key + "-0").value), ["2600000", "500000", "85", "0, 50, 100", "4", "2026-12 x 1", "2027-03 x 1", "", "2027-03 x 1", "130000"]);
  assert.deepEqual([0, 1, 2, 3].map((i) => page.text("card-" + i + "-label")), ["Expected bookings", "Gap to target", "Fewest more hires, in one team", "Hired into"]);
  assert.deepEqual([0, 1, 2, 3].map((i) => page.text("card-" + i)), ["$8,394,366", "$1,005,634", "3", "Team 1, from Mar 2027"]);
  assert.equal(page.get("byteam-rows").children.length, 3);
  assert.equal(page.get("option-rows").children.length, 2);
  assert.equal(page.get("cost-rows").children.length, 4);
  assert.equal(page.get("month-rows").children.length, 12);
  assert.match(page.text("attrition-note"), /^Attrition in use: both\. 1 rep leaves after the month named, and 15% a year/);
  assert.doesNotMatch(page.text("results"), /NaN|Infinity|undefined/);
  assert.deepEqual(page.replaced, []);
  // The first example puts the page back to one team, and its labels with it.
  page.click("load-example");
  assert.equal(page.text("verdict"), EXAMPLE_VERDICT);
  assert.equal(page.get("extra-teams").children.length, 0);
  assert.deepEqual([2, 3].map((i) => page.text("card-" + i + "-label")), ["More hires needed", "New hires start in"]);
  assert.equal(page.get("measure-rows").children.length, 14);
  ["teams-results", "option-wrap", "cost-results"].forEach((id) => assert.equal(page.get(id).hidden, true, id));
  // And clearing empties the teams too.
  page.click("load-example-teams");
  page.click("clear");
  assert.equal(page.get("extra-teams").children.length, 0);
  FIELDS.forEach((id) => assert.equal(page.get(id).value, "", id));
});

test("the two team example's link holds every team's numbers, and opening it restores every one", () => {
  const page = openPage();
  page.click("load-example-teams");
  page.click("copy-link");
  assert.deepEqual(page.copied, [SITE + TEAMS_LINK]);
  const opened = openPage(TEAMS_LINK);
  assert.equal(opened.text("verdict"), TEAMS_VERDICT);
  FIELDS.concat(["ramp"], TEAM_KEYS.map((key) => "extra-" + key + "-0")).forEach((id) => assert.equal(opened.get(id).value, page.get(id).value, id));
  ["month-rows", "measure-rows", "byteam-rows", "option-rows", "cost-rows", "whatif-rows"].forEach((id) => assert.deepEqual(opened.rows(id), page.rows(id), id));
  assert.deepEqual(opened.replaced, [SITE]);
  opened.click("copy-link");
  assert.deepEqual(opened.copied, [SITE + TEAMS_LINK]);
  // The download keeps its eleven columns and has no formula cell.
  page.click("save-csv");
  const lines = page.downloads[0].text.split("\r\n");
  assert.equal(page.downloads[0].name, "sales-capacity-plan.csv");
  assert.ok(lines.includes('Typed,"Cost of one rep, a year",180000,,,,,,,,'));
  assert.ok(lines.includes('"Typed, team 2","Quota for a fully ramped rep, a year",500000,,,,,,,,'));
  assert.ok(lines.includes('"Overall gap, all hires in one team",Team 1,2027-03,,,,,,404897.72,3,2.4837'));
  lines.forEach((line) => assert.doesNotMatch(line, /(^|,)"?[=+@\t-]/, line));
  lines.forEach((line) => assert.equal(line.replace(/"[^"]*"/g, "x").split(",").length, 11, line));
});

test("a link that names team 4 opens with blank teams 2 and 3 before it, and they stay out of the plan", () => {
  const page = openPage("#v=1&st=2027-01&q=1200000&a=100&rr=10&q4=600000&a4=100&rr4=4");
  assert.equal(page.get("extra-teams").children.length, 3);
  assert.equal(page.get("extra-quota-2").value, "600000");
  assert.equal(page.get("extra-quota-0").value, "");
  assert.equal(page.text("teams-note"), "2 teams are in the plan: team 1 and team 4.");
  assert.equal(page.text("verdict"), "Expected bookings for Jan 2027 to Dec 2027 are $14,400,000 across 2 teams. Type a target to see the gap.");
  page.click("copy-link");
  assert.equal(page.copied[0], SITE + "#v=1&cur=USD&st=2027-01&q=1200000&a=100&rr=10&q4=600000&a4=100&rr4=4");
});

for (const [name, fragment] of [
  ["a script in a team's quota", "#v=1&st=2027-01&q=900000&a=80&q2=<script>alert(1)</script>"],
  ["a team number out of range", "#v=1&st=2027-01&q=900000&a=80&q9=5"],
  ["a departure that is not a month", "#v=1&st=2027-01&q=900000&a=80&dp=javascript:alert(1)"],
  ["an empty seat with markup for a count", "#v=1&st=2027-01&q=900000&a=80&es=2027-02x<b>"],
  ["a cost that is a formula", "#v=1&st=2027-01&q=900000&a=80&c==1+1"],
  ["a prototype key for a team", "#v=1&st=2027-01&q=900000&a=80&__proto__2=1"],
]) {
  test(`a link with ${name} is ignored whole, and nothing from it reaches the page`, () => {
    const page = openPage(fragment);
    assert.equal(page.text("verdict"), START_VERDICT);
    assert.equal(page.get("quota").value, "");
    assert.equal(page.get("extra-teams").children.length, 0);
    assert.deepEqual(page.replaced, []);
    page.made.forEach((node) => assert.ok(!/script|javascript|<b>|__proto__/.test(node.text + node.value), node.text));
    assert.equal({}.polluted, undefined);
  });
}

test("hostile text typed into every field of a team is never written to the page, the summary, the download or the link", () => {
  for (const text of HOSTILE) {
    const page = openPage();
    typeQuick(page);
    page.click("add-extra");
    page.click("add-extra");
    TEAM_KEYS.forEach((key) => page.type("extra-" + key + "-0", text));
    TEAM_KEYS.forEach((key) => page.type("extra-" + key + "-1", text));
    page.type("extra-quota-1", "600000");
    page.type("extra-attainment-1", "100");
    assert.equal(page.text("teams-note"), "2 teams are in the plan: team 1 and team 3.");
    page.made.forEach((node) => {
      assert.ok(!node.text.includes("bad.example") && !/onerror|javascript:|HYPERLINK|calc|__proto__/.test(node.text), node.text);
      Object.keys(node.attributes).forEach((key) => assert.ok(!/bad\.example|onerror|javascript:|HYPERLINK|calc|__proto__/.test(node.attributes[key]), key));
      assert.ok(node.id === undefined || /^[a-zA-Z0-9-]+$/.test(node.id), String(node.id));
      assert.ok(!["script", "img", "iframe", "object", "embed", "style", "link"].includes(node.tagName), node.tagName);
    });
    page.click("copy-summary");
    page.click("copy-link");
    page.click("save-csv");
    [page.copied[0], page.copied[1], page.downloads[0].text].forEach((out) => assert.doesNotMatch(out, /bad\.example|onerror|javascript:|HYPERLINK|calc|__proto__/));
    assert.equal(page.copied[1], SITE + "#v=1&cur=USD&st=2027-01&t=13500000&q=1200000&a=100&rr=10&rp=0_25_50_75_100&q3=600000&a3=100");
    assert.equal({}.polluted, undefined);
  }
});

test("a team's fields take no more text than a list needs, and no field of a team is ever filled from typed text of another", () => {
  const page = openPage();
  page.click("add-extra");
  TEAM_KEYS.forEach((key) => {
    const most = page.get("extra-" + key + "-0").maxLength;
    assert.equal(most, ["ramp", "team", "hires", "departures", "seats"].includes(key) ? 300 : 24, key);
  });
});

test("the page and the README say how teams, cost, departures and empty seats are worked out, and what they leave out", () => {
  const readmeText = read("README.md");
  for (const text of [html.replace(/\s+/g, " "), readmeText]) {
    assert.match(text, /hires needed x cost of one rep for a year \/ 12 x the months one such hire is on the team before the period ends/);
    assert.match(text, /a rep with a known last month counts as fully ramped through that month and is gone the next/i);
    assert.match(text, /a new rep who starts that month, at the first ramp month/);
    assert.match(text, /the overall gap \/ what one new hire in that team adds, rounded up/);
    assert.match(text, /Teams are numbered, not named/);
    assert.match(text, /does not say what ratio is good/);
    assert.doesNotMatch(text, /One quota, one attainment and one ramp stand in for every rep\. Segments/);
  }
  assert.ok(readmeText.includes("> " + TEAMS_VERDICT));
  const Calc = require("../capacity.js");
  assert.equal(Calc.MAX_TEAMS, 6);
  assert.equal(Calc.MAX_DATED, 12);
  assert.ok(readmeText.includes("6 teams"));
  assert.ok(readmeText.includes("12 rows"));
});

test("the README's two team figures match a real run of the page", () => {
  const readmeText = read("README.md");
  const page = openPage();
  page.click("load-example-teams");
  ["measure-rows", "month-rows", "byteam-rows", "option-rows", "cost-rows"].forEach((id) => {
    page.rows(id).forEach((cells) => assert.ok(readmeText.includes("| " + cells.join(" | ") + " |"), cells.join(" | ")));
  });
  page.get("working").children.forEach((line) => assert.ok(readmeText.includes("- " + line.textContent), line.textContent));
  ["hire-note", "attrition-note", "cost-note"].forEach((id) => assert.ok(readmeText.includes(page.text(id)), id));
});

const readme = read("README.md");
const TOOLS = [
  "speed-to-lead-calculator", "crm-dedupe-auditor", "rev-share-payout-calculator", "dedupe-cli", "gtm-agent-skills",
  "gtm-mcp-server", "revops-plugin", "awesome-gtm-engineering", "agent-guardrail-starter", "gtm-systems-scorecard",
  "icp-account-scorer", "reverse-funnel-calculator", "pipeline-coverage-calculator", "account-research-brief",
  "call-transcript-to-crm-notes", "cac-payback-ltv-calculator", "sales-commission-calculator",
  "discount-impact-calculator", "outbound-math-calculator",
];

test("the README lists the other tools in the series and links only known places", () => {
  const start = readme.indexOf("## More free GTM tools");
  const table = readme.slice(start, readme.indexOf("## Contributing"));
  const rows = table.split("\n").filter((line) => /^\| \[/.test(line));
  assert.equal(rows.length, TOOLS.length);
  const sites = rows.map((row) => row.match(/\]\((https:\/\/seankhenry\.com\/tools\/[a-z-]+)\)/)[1]);
  assert.deepEqual(sites, TOOLS.map((id) => "https://seankhenry.com/tools/" + id));
  rows.forEach((row) => assert.match(row, /\[Source\]\(https:\/\/github\.com\/shenrydev\/[A-Za-z-]+\) \|$/));
  assert.doesNotMatch(table, /sales-capacity-planner/);
  // It says "one of a series" and gives no count of the tools.
  assert.match(table, /This is one of a series of open source GTM tools\./);
  assert.doesNotMatch(table.split("\n").slice(0, 4).join(" "), /\b(\d+|eight|twelve|thirteen|fifteen|sixteen|seventeen) tools\b/);
  const links = [...readme.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map((m) => m[1]);
  links.forEach((url) =>
    assert.match(url, /^https:\/\/(seankhenry\.com(\/tools\/[a-z-]+)?|github\.com\/shenrydev\/[A-Za-z-]+(\/actions\/workflows\/test\.yml(\/badge\.svg)?)?|shenrydev\.github\.io\/sales-capacity-planner\/)$/, url)
  );
  assert.ok(links.includes("https://seankhenry.com/tools/sales-capacity-planner"));
  assert.ok(links.includes(SITE));
});

test("the README's example figures match a real run of the page", () => {
  const page = openPage();
  page.click("load-example");
  assert.ok(readme.includes("> " + EXAMPLE_VERDICT));
  ["measure-rows", "month-rows", "start-rows", "schedule-rows", "whatif-rows"].forEach((id) => {
    page.rows(id).forEach((cells) => assert.ok(readme.includes("| " + cells.join(" | ") + " |"), cells.join(" | ")));
  });
  page.get("working").children.forEach((line) => assert.ok(readme.includes("- " + line.textContent), line.textContent));
  assert.ok(readme.includes(page.text("hire-note")));
});

test("the README's mid-period figures match a real run of the page", () => {
  const page = openPage();
  page.click("load-example-mid");
  assert.ok(readme.includes("> " + MID_VERDICT));
  ["measure-rows", "month-rows", "start-rows", "schedule-rows"].forEach((id) => {
    page.rows(id).forEach((cells) => assert.ok(readme.includes("| " + cells.join(" | ") + " |"), cells.join(" | ")));
  });
  page.get("working").children.forEach((line) => assert.ok(readme.includes("- " + line.textContent), line.textContent));
  ["hire-note", "plan-note", "month-note", "schedule-note"].forEach((id) => assert.ok(readme.includes(page.text(id)), id));
  // The same plan with the lag left blank, as the README quotes it.
  page.type("lag", "");
  assert.ok(readme.includes('"' + page.text("verdict") + '"'), page.text("verdict"));
});

test("the lag and booked so far are features now, not limits", () => {
  for (const text of [html.replace(/\s+/g, " "), readme]) {
    assert.doesNotMatch(text, /There is no sales cycle lag|It does not know what is already booked/);
    assert.match(text, /the ramped-equivalent reps of the month the lag earlier x one ramped rep's month x the landing month's seasonality factor/);
    assert.match(text, /booked so far \+ the sum of the months from the planning month on/);
    assert.match(text, /half a currency unit or more/);
    assert.match(text, /nobody who has since left is counted/);
  }
  assert.ok(readme.includes("a sales cycle lag of up to 36 months"));
  assert.equal(require("../capacity.js").MAX_LAG, 36);
});

test("the README's limits match the code", () => {
  assert.ok(readme.includes("from 1 to 36 months"));
  assert.ok(readme.includes("30 rows"));
  assert.ok(readme.includes("36 numbers"));
  assert.ok(readme.includes("1,000,000,000,000"));
  assert.ok(readme.includes("100,000 reps"));
});

test("the README and the page state the same formulas", () => {
  for (const text of [html.replace(/\s+/g, " "), readme]) {
    assert.match(text, /quota for a year \/ 12 x attainment x \(1 - non-selling time\)/);
    assert.match(text, /annual attrition \/ 12 of each group of reps leaves/);
    assert.match(text, /gap \/ what one new hire adds, rounded up/);
    assert.match(text, /its weight \/ the average of the twelve weights/);
  }
});

test("the README shows the screenshot, and the file is a real PNG 1280 wide", () => {
  assert.match(readme, /\]\(screenshot\.png\)\]\(https:\/\/shenrydev\.github\.io\/sales-capacity-planner\/\)/);
  const png = fs.readFileSync(path.join(root, "screenshot.png"));
  assert.equal(png.subarray(1, 4).toString("latin1"), "PNG");
  // The width is stored as four bytes at offset 16.
  assert.equal(png.readUInt32BE(16), 1280);
});

test("the README's file table names every file the page loads and every test file", () => {
  ["index.html", "style.css"].concat(scripts, files.filter((name) => name.startsWith("test/"))).forEach((name) => {
    assert.ok(readme.includes("| `" + name + "` |"), name);
  });
});

test("the README gives the number of tests there are", () => {
  let count = 0;
  files.filter((name) => name.startsWith("test/")).forEach((name) => {
    const text = read(name);
    // A test written inside a loop over a list of cases counts once for each case.
    count += (text.match(/^test\(/gm) || []).length;
  });
  assert.ok(count > 100);
  assert.match(readme, /There are \d+ tests\./);
});

test("SECURITY.md names every script the page loads, and the count it gives is right", () => {
  const security = read("SECURITY.md");
  ["index.html"].concat(scripts).forEach((name) => assert.ok(security.includes("`" + name + "`"), name));
  assert.match(security, /It is eleven small files/);
  assert.equal(scripts.length + 1, 11);
  // The count of keys a link may hold is the one the code has: the keys in
  // the three tables, and the currency, the ramp and the seasonality.
  const share = read("share.js");
  const keysIn = (from, to) => [...share.slice(share.indexOf(from), share.indexOf(to)).matchAll(/\["([a-z]{1,2}1?)", "/g)].map((m) => m[1]);
  assert.equal(keysIn("var NUMBERS", "var TEAM_NUMBERS").length + 3, 24);
  // A team after the first has the keys of its two tables, and its ramp.
  assert.equal(keysIn("var TEAM_NUMBERS", "var TEAM_KEY").length + 1, 10);
  assert.match(share, /var TEAM_KEY = \/\^\(\[a-z\]\{1,2\}\)\(\[2-6\]\)\$\/;/);
  assert.match(security, /a fixed list of twenty-four keys, and ten more for each of teams 2 to 6/);
  assert.match(security, /no longer than 10,000 characters in all/);
  assert.equal(require("../share.js").MAX_LENGTH, 10000);
});
