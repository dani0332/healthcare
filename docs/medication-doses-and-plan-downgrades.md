# Dashboard medications, and downgrading to a smaller plan

Written for: the Welluna team and the client, working through the two items in the
12 November 2026 fix list.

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

## 2. Downgrading to a plan with fewer care profiles

### What was actually wrong

Nothing refused it, anywhere. Plan limits were enforced only on the **create** paths —
`assertCanCreateProfile` and friends — which answer *"may I add another?"* and never *"may I
keep the four I have?"*. An account on Family with four care profiles could move to Solo,
which allows one, and keep all four: readable, editable, and invisible to every limit in the
system. The only thing that stopped was adding a fifth.

There was a second problem underneath it. Every plan change went through a fresh embedded
checkout, which is right for a first purchase and wrong for anybody who already pays:
`checkout.sessions.create` in `mode: 'subscription'` creates a **second** subscription rather
than moving the first. `handleCheckoutCompleted` then overwrote `user.stripeSubscriptionId`
with the new id, and the original kept billing, invisible to the app. Switching plans twice
would have left three.

### The rules now

**Four places refuse a plan the account does not fit**, and they all share one check,
`EntitlementsService.assertCanSwitchToPlan`:

| Route | What happens |
|---|---|
| The in-app plan change | 403 with the arithmetic, and the dialog below |
| `POST /subscriptions/checkout-session` | 403 before any Stripe object exists |
| `PATCH /subscriptions/me` | 403, including the drop to Essential |
| The Stripe billing portal | plan switching is not offered at all |

The refusal carries the numbers rather than a slogan, because the person reading it has to
act on it:

> The Solo plan allows 1 care profile. You currently have 4. Delete 3 care profiles to
> switch to Solo.

**The portal keeps everything else.** Cards, invoices and cancellation still work; only
`subscription_update` is switched off, through a billing portal configuration Welluna owns.
Stripe has no idea how many care profiles an account holds, and it is not Stripe's question
to answer — so plan changes happen in the app, where the count is checked and the person can
be shown exactly which profiles to remove. If Stripe refuses to create that configuration
the session is still opened against the account default, and the failure is logged: the
portal is also how somebody fixes a card that is about to fail, and refusing them that in
order to close a hole already closed three other ways would be the wrong trade.

**Refusing is only half of it.** The person wants the cheaper plan, and the only way to it is
to remove care profiles — which otherwise lives on another page behind another menu. So the
dialog lists their profiles, deletes them one at a time behind a confirmation that spells
out what goes with each (documents, medications, appointments, Care Circle access, LunaTag),
keeps the count up to date, and offers the switch the moment the numbers work.

Nothing is batched. A single "delete 3 profiles" button is how somebody removes the wrong
parent.

**A plan change now moves the subscription it already has.** `POST /subscriptions/me/change-plan`
updates the subscription item's price, Stripe prorates it, and the customer keeps exactly one
subscription. Checkout is for accounts that have never paid.

**And a backstop for what we do not control.** If a downgrade still arrives — changed by hand
in the Stripe dashboard, or a subscription lapsing to Essential over an unpaid invoice — the
webhook records it: an error in the log and a `plan_over_profile_limit` audit entry naming
the plan, what it allows, and what is held. It does **not** reverse the billing. Putting a
customer back on a more expensive plan because our side of the arithmetic came out wrong is
not a decision code should take on its own. `GET /entitlements/usage` reports the account as
over its limit, which is what the app reads to ask the owner to resolve it.

---

## What was checked, and how

| | Checks | How |
|---|---|---|
| Item 1, server | 26 | Live stack: day windows across zones, write responses, `loggedBy`, log edits, a second caregiver on the same profile |
| Item 1, browser | 28 | Real Chromium: the card, one-click marking, the race between two caregivers, the log table, the edit dialog |
| Item 2, server | 23 | Real Stripe test-mode subscriptions, the portal configuration, the webhook backstop |
| Item 2, browser | 16 | Real Chromium: the refusal, the profile list, three deletions, the switch, then Stripe's own view of it |

Plus 564 backend unit tests, both type-checks, and a clean production build on both sides.

Regression guards worth knowing about:

- `backend/src/modules/medications/dose-day-window.spec.ts` asserts on the **generated SQL**,
  because the failure it guards is a type coercion: the wrong query returns rows, runs
  quickly, and raises nothing.
- `assertCanSwitchToPlan` has its own cases in `entitlements.service.spec.ts`, including the
  exact sentence above.

## Still open

- **Eight accessibility and performance e2e tests fail on `develop`**, unchanged by this
  work: colour contrast below WCAG AA on Terms, Privacy and Pricing, plus keyboard and
  landmark checks on the marketing pages and the login form. They fail identically with
  these changes stashed. Worth a pass of their own.
- The monthly price mismatch from the 10 November round is still open and still needs the
  client's decision: the pricing page asks $16.99 for Duo and $29.99 for Family where Stripe
  charges $14.99 and $24.99.
