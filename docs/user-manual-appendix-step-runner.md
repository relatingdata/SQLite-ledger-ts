# Appendix: The Step Runner

The Step Runner is the application's own tool for setting up test data and
walking through a scripted sequence of actions — creating a business, adding
locations, receiving stock, and so on — one step at a time or all at once.

## What it's for

If you want to load a known set of sample data into the application, or walk
through a sequence of steps to try something out or prepare for a
demonstration, the Step Runner reads a plain, readable file of steps and
carries them out for you, either instantly through the application's own
backend or, if you'd like to watch, by driving the actual screens the way a
person would.

## Running it

From a terminal, in the project's own `backend` folder:

```
npx tsx scripts/step-runner.ts <data-file.csv>
```

By default, it shows you the next step and asks whether to go ahead. Answer
`y` (or press Enter) to run it, or `n` to stop. To check a file without
running anything, use `--lint` (reports any problems) or `--pretty` (prints
every step in a readable form).

## Section 8: File Formats

**8.1 The data file.** A plain text file, one line per step, with no column
titles. The first item on each line is the name of the screen or action (for
example, `Login` or `Create Business`), and every item after that is one
piece of information for that screen, in the same order every time — the
same order you'd write down when filling in a paper form for that screen. If
any piece of information itself contains a comma, put quotation marks around
it. For example:

```
"Login","admin","changeme123","English"
"Create Business","Wine Tutorial Business","2026-27","Sole Trader"
```

**8.2 Notes on a line** (optional). A line can end with notes, each
starting with `@`, after its pieces of information: `@api` runs that step
the fast way even when you are watching the screens, `@picture:name` takes
a picture of the screen after it, `@check:name` makes a different check
afterwards than the screen normally does, and `@skip` leaves the step out.
So a whole run can be scripted in the one file: the first few steps run
instantly through the backend, the next one drives the screen and takes a
picture of it, then back to instant again, all without anyone watching.

**8.3 The step screens** (`steps.entities`). This is a separate file,
written in the same form as the application's own configuration, that tells
the Step Runner what each screen's pieces of information mean, how to find
them on the actual screen, and what to check after the step has run. You
won't normally need to edit it yourself — it's set up once per screen, by
whoever builds a new fixture, and every data file that uses that screen
simply refers to it by name.

## Where the steps go

The middleware is the set of business rules that turns what a form
carries into journal entries and records. Each step is sent through the
same frontend API a web, terminal, point-of-sale or phone screen uses: it
signs in, chooses the business and ledger, then sends each screen's
values in the order of its fields. Every check it makes afterwards is a
read through that same API. By default the Step Runner starts a backend
of its own for the run; to send the steps to a running backend instead,
set `STEP_RUNNER_API_URL` to its address (for example
`http://localhost:3101`).

From the project's root folder:

```
make test-e2e-tutorials                      # every tutorial, through the API
```

A run with any failed step reports how many failed and ends with an
error, so it cannot be mistaken for a pass.

## What's here today

Checking a file (`--lint`), showing it (`--pretty`), and running it
step by step or all at once through the API, the browser (`--path ui`) or
the terminal screens (`--path text`) all work today. The Retail,
Manufacturing and Project Builder tutorials (743 steps in all) pass on both
middlewares. The browser and terminal paths still run on the original
middleware.

\clearpage

