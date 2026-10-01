# Stripe setup

Everything to configure on the Stripe side, in the order it needs doing. Do all of it in
**test mode** first; the final section covers the switch to live.

The platform has four plans. `essential` is free and never touches Stripe. The three paid
plans each need a monthly and an annual price, so **three products and six prices**.

---

## 1. Account prerequisites

Before any of this works, in the Stripe Dashboard:

1. **Activate the account** — Settings → Business settings. Until activation you can use test
   mode fully, but not live mode.
2. **Set the statement descriptor** — Settings → Business → Public details. This is what shows
   on the customer's card statement. An unrecognisable descriptor is a leading cause of
   chargebacks, so make it say `WELLUNA`.
3. **Set the account country and default currency.** Prices below assume USD; if you use
   another currency, create every price in it — mixing currencies on one customer causes
   checkout to fail.

---

## 2. Create the products and prices

Products → **Add product**, three times. For each, add **two** recurring prices.

| Product name | Price | Billing period | Env var the price id goes in |
|---|---|---|---|
| Welluna Solo | your monthly rate | Monthly, recurring | `STRIPE_SOLO_MONTHLY_PRICE_ID` |
| Welluna Solo | your annual rate | Yearly, recurring | `STRIPE_SOLO_ANNUAL_PRICE_ID` |
| Welluna Duo | your monthly rate | Monthly, recurring | `STRIPE_DUO_MONTHLY_PRICE_ID` |
| Welluna Duo | your annual rate | Yearly, recurring | `STRIPE_DUO_ANNUAL_PRICE_ID` |
| Welluna Family | your monthly rate | Monthly, recurring | `STRIPE_FAMILY_MONTHLY_PRICE_ID` |
| Welluna Family | your annual rate | Yearly, recurring | `STRIPE_FAMILY_ANNUAL_PRICE_ID` |

**Pricing model: "Standard pricing", recurring, quantity 1.** Not tiered, not per-seat, not
usage-based. The Duo and Family plans differ by the *limits* they unlock inside Welluna, not
by a Stripe quantity — plan limits are enforced by `EntitlementsService` against the plan key,
and the checkout session is always created with `quantity: 1`. Choosing a per-seat model here
would make Stripe's invoice disagree with what the app actually grants.

Copy each **price id** (`price_...`, from the price row — *not* the product id `prod_...`).
Those six values are what the backend maps plans by, in both directions: outbound when
creating checkout, inbound when a webhook arrives and the price id has to be resolved back to
a plan. A price id that is missing or wrong means checkout refuses with "Stripe price is not
configured for this plan", and an unrecognised one coming back from Stripe silently resolves
to `essential`.

> **Do not edit a price after customers are on it.** Stripe prices are immutable; "changing"
> one means creating a new price and updating the env var. Existing subscriptions stay on the
> old price until migrated, which is the correct behaviour — it just means the env var and
> your live subscribers can legitimately disagree for a while.

---

## 3. API keys

Developers → **API keys**.

| Key | Where it goes | Notes |
|---|---|---|
| **Secret key** `sk_test_…` / `sk_live_…` | `STRIPE_SECRET_KEY` — backend ECS task definition | Never in the frontend, never in git |
| **Publishable key** `pk_test_…` / `pk_live_…` | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` — GitHub Environment variable | Safe to expose; it is in the client bundle by design |

The publishable key is **inlined into the frontend image at build time**, so setting it is not
enough on its own — the frontend has to be rebuilt. After adding it, run the deploy workflow
manually with **force_all**, or a deploy that changes no frontend files will not pick it up.

Preflight already warns when it is missing: production currently reports
`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is not set`, which is why checkout is inert there.

---

## 4. Webhook endpoint

Developers → Webhooks → **Add endpoint**.

**Endpoint URL**

```
https://www.getwelluna.com/api/v1/subscriptions/webhook      (production)
https://staging.getwelluna.com/api/v1/subscriptions/webhook  (staging)
```

Create one endpoint **per environment**, each with its own signing secret. Sharing one would
send production events to staging and let staging mutate production's view of a subscription.

**Events to enable** — select exactly these:

| Event | What the platform does with it |
|---|---|
| `checkout.session.completed` | First payment cleared. Links the Stripe customer and subscription to the user, then reads the subscription back for its real status and period dates. |
| `checkout.session.async_payment_succeeded` | Same, for delayed payment methods that settle later. |
| `customer.subscription.created` | Writes the initial subscription row. |
| `customer.subscription.updated` | Plan changes, renewals, pending cancellation, status transitions. |
| `customer.subscription.deleted` | Subscription ended. Drops the user to Essential. |
| `customer.subscription.paused` / `.resumed` | Collection paused or resumed. |
| `customer.subscription.trial_will_end` | Three days before a trial converts. |
| `invoice.paid` | Renewal succeeded — the authoritative "they paid again" signal. |
| `invoice.payment_succeeded` | Same on older API versions; harmless to enable both. |
| `invoice.payment_failed` | Renewal declined → `past_due`, access drops to Essential. |
| `invoice.payment_action_required` | SCA: customer must authenticate before the renewal clears. |
| `charge.refunded` | Full refund cancels the subscription; a partial refund deliberately does not. |
| `charge.dispute.created` | Chargeback opened. Access suspended while the funds are held. |
| `charge.dispute.closed` | Won → access restored. Lost → subscription cancelled. |

Then copy the endpoint's **Signing secret** (`whsec_…`) into `STRIPE_WEBHOOK_SECRET` on that
environment's backend task definition. Each endpoint has a different one.

### Why the webhook is the source of truth

The frontend returning from checkout proves nothing — the customer can close the tab, the
return can be forged, and a card can still fail after the redirect. Nothing in this platform
activates a plan because the browser said so; entitlement changes only when a signed webhook
says the money moved.

### What protects the endpoint

It is deliberately unauthenticated — Stripe cannot log in. The signature on the raw body is
the authentication:

- **Signature + timestamp tolerance.** Verified by the Stripe SDK with a 300-second window, so
  a captured request body cannot be replayed later.
- **Exactly-once processing.** Every event id is claimed in the `stripe_events` table before
  its handler runs. Stripe retries any non-2xx for up to three days and also redelivers after
  a dropped connection, so without this a retried refund could cancel a subscription the
  customer had already restarted.
- **Unhandled events are acknowledged, not refused.** Returning an error for an event type the
  platform ignores would have Stripe retrying it for days.

---

## 5. Customer portal

Settings → Billing → **Customer portal**. This backs `POST /subscriptions/me/billing-portal`.

Enable:
- **Customer information** — allow updating billing address and payment method
- **Invoice history**
- **Cancel subscriptions** → *at end of billing period* (not immediately)
- **Switch plans** → add all six prices, so upgrades and downgrades are prorated by Stripe

Set the **default redirect link** to `https://www.getwelluna.com/settings`, or set
`STRIPE_PORTAL_RETURN_URL` to override it per environment.

Paid plan *changes* are intentionally routed through the portal rather than reimplemented —
Stripe owns proration, and recomputing it in the app would create a second source of truth for
money.

---

## 6. Checkout return URL

There is nothing to configure in the Dashboard for this. Checkout runs **embedded**, inside
the Welluna page, so there is no hosted success or cancel page. The backend sets the return
URL itself:

```
{FRONTEND_URL}/settings?billing=return&session_id={CHECKOUT_SESSION_ID}
```

`STRIPE_SUCCESS_URL` and `STRIPE_CANCEL_URL` exist in the environment for a future hosted
checkout and are currently unused. Leave them unset.

---

## 7. Environment variables

**Backend — ECS task definition** (both environments, different values):

```
STRIPE_SECRET_KEY=sk_test_…
STRIPE_WEBHOOK_SECRET=whsec_…
STRIPE_SOLO_MONTHLY_PRICE_ID=price_…
STRIPE_SOLO_ANNUAL_PRICE_ID=price_…
STRIPE_DUO_MONTHLY_PRICE_ID=price_…
STRIPE_DUO_ANNUAL_PRICE_ID=price_…
STRIPE_FAMILY_MONTHLY_PRICE_ID=price_…
STRIPE_FAMILY_ANNUAL_PRICE_ID=price_…
STRIPE_PORTAL_RETURN_URL=https://www.getwelluna.com/settings
```

**Frontend — GitHub Environment variable** (build-time, needs `force_all` to take effect):

```
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_…
```

The secret key currently sits in the task definition in plaintext, readable by anyone with
`ecs:DescribeTaskDefinition`. Moving it to Secrets Manager is worth doing — the execution role
needs `secretsmanager:GetSecretValue`, which it does not currently have.

---

## 8. Testing in test mode

Use the Stripe CLI to drive webhooks without waiting for real events:

```bash
stripe login
stripe listen --forward-to localhost:4000/api/v1/subscriptions/webhook
# prints a whsec_… — use that as STRIPE_WEBHOOK_SECRET locally
```

Test cards (any future expiry, any CVC):

| Card | Behaviour to verify |
|---|---|
| `4242 4242 4242 4242` | Succeeds. Plan activates, `subscriptions` row goes `active`. |
| `4000 0000 0000 9995` | Declined on purchase. No plan granted. |
| `4000 0000 0000 0341` | Attaches, then fails on the *renewal* charge → `past_due`, access drops. |
| `4000 0025 0000 3155` | Requires 3-D Secure authentication. |
| `4000 0000 0000 0259` | Triggers a dispute after settling. |

Worth exercising deliberately, because each is a distinct code path:

1. Subscribe → plan becomes active.
2. Cancel → `cancel_at_period_end` true, status stays active until the period ends.
3. Resume before the period ends → cancellation cleared.
4. Refund the invoice in full → subscription cancelled, user back to Essential.
5. Refund partially → subscription stays active.
6. Open a dispute → access suspended; close it won → access restored.
7. Replay a webhook from the Dashboard → second delivery returns `duplicate: true` and
   changes nothing.

---

## 9. Going live

1. Toggle the Dashboard to **live mode** and recreate the three products and six prices.
   Test-mode objects do not carry over, so **all six price ids change**.
2. Create a **new webhook endpoint** in live mode pointing at the production URL, and copy its
   new signing secret.
3. Swap `STRIPE_SECRET_KEY` to `sk_live_…` and `STRIPE_WEBHOOK_SECRET` to the live secret on
   the production task definition.
4. Swap `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` to `pk_live_…` **and redeploy the frontend with
   `force_all`**, or the build keeps the test key.
5. Update all six `STRIPE_*_PRICE_ID` variables to the live price ids.
6. Leave staging on test keys permanently.
7. Confirm with one real card, then refund it.

On startup the backend logs which mode it is in — `Stripe client ready (LIVE mode)` — so a
production task still holding a test key is visible in CloudWatch rather than silently taking
fake payments.

---

## 10. How each situation is handled

| Situation | Behaviour |
|---|---|
| Payment succeeds | Plan activates on `checkout.session.completed`; the subscription is re-read from Stripe for authoritative status and dates. |
| Payment declined | No plan granted. `incomplete` maps to `unpaid` and entitles nothing. |
| Renewal succeeds | `invoice.paid` re-reads the subscription; period dates roll forward. |
| Renewal fails | `past_due`, user drops to Essential. Stripe's own retry schedule applies; recovery restores access automatically. |
| Customer cancels | Cancelled in Stripe first, `cancel_at_period_end`. Access continues until the period ends — they paid for it. |
| Full refund | Subscription cancelled immediately, user back to Essential. |
| Partial refund | No change. Goodwill refunds should not terminate service. |
| Dispute opened | Access suspended — the funds have already been withdrawn. |
| Dispute won | Access restored from Stripe's current state. |
| Dispute lost | Subscription cancelled. |
| Stripe unreachable | Checkout fails loudly. Existing subscriptions are unaffected; entitlement is read from the local row. |

The platform never infers payment from the browser. Every one of these transitions originates
from a signed webhook.
