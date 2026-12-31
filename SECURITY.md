# Security

## What this tool does with your data

Nothing leaves your browser.

- There is no server, no database, no login, no cookies, and no analytics.
- The page has no third-party scripts, fonts, or images.
- A content security policy in `index.html` sets `default-src 'none'`. The browser itself refuses any network request the page tries to make, including to this project's author.
- The numbers you type live only in the open page. Nothing is saved, on a server or in your browser. Reload the page and they are gone.
- The page takes no file. Everything comes from the fields you type in.
- The address bar does not change while you type, so your numbers do not end up in browser history.
- The example is built into the page. Loading it makes no request.
- The page never reads the clock on your device. The month a plan is made in is one you type. The same inputs always give the same answer.
- The download is built by the page and handed to your browser to save on your device. It happens only when you press the download button, and it makes no request.
- "Copy summary as Markdown" puts text on your clipboard when you press it, or shows it in a read-only box when the clipboard is not available. The page never reads your clipboard.
- "Copy link to these inputs" builds a link with your numbers after the `#`: the target, the quota, the rates, the ramp, the team rows, the planned hires, the what-ifs, the planning month, the booked so far total, the sales cycle lag, the cost of a rep, the dated departures, the empty seats and every number of every team. Browsers do not send that part of an address to any server. When someone opens the link, the page reads the numbers and then removes them from the address. Anyone you send the link to can see the numbers in it, and the link you opened stays in your own history.

## How to check this yourself

1. Open the page, then open your browser's developer tools and select the Network tab.
2. Type numbers, load the example, copy a summary, copy a link and download the CSV. No requests appear.
3. Read the source. It is eleven small files: `index.html`, `guard.js`, `format.js`, `parse.js`, `capacity.js`, `share.js`, `csv.js`, `report.js`, `chart.js`, `sample.js`, `app.js`.

You can also download the repo, turn off your internet connection, and open `index.html`. It works the same.

## What it defends against

| Attack | Defense |
|---|---|
| Your numbers being sent somewhere | The content security policy blocks every outbound request. There is no code that makes one. |
| A hostile shared link: script, markup or odd values after the `#` | The part after the `#` is read by one function. It must be `v=1` followed by pairs from a fixed list of twenty-four keys, and ten more for each of teams 2 to 6, no key twice, made only of letters, digits and `= & . _ -`, and no longer than 10,000 characters in all. A team's key is one of the ten fixed keys followed by one digit from 2 to 6, and nothing else. Each number must be plain digits with at most four decimal places and inside a fixed range, each month must be a real year and month, each list and row is checked item by item, and the currency must be one of five codes. One bad value and the whole link is ignored, and the page opens as if there were no link. Each value is turned into a number, a month number or a listed code and written out again from that, so no text from the link is ever written to the page. |
| Script or markup typed or pasted into a field | The page never builds HTML from text. Trusted Types is enforced, so browsers that support it refuse to let any script do so. A field is read as a number, a month, a list of numbers or a list of months with a count for each by fixed patterns. Text that does not fit is treated as blank, with a fixed message under the field. Nothing typed is ever shown back as text, placed in an attribute, a link, an element id or a file name. Teams are numbered by the page and never named, so a team adds no typed text either. |
| Running text as code | The policy blocks `eval` and similar. Inline scripts and inline styles are blocked too. |
| Another site embedding the tool to trick you (clickjacking) | The page stays hidden unless it is the top-level page. |
| Inputs made to hang or crash the page | A period is at most 36 months, a ramp 36 numbers, a sales cycle lag 36 months and each list 30 rows. There are at most 6 teams, and a list of dated departures, a list of empty seats and each list of a team after the first take 12 rows. A typed number is read from at most 40 characters and a list from at most 600. The schedule of latest start months stops after 500 steps and puts whoever is left in the first possible month. |
| A cell that a spreadsheet would run as a formula when you open the CSV | The download is written by one function. A text cell that starts with `=`, `+`, `-`, `@`, a tab, or a carriage return gets a leading apostrophe, so it is shown as text. Amounts and counts are written as plain numbers. No typed text is in the file, only numbers and months read from it. |
| Markdown, markup or a link in the copied summary | The summary is built from numbers, months and fixed words. Each table cell still goes through one escape function: `\` is escaped first, then `&`, `<`, and `>` become entities, then `` \| ` * _ [ ] ~ # `` get a backslash, and line breaks become spaces. |
| A link on the page that leads somewhere unexpected | The page has three fixed links: the demo, the author's site and this repository. No link is ever made from typed text. Each is marked `noopener`, and the page sends no referrer. |
| A download with a misleading name | The download always has the same fixed file name. No typed text is used in a file name. |
| A value chosen to break the page's own code, such as a key named `__proto__` | A link's keys are matched against fixed lists, never used to index an object. A currency code is checked against a list of five before it is used. Rows are kept in arrays by position. A team's number must be a single digit from 2 to 6 and is used only as a position in a list, and a team's fields are read by a fixed list of ten names. |
| A typed number chosen to break the math: negative, huge, or not a number | Every input is checked before it is used, on the page and again inside the math. A value that is not a number of zero or more is treated as blank. Money is capped at 1,000,000,000,000, attainment at 1,000%, attrition and non-selling time at 100%, reps in a row at 100,000, the cost of a rep at 1,000,000,000,000, and the sales cycle lag at 36 whole months. Dated departures can take no more reps than a team has fully ramped, so a count never goes below zero, and the page says what was left out. A cost of zero gives a cost of zero and no ratio, so nothing is divided by zero. A zero quota, zero attainment, a period with no month left for a hire and a lag as long as the period each have their own wording, so nothing is divided by zero. A planning month outside the period is not used, and the page says so. |
| A compromised dependency | There are none. |
| Tracking or data left behind | No cookies, no local storage, no analytics, and nothing written to the address while you type. |

Tests in `test/security.test.js` check these on every change, so a later edit cannot quietly remove one. They also run the page's scripts against hostile links and hostile typed text, and check where every piece of that text ends up.

## Limits you should know

- This is a static page hosted on GitHub Pages. Whoever controls this repository controls what the demo serves. If that matters to you, download the files, read them, and run your own copy.
- The frame protection relies on script, because GitHub Pages cannot send the response header that does this job natively. It fails closed: if scripts are disabled, the page stays hidden.
- Browser extensions you have installed can read any page you visit. No web page can prevent that.
- A downloaded file is an ordinary file on your device. It holds your target, quota, rates, team, anything you typed as booked so far, and the cost, departures, empty seats and teams if you typed them. Whoever you send it to can read them.
- A shared link contains your numbers in it. Anyone who has the link can read them, and it is stored in the history of any browser that opens it.
- Text on your clipboard can be read by whatever you paste it into.

## Supply chain

- Zero runtime dependencies and zero build step. What is in the repo is what runs.
- The test workflow pins its one GitHub Action to a commit and has read-only permissions.

## Reporting a problem

Open a private report from the repository's Security tab, under "Report a vulnerability". Please do not open a public issue for security problems.
