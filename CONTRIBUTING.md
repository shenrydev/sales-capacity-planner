# Contributing to Sales Capacity Planner

Thanks for wanting to help. Small, focused changes are the easiest to review.

## Before you start

- For a bug, open an issue with the steps to see it. For a new feature, open an issue first so we can agree on the shape before you write code.
- For a security problem, do not open a public issue. Follow [SECURITY.md](SECURITY.md).

## Where things live

- The math is in `capacity.js`. It takes numbers and lists of reps and returns numbers. It never touches the page.
- Reading what is typed (a number, a month, a list) is in `parse.js`.
- The words are in `report.js`: the verdict line, the tables, the working, the Markdown summary and the CSV rows.
- A change to a formula also changes the section "How this is worked out" on the page and in the README.

## Rules for a change

- No dependencies. The project has none, and a test fails if one is added.
- No network code. Nothing here sends data anywhere, and that is a promise to the people who use it.
- The page must keep working from a plain file with no build step, and the content security policy in `index.html` stays as strict as it is.
- Every change in behavior comes with a test.
- No statistics, no industry benchmarks and no "typical" numbers. A default is an example to replace, and the page says so.
- The example is made up. Never commit a real team, a real quota or a real company's numbers.
- Plain words in text people read. No em dashes.

## Run the tests

```bash
npm test
```

There is no install step.

## Send the change

1. Fork the repository and make a branch.
2. Make the change with its test.
3. Run the tests.
4. Open a pull request that says what changed and why.

By contributing, you agree that your work is released under the [MIT license](LICENSE).
