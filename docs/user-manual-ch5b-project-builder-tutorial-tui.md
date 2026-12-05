# Chapter 5b --- The Project Builder, in the Terminal

Chapter 5 told the story of a third kind of business, **Tutorial Dwelling Construction**: a builder that sells a whole project, built from labour and hired equipment as well as materials, each project costed against a Profit Center of its own. This chapter shows that same business in the terminal (text) user interface, `tui/`, which is the web app's own pages drawn in a terminal, used as in the browser (Chapter 3b).

Every picture below is drawn from real text, captured from the running terminal program --- never hand-typed --- each character in its cell and every border as the terminal draws it, in solid lines with rounded corners, against the business the Chapter 5 tutorial builds (created fresh by `shared-fixtures/project-builder-tutorial-steps.csv`, run through the backend directly), by `backend/scripts/capture-project-builder-tui-transcripts.ts`, run by `make tutorial-section-user-manual-project-builder-tui`. Each screen is shown as it first opens; nothing is posted, so the figures are those the tutorial leaves.

By the end of the tutorial the business has:

- one storage location, **Site Store**, holding the materials bought in for the jobs (concrete footings and a timber frame kit);
- three employees, **Jordan Smith** (site management), **Casey Brown** (licensed electrician) and **Morgan Lee** (framing and general labour), each with their own hourly wage;
- two accepted projects, **123 Oak St** for Oak St Family Trust and **456 River Road** for Riverside Developments, quoted from the same Medium Dwelling prototype at 36 300.00 each and starting in January 2027;
- the labour and plant each project has cost so far, posted to that project's own Profit Center: 32 000.00 for 123 Oak St, 37 000.00 for 456 River Road.

\clearpage

## Logging in, and choosing a Profit Center

![Logging in, and choosing a Profit Center](manual-images-project-builder-tutorial-tui/01-login.png){height=70%}

\clearpage

This business has Profit Centers --- one per accepted project --- so the session page asks for one as well as the business, ledger and language. **(none)** works across the whole business, as every screen below does:

![Logging in, and choosing a Profit Center](manual-images-project-builder-tutorial-tui/02-session.png){height=70%}

\clearpage

## The home page

The same menu as the web app's, its sections across the top bar:

![The home page](manual-images-project-builder-tutorial-tui/03-home.png){height=70%}

\clearpage

## Business Structure

Site Store, and the three employees, not yet in any department --- this builder keeps its structure simple:

![Business Structure](manual-images-project-builder-tutorial-tui/08-business-structure.png){height=70%}

\clearpage

## The crew

**Employee Directory** lists the employees, customers and providers (Statewide Building Supplies is the builder's supplier). Choosing one (shown here before any is chosen) shows their contact details and their pay: Jordan Smith, the site manager, is paid 60.00 an hour, the rate their clocked hours on a project are costed at (Casey Brown, the licensed electrician, 90.00; Morgan Lee, framing and general labour, 50.00). Their addresses, phones and contact people are below them:

![The crew — Employee Directory](manual-images-project-builder-tutorial-tui/09-employees.png){height=70%}

\clearpage

## Clocking in to a project

**Projects** (under Projects & Jobs) is where an employee clocks in to a project and out again: choose the employee and the project (each project's own expense account), then **Clock in**; once an employee is clocked in, the screen offers **Clock out**, which posts the hours worked, at the employee's own rate, to that project. (The tutorial clocks its plant --- the excavator, the tower crane, the scaffolding --- in and out the same way, at each one's own hourly rate, through the backend: this screen clocks employees only.)

![Clocking in to a project — Projects](manual-images-project-builder-tutorial-tui/10-projects.png){height=70%}

\clearpage

## The materials

**Inventory Listing**: what Site Store holds. with its min, max and reorder levels:

![The materials — Inventory Listing](manual-images-project-builder-tutorial-tui/11-inventory-listing.png){height=70%}

\clearpage

## The books

**Trial Balance** as of today: the owner's capital, the materials bought, and each project's labour and plant, in balance. The two projects' quoted prices are not here yet: each is recorded on its project's start date, in January 2027:

![The books — Trial Balance](manual-images-project-builder-tutorial-tui/12-trial-balance.png){height=70%}

\clearpage

**Balance Sheet** as of today --- the builder has spent more than the owner put in, so Cash and Bank is overdrawn, and this year's earnings so far are the projects' costs:

![The books — Balance Sheet](manual-images-project-builder-tutorial-tui/13-balance-sheet.png){height=70%}

\clearpage

The same Balance Sheet as of **2027-06-30**, typed into its as-of date: by then both projects have started, and what the two clients owe, 72 600.00, is under Accounts Receivable:

![The books](manual-images-project-builder-tutorial-tui/13-balance-sheet-year-end.png){height=70%}

\clearpage

## Quoted price versus cost

**Profit and Loss**, over all time: the whole business first, then each project's own Profit Center, then the sales. The two quotes together come to 72 600.00; the projects have cost 69 000.00 so far --- 123 Oak St 32 000.00, 456 River Road, the one whose crew and excavator were pushed back by the double-booking, 37 000.00:

![Quoted price versus cost — Profit and Loss](manual-images-project-builder-tutorial-tui/14-profit-and-loss.png){height=70%}

## What this chapter does not show

Chapter 5's Plant, Skills and Project Proposal Prototypes --- and instantiating and accepting a proposal from one --- are set up by the tutorial through the backend directly; no screen, on the web or in the terminal, edits them yet. The figures above are what that setup leaves.
