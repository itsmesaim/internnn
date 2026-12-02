# Smart Roster Management

Monthly rosters for an operations team that runs customer support, cart recovery, retention and
delivery follow-up processes for several D2C brands. It generates a month, shows where coverage
breaks and why, and lets a manager change things and see the effect before saving.

Next.js 15, TypeScript, Prisma, PostgreSQL, Tailwind, Vitest.

## Setup

Needs Node 20 or later and a PostgreSQL database (a free Neon project works).

```bash
npm install
cp .env.example .env      # set DATABASE_URL and RESET_DEMO_PASSWORD
npm run db:push           # create the tables
npm run db:seed           # deletes all data, then loads the demo data
npm run dev               # http://localhost:3000
npm test
```

Deploying on Vercel: import the repository and add `DATABASE_URL` and `RESET_DEMO_PASSWORD` as
environment variables. Run `db:push` and `db:seed` once against that database.

## Demo data

January 2027: 36 employees, 4 pods, 25 brands. 20 brands have one owner and 5 have two or three
people. There is one deliberate gap on 12 January: the Tandem owner is on leave and no backup is
assigned. Open the roster and select **Generate roster** if the month is empty.

## How it is put together

| Path | Purpose |
|---|---|
| `src/lib/rules.ts` | Calendar and staffing rules shared by everything else |
| `src/lib/scheduler.ts` | Generates a month |
| `src/lib/validator.ts` | Finds errors and warnings in any roster |
| `src/lib/changes.ts` | Applies edits, leave decisions and rule changes |
| `src/lib/repo.ts` | Database reads and writes |
| `src/app` | Pages and server actions |

The first four are plain functions with no database or UI code, so they are tested directly.

## Rules

Errors block publishing:

- Each operating process has its minimum staff for that weekday.
- Nobody works on approved leave.
- Nobody handles more brands in a day than their limit.
- Everybody has a day off in every full week.
- Cover comes only from someone assigned to the process.

Warnings do not block: preferred off day missed, weekly off moved, more than 6 days in a row,
backup used. Required coverage always beats a preferred day off.

## Assumptions

- One day shift. "Overlapping responsibilities" means more brands than the daily limit.
- A working employee counts for every process they own that day.
- A backup counts only when recorded as covering that day.
- One weekly off per Monday to Sunday week. Weeks cut by the month edge use the default day.
- A holiday is a day off only if none of the person's own processes run. People who own no
  process, such as pod leads, work on holidays so they can cover.
- Only approved leave affects a roster.

## Limits

- **There are no user accounts.** Anyone with the link can change setup data, approve leave and
  publish. Only the demo reset needs a password. Use fictional data only.
- Backup selection is greedy. When backups are very tight it can report a gap that a smarter
  matching would fill.
- Editing one cell or leave recomputes that date only and never moves other people's weekly offs.
- A changed roster shows an **Update roster** notice. New employees get weekly offs after
  **Regenerate roster**.
- The consecutive-days warning looks back only at the previous saved month.
- Simultaneous edits by two managers are not detected.

## Questions

**1. How are employees, brands, processes and pods modelled?**
Each pod has a lead, employees and brands. A brand has processes, and each process carries its own
operating calendar and a minimum staff number for every weekday. An assignment links one employee to
one process, as primary or backup. That one table handles single owners, split and shared processes,
and people who work on several brands. We put the calendar on the process and the weekly off on the
employee, because a brand being open and a person being at work are separate facts.

**2. How is a roster generated and checked?**
Approved leave and holidays go in first. Then, week by week, the people with the fewest days they
can safely take off choose first. Each gets their preferred day if coverage holds, otherwise the
default day, otherwise another day. If no day is safe they still get the off and the gap is shown.
Backups then fill shortfalls, from the same pod first and then whoever has covered least. The same
input always produces the same roster. A separate validator checks it, and checks every later change.

**3. How do single-owner and multi-person brands differ?**
The model is the same. A single owner can only be replaced by an assigned backup, even for a weekly
off. Where a brand has several people, teammates can often keep it covered without one.

**4. What happens when the only owner of a brand is unavailable?**
A backup steps in if one is working and under their brand limit. Otherwise the process shows an error
with the date, the cause, and why each backup cannot help.

**5. What about conflicting requirements or too few people?**
Required coverage wins over a preferred day off. The scheduler never puts someone on leave to work to
close a gap. It reports the gap, and publishing stays blocked until the manager resolves it.

**6. What is automated and what stays with the manager?**
The system generates, picks backups and validates. The manager approves leave, overrides cells,
assigns backups and publishes, because those depend on knowing the people and the clients. Manual
edits survive regeneration.

**7. What would change if the team and brand count doubled?**
The scheduler searches plain lists, so we would index assignments and processes first. We would also
replace the greedy backup choice with proper matching, load the grids in pages, and add accounts so
each pod lead manages their own pod.

**8. What would come first with one more week?**
Sign-in with roles. Then suggestions to move a teammate's weekly off to close a gap, then a record of
who changed what.
