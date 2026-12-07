# Project Builder: Recipes, Plant, Skills, Proposals and Projects

A builder quotes from a template, wins the work, schedules the people and
equipment it needs, and tracks what it costs against what was quoted. In
the core (`backend/src/core/ops.ts`) each of these is a thing of the
business, and every amount is an entry posted with the four calls (*The
Core Middleware*). The Project Builder tutorial
(`shared-fixtures/project-builder-tutorial-steps.csv`,
`make test-e2e-project-builder-tutorial`) runs through all of it.

## Recipe: a bill of materials with Labour and Plant lines

A recipe is the `Lines` of its owner (an item, a prototype, a proposal or
a project), one `Line` per component, named after it (`RecipeLine`,
`setLine`, `getLines`, `removeLine`, `recipeOwner`). Each line has a
`Line Kind`: **Material** (an item used up), **Labour** (a skill's hours)
or **Plant** (equipment's hours); its `Quantity` and `Unit`, and as the
recipe needs them its `Price`, `Duration Hours`, `Scheduled Start` and
`Scheduled End`. `setLine` changes only the fields it is given.

### Assembling from a bill of materials

An item's bill of materials is its recipe's Material lines.
`ops.previewAssembly` lists what assembling a quantity would use of each
material and what that costs, first in, first out; `ops.assemble` posts
one entry: the materials out of one location at that cost, the assembled
items into another, carrying it. An item with no Material line, or a
service item, cannot be assembled. The screens reach these through
`ASSEMBLY_CALLS` (*The Core Middleware*, "Files").

## Plant: equipment with an hourly rate

`createPlant` makes a thing under `Plant` with its `Hourly Rate`, whether
it is `Owned or Hired`, and for hired plant the `Hire Vendor` (a provider,
made if new).

## Skill: a contact's skill, with a rate

A skill is a thing under `Skills` (`ensureSkill`). `tagSkill` gives a
contact a skill: the contact's `Skill: <skill>` relation, which carries
its own `Rate` per hour. A contractor is a contact with skills.

## Prototypes and proposals

A prototype is a recipe kept as a template (`createPrototype`, under
`Prototypes`). `instantiateProposal` makes a proposal to a client from
one: a sales order for a header item at the prototype's total (the sum of
its lines' prices), `Status` draft, related `Instance Of` the prototype,
carrying a copy of its lines. A prototype with no lines cannot be
instantiated.

`acceptProposal` is the sale: the client is invoiced the quoted total
against Sales Revenue and the order is released. Given a project name, it
also makes the project.

## Project and Milestone

A project (under `Projects`) records its `Client`, `Requested Start`,
`Target Completion Date` and `Proposal`, and a copy of the proposal's
lines. It has an Invoicing `Milestone` due on the target date, its own
`Profit Center` (a value of the Profit Center hierarchy) and its own
expense account, `<project> — Labour & Plant`, under Expense and tagged
with that profit center (`Project Expense Account`).

### Scheduling: a conflict moves the booking later, never refuses it

Each Labour and Plant line with a start and a duration is given the first
window of that many days, at or after the wanted start, in which no other
project has booked the same resource. A double booking moves the start
out; it is never refused. When the last booking ends after the target
date, the project and its milestone carry a `Schedule Risk` saying so
(`scheduleRisk`).

## Clocking on and off

An employee (with a `Wage Per Hour`) or an item of plant (with its
`Hourly Rate`) clocks on to a project's expense account
(`clockInToProject`, `clockPlantIn`): an order for an hour of the `Labour`
or `Plant Hire` service item at the rate, which is the open clock
(`Open Clock`). Clocking off (`clockOutOfProject`, `clockPlantOut`) is a
purchase on credit delivering that order: the hours worked at the rate,
charged to the project's expense account and owed to the employee, the
hire vendor, or for owned plant Other Income. A resource clocked on cannot
clock on again.

## A project's cost against its price

`projectMargin` compares the quoted total (the project's lines) with what
its expense account has cost: `quotedTotalMinor`, `actualCostMinor` and
`marginMinor`.

## Jobs

A job is work done for a customer whose cost is gathered as it is spent,
smaller than a project and with no proposal (`jobs.ts`; *The Core
Middleware*, "Jobs").
