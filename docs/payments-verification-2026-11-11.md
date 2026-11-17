# Payments verification — 11 November 2026

Written for: the Welluna team and the client working through item 10 of the 10 November fix
list, "Stripe payments cannot be bypassed".

Every line below was run against a full local stack with the project's **Stripe test keys**.
The card tests use real Stripe test-mode subscriptions, not mocks: a customer is created in
Stripe, a test card is attached, a subscription is made, and the app is then told about it
through its own webhook, signed the way Stripe signs one. Scripts: `t10-stripe.mjs` and
`t10b-stripe-cards.mjs`.

## The question first

**Is production Stripe in live mode, with webhooks pointed at the production URL?** Nothing
in the repository or the AWS account answers this — it is a setting in the Stripe dashboard.
Before launch, confirm:

- the production task definition carries a `sk_live_…` secret key, not `sk_test_…`;
- a webhook endpoint exists for `https://www.getwelluna.com/api/v1/subscriptions/webhook`,
  subscribed to at least `checkout.session.completed`, `customer.subscription.created`,
  `customer.subscription.updated`, `customer.subscription.deleted`,
  `invoice.payment_succeeded` and `invoice.payment_failed`;
- the `STRIPE_WEBHOOK_SECRET` in production is that endpoint's signing secret, not
  staging's — a mismatch rejects every event, so nobody who pays gets what they paid for;
- the six `STRIPE_*_PRICE_ID` values point at live prices, not test ones.

## Results

### A paid plan can only come from Stripe

| Check | Result | Evidence |
|---|---|---|
| `PATCH /subscriptions/me` cannot buy a paid plan | **Pass** | 400, "Choose a paid plan through checkout." |
| …and the stored plan does not move | **Pass** | still `solo` |
| Opening the checkout success URL without paying | **Pass** | page loads, no plan granted |
| A webhook with a forged signature | **Pass** | 401, nothing granted |
| A webhook with no signature at all | **Pass** | 401 |
| A correctly signed webhook naming a subscription that does not exist in Stripe | **Pass** | granted nothing — the handler re-reads the subscription from Stripe rather than believing the payload |
| A correctly signed webhook for a real paid subscription | **Pass** | plan granted, status `active` |

That sixth row is worth keeping. `handleCheckoutCompleted` does not take the plan from the
event; it fetches the subscription from Stripe and applies what Stripe says. So even an
attacker who obtained the signing secret could not invent a subscription.

### Test cards

| Card | Stripe's result | What the app did |
|---|---|---|
| `pm_card_visa` (4242 …) | subscription `active` | plan granted **only after** the webhook, not before |
| `pm_card_chargeDeclined` (4000 … 0002) | refused outright, no subscription | no plan |
| `pm_card_authenticationRequired` (4000 0025 0000 3155) | subscription `incomplete`, awaiting 3-D Secure | no plan until it clears |

### Plan limits

| Check | Result | Evidence |
|---|---|---|
| Duo allows two care profiles | **Pass** | 201, 201 |
| A third on Duo is refused by the server | **Pass** | 403 `plan_limit_reached`, "Your plan includes 2 care profiles." |
| After an upgrade to Family, a third is allowed | **Pass** | 201 |

The refusal comes from the entitlement check at the API, so it holds whether the request
comes from the app or from curl.

### Billing states

| Event | Result | What changed |
|---|---|---|
| `customer.subscription.updated` to a higher plan | **Pass** | plan moved up, limits with it |
| `invoice.payment_failed` | **Pass** | status recorded as `past_due` |
| `customer.subscription.updated` to a lower plan | **Pass** | plan moved down |
| `customer.subscription.deleted` | **Pass** | status recorded as `canceled` |

## One thing that does not match: monthly prices

**The site asks for more than Stripe charges, on two of the three plans.**

| Plan | The pricing page says | Stripe is set to charge |
|---|---|---|
| Solo monthly | $9.99 | $9.99 ✓ |
| Solo annual | $95.88 | $95.88 ✓ |
| **Duo monthly** | **$16.99** | **$14.99** |
| Duo annual | $143.88 | $143.88 ✓ |
| **Family monthly** | **$29.99** | **$24.99** |
| Family annual | $239.88 | $239.88 ✓ |

A customer choosing Duo monthly is shown $16.99 and billed $14.99. Nobody is overcharged,
which is the better way round for it to be wrong, but the site is not telling the truth
about its own prices and the revenue is $2 and $5 a month short of what the page promises.

**Which number is right is a pricing decision, not a bug to fix quietly**, so nothing has
been changed. One piece of evidence for whoever decides: Stripe's numbers give exactly a 20%
annual saving on all three plans (Solo $7.99 against $9.99, Duo $11.99 against $14.99,
Family $19.99 against $24.99), which is the "Save 20%" the pricing page carried before the
monthly figures were edited. That pattern suggests the table in `subscription-plans.ts`
drifted and Stripe is correct — but it is a suggestion, not a decision.

Whichever way it goes, the annual saving badge follows automatically: it is computed from
the plan table rather than written down.

**So that it cannot drift again unnoticed:**

```
npm run stripe:check-prices
```

reads the compiled plan table, fetches each `STRIPE_*_PRICE_ID` from Stripe, and exits
non-zero on any difference in amount or interval. It skips quietly where no Stripe key is
configured, so it is safe to put in CI.

## Still to do

- Answer the question at the top, in the Stripe dashboard.
- Run `npm run stripe:check-prices` against the **live** keys once they are in place, which
  is the same drift check against the prices customers will actually be charged.
- Let a trial actually end in test mode (or fast-forward a test clock) rather than only
  asserting the trial-end handling in unit tests.
