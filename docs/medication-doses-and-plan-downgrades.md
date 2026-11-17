# Dashboard medications, and downgrading to a smaller plan

Written for: the Welluna team and the client, working through the two items in the
12 November 2026 fix list, and the revision to the second of them on 13 November.

Both were verified against a running stack — a real browser for anything on a screen, real
Stripe test-mode subscriptions for anything involving money. Nothing below is marked done
on the strength of a code change alone.

---

## 1. Dashboard medications

### What was actually wrong

Four separate faults, which together produced everything in the report.

**The day window was off by the timezone offset.** This is the root of it. Both dose
endpoints filtered on

```sql
COALESCE(scheduled_at, taken_at) >= CAST(:start AS date) AT TIME ZONE :zone
```

Postgres has no `date AT TIME ZONE` operator. Given a `date` it promotes it to `timestamptz`
at **midnight UTC**, renders that instant in the named zone, and hands back a `timestamp
without time zone` — which, compared against a `timestamptz` column, is then read as that
wall-clock time *in UTC*. The upper bound was right by accident, because `date + interval`
already yields a plain `timestamp`.

So one bound was shifted and the other was not:

| Care profile zone | Where the day started | Where it should have started |
|---|---|---|
| `America/New_York` (−5) | 11 Nov 19:00 UTC | 12 Nov 05:00 UTC |
| `Asia/Karachi` (+5) | 12 Nov 05:00 UTC | 11 Nov 19:00 UTC |
| `UTC` | 12 Nov 00:00 UTC | 12 Nov 00:00 UTC ✓ |

A US care profile's "today" began the previous evening, which is exactly the row in the
screenshot reading **Yesterday 9:00 PM** on a card headed *Today's Medications*. A Pakistani
one lost its first ten hours. **A profile whose owner had never set a timezone saw nothing
wrong at all**, which is why this survived so long: it is invisible on the default setting.

**Taken doses were never removed from the list, and were labelled "Due".** The card rendered
every row the day's query returned, actioned or not, and derived the badge as
`isMissed ? 'Missed' : 'Due'`. A dose that had just been taken is not missed — so it was
labelled **Due**: the same row, still sitting there, now claiming the opposite of what had
just happened. Its button was still live, so pressing it again produced *"That dose has
already been recorded."* Every symptom in the report follows from this one line.

**Recording a dose answered with the dose unrecorded.** `claimUnactionedSlot` ran a
`RETURNING *` update and cast the driver rows to the entity type. Driver rows are keyed by
**column** — `taken_at`, `scheduled_at`, `logged_by` — so every camelCase field came back
`undefined`, and the response said `scheduledAt: null, takenAt: null` about a dose that had
just been marked taken. It compiled cleanly and nothing rendered it, so it had never shown.

**The log did not say who.** `logged_by` was written on every dose from the beginning and
returned by nothing, so a shared care profile could not answer the question it exists to
answer: *has somebody already given her that tablet?*

### The rules now

**The dashboard is a to-do list, not a record.** A dose appears when, and only when:

- nobody has actioned it, **and**
- it is scheduled for today in the **care profile's** zone, or its time passed within the
  last 24 hours.

It leaves the moment it is marked taken. The ratio beside the heading still counts the whole
day, so "2 of 6 Completed" keeps counting the two that have gone.

**One click.** The dashboard button records the dose immediately — no dialog. The dialog
remains on the Medications page, where a time or a note is sometimes worth entering.

**Two people at once is not an error.** The server still claims the slot with a conditional
`UPDATE`, so exactly one log entry is ever written. The second caregiver now sees *"…was
already recorded as taken"* rather than a failure, because from their point of view the
thing they wanted has happened.

**The clock moves on its own.** The dashboard re-evaluates every minute, so a page left open
overnight rolls into the new day and a missed dose ages out of its 24 hours without a
reload.

**The log is a log.** `GET /medications/doses` now returns `loggedBy` and `recordedAt` on
every row, and the page shows both — with every time written in the care profile's zone,
named under the heading. It used to use the reader's browser zone, so a daughter in London
and a son in Chicago saw different days against the same evening dose.

**Entries can be corrected.** `PATCH /medications/:id/doses/:doseId` takes
`{ status: 'taken' | 'missed' | 'skipped', takenAt?, notes?, skipReason? }` and will
overwrite an entry that has already been actioned — which is the point, and is why it is a
separate endpoint from `complete` and `skip`, both of which must keep refusing that in order
to stop two caregivers writing the same dose twice. Every edit records who made it and when.
A correction never puts a dose back on the dashboard.

### One thing that is deliberately not symmetrical

Marking a dose taken from the dashboard is one click; marking it taken *in the log* opens a
dialog. That is on purpose. The first is a statement about something that just happened and
should cost nothing; the second is a correction to a record, where the time and the reason
usually matter.

---

## 2. Downgrading to a smaller plan

Revised on 13 November, after the first version was built. Worth reading the change itself,
because it reverses a decision.

### What the first version got wrong

It refused the downgrade until the customer deleted care profiles, and offered to delete
them from inside the dialog. That is a terrible trade to put in front of somebody: the
cheaper plan costs them a parent's entire record, permanently, and a mis-click is
unrecoverable. It also made **downgrading more destructive than cancelling**, which leaves
everything intact — an incentive exactly the wrong way round.

It was also only about care profiles. A move from Family to Duo can be over on Care Circle
members and on storage at the same time, and finding out about the second after dealing with
the first is what makes people abandon the flow and ring support.

### What it does now

**Nothing is destroyed, and nothing happens today.**

| | Over the allowance | What happens |
|---|---|---|
| Care profiles | archived | Read-only. Still listed, still readable, still printable. Back on an upgrade. |
| Care Circle members | paused | No access, membership and role kept. Told by email. Back on an upgrade. |
| Storage | frozen | Files stay. New uploads refused until something is removed or the plan goes back up. |

**The timing.** The change takes effect at the end of the period already paid for. No
proration, no refund, and the customer keeps everything until the day. Held in Stripe as a
**subscription schedule** with two phases — the price they are paying now until the period
ends, then the new one — so Stripe applies it rather than a job of ours remembering to. The
`customer.subscription.updated` that Stripe sends when the phases turn over is also what
parks the records, which is what stops the billing and the records moving on different days.

**The choosing comes first.** Before agreeing, the owner sees all three limits together with
real numbers, and picks which care profiles stay active and which Care Circle members keep
their seats. The selection is stored with the pending change, because weeks pass between the
choice and the day it is applied, and re-deciding on renewal morning without asking anybody
is how the wrong parent's record ends up archived.

The dialog pre-selects a sensible answer — the profile marked as "self" first, then oldest —
in the same order an upgrade restores in, so most people change nothing. It will not let
them keep more than the plan holds, and it will not let them keep none at all.

**An export is offered before confirming**, as a printable report per profile about to be
archived, because the point of a copy is to have it in hand before anything changes.

**It can be called off.** Settings shows the change and the date with a button to cancel it;
nothing has happened yet, so cancelling is releasing a Stripe schedule and forgetting a row.

**Upgrading reverses all of it, immediately** — archived profiles come back, paused members
come back, and it runs on the plan change itself rather than on a nightly sweep.

### Landing on a small plan without choosing

Not every plan change asks our permission: a price edited by hand in the Stripe dashboard, a
subscription lapsing to Essential over an unpaid invoice, a first purchase smaller than the
trial it replaces. The first version refused those paths and told the customer to delete
profiles, which both contradicted everything above and failed in the one direction that
matters — a lapsed invoice is not a request we can decline, so the account simply sat over
its limit with nothing enforcing anything.

Now the overflow is parked by the same documented order, and recorded in the audit log as
`plan_over_profile_limit` with `chosenByOwner: false`. Choosing on somebody's behalf is
acceptable **only because nothing is lost and an upgrade undoes it**; it would not be
acceptable if the alternative were deletion.

### Things worth knowing

- `care_profiles.archived_at` is deliberately **not** `deleted_at`. One means parked, the
  other means the person asked for this gone. Conflating them is the whole mistake this
  revision undoes.
- `CircleMemberStatus.PAUSED` is likewise not `INACTIVE`. Every access path in the codebase
  already filters on `status = ACTIVE`, so a paused member loses access everywhere without
  thirty modules learning a new concept. Nobody can set it by hand — it is the billing
  system's answer, not an opinion.
- Read-only is enforced in **one place**: `requireProfileAccess` strips every write
  permission from an archived profile. Every module reaches its guard through there, so the
  next feature to be written inherits it without remembering to.
- If the account's default care profile is archived, it moves to one that stays active.
  Otherwise the first thing the customer sees on renewal morning is the app sitting on a
  read-only record with every control dead — the most alarming possible way to learn that a
  plan change happened.
- A plan change through `change-plan` is for going **up** only, and refuses a downgrade with
  a message pointing at the flow that asks what to keep.


## What was checked, and how

| | Checks | How |
|---|---|---|
| Item 1, server | 26 | Live stack: day windows across zones, write responses, `loggedBy`, log edits, a second caregiver on the same profile |
| Item 1, browser | 28 | Real Chromium: the card, one-click marking, the race between two caregivers, the log table, the edit dialog |
| Item 2, server | 60 | Real Stripe test-mode subscriptions and schedules: the preview, selections that fit and that do not, the phases Stripe holds, the rollover, archive and pause, cancelling, and an upgrade putting it all back |
| Item 2, storage | 11 | A real upload, the allowance shrinking underneath it, and the next upload refused while the file stays |
| Item 2, browser | 29 | Real Chromium: three limits on one screen, the choice, the export offer, the scheduled date, Settings, and the archived profile afterwards |

Plus 567 backend unit tests, both type-checks, and a clean production build on both sides.

Regression guards worth knowing about:

- `backend/src/modules/medications/dose-day-window.spec.ts` asserts on the **generated SQL**,
  because the failure it guards is a type coercion: the wrong query returns rows, runs
  quickly, and raises nothing.
- `assertSelectionFits` has its own cases in `entitlements.service.spec.ts`, including the
  one that is easy to get wrong: members on a profile nobody is keeping must not count
  against the seats on a profile they are.

## Still open

- **Eight accessibility and performance e2e tests fail on `develop`**, unchanged by this
  work: colour contrast below WCAG AA on Terms, Privacy and Pricing, plus keyboard and
  landmark checks on the marketing pages and the login form. They fail identically with
  these changes stashed. Worth a pass of their own.
- The monthly price mismatch from the 10 November round is still open and still needs the
  client's decision: the pricing page asks $16.99 for Duo and $29.99 for Family where Stripe
  charges $14.99 and $24.99.
- **Paused members are told by email; archived profiles are not announced to anyone.** The
  account holder made that choice themselves and has just seen the screen explaining it, so
  a mail saying what they did seemed like noise. Say if it should go out anyway.
- **A trial account buying a smaller plan than its trial** is the one path with no chooser:
  there is no period paid for to schedule against, so the overflow is parked by the default
  order on the way in. Giving it the planner as well is a small change if it matters.
