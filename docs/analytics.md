# Product analytics (PostHog)

## One project per environment

**Staging and production each get their own PostHog project.** Sharing one would mix our own
testing — every throwaway account, every half-finished feature, every run of a QA script —
into the numbers the client uses to decide things. Retention and funnels in particular become
meaningless, and there is no reliable way to separate it after the fact.

The keys are therefore **GitHub Environment variables**, not repository variables, which is
what every other `NEXT_PUBLIC_*` value here already does. The `build` job declares
`environment: ${{ inputs.environment }}`, so an environment-scoped variable wins over a
repository-scoped one of the same name. A repository-level key would be inherited by every
environment, which is exactly the thing to avoid.

| Environment | PostHog project | Status |
| --- | --- | --- |
| staging | `662985` (US Cloud) | Configured |
| production | *not yet created* | No key set, so analytics does not load |

An environment with no key is not broken. The SDK is never imported, no requests leave the
browser, no cookies beyond the strictly necessary ones are set, and the cookie notice keeps
its "essential cookies only" wording, which is still the truth there. Deploy preflight warns
that the key is absent so it is visible rather than silent.

## What is still needed

1. **Create a second PostHog project** for whichever environment is missing one, under the
   same organisation. Name them so they cannot be confused — `Welluna Staging` and
   `Welluna Production` rather than leaving one called "Default project".
2. Copy that project's **project API key** (it begins `phc_`) and note its region:
   `https://us.i.posthog.com` for US, `https://eu.i.posthog.com` for EU. The EU host matters
   if any users are in the EU.
3. Set both on the matching **GitHub Environment** (Settings → Environments → *name* →
   Environment variables), never at repository level:
   - `NEXT_PUBLIC_POSTHOG_KEY`
   - `NEXT_PUBLIC_POSTHOG_HOST`
4. Redeploy that environment **with `force_all: true`**. These values are inlined at build
   time and a variable change produces no file diff, so the normal change detection would skip
   the frontend image and the new key would never reach the bundle.
5. In each PostHog project, turn **off** session replay and autocapture at the project level
   too. The client disables both, but a project-level setting is one less thing depending on
   our code staying correct.

## Why it is built the way it is

Welluna holds medication lists, symptom journals, vitals, uploaded clinical documents and the
names of the people being cared for. Analytics on a product like this is one careless default
away from sending a diagnosis to a third party, so every default was reversed.

**Autocapture is off.** PostHog's default captures every click with the text of the element
clicked and the names of nearby inputs. On a page listing someone's medications that text
*is* the medication. Every event is named explicitly in
[`frontend/src/lib/analytics.ts`](../frontend/src/lib/analytics.ts), and each one declares the
only properties it may carry — anything else passed at a call site is dropped before send.

**Session recording is off.** There is no safe way to record a screen that shows a care
record. `disable_session_recording` is set in code and the client should also disable replay
in the project.

**URLs are templates.** `/medications/7c9e…` identifies one prescription;
`/medications/[id]` does not. Paths are rewritten before send, query strings and fragments are
dropped entirely (`?token=…` on the accept-invite page is a credential), and the page title is
stripped because it can contain a profile's name. This applies to the properties PostHog
attaches by itself — `$current_url`, `$pathname`, `$referrer` — not just ours.

**Identity is an id.** `posthog.identify(userId)` and nothing else: no email, no name, no care
profile. `person_profiles: 'identified_only'` means a visitor who never signs in gets no
person record at all. Signing out calls `reset()`, so the next person on a shared device is
not attributed to the one who left.

**Consent gates everything.** The SDK is dynamically imported and only after the cookie notice
is accepted. Reject, or no answer yet, and it is never loaded. Withdrawing consent later calls
`opt_out_capturing()` and `reset()`, and a withdrawal in one tab stops capture in the others.
`respect_dnt` is on.

## The cookie notice

Accept and Reject used to do the same thing — dismiss the banner — which was honest only
because nothing optional was ever loaded. That is no longer true, so:

- The buttons now decide whether analytics runs.
- The wording changes only when a key is configured. Without one it still reads "Essential
  cookies only", because that is still the truth.
- The privacy policy has a **Cookies and Product Analytics** section describing exactly this.

## Events

| Event | Properties | Sent when |
| --- | --- | --- |
| `page_viewed` | `route`, `locale` | Any route change, with the path reduced to a template |
| `signed_up` | — | Registration succeeds |
| `signed_in` | `method` | Sign-in succeeds (`password` or `admin`) |
| `signed_out` | — | Manual sign-out |
| `care_profile_created` | `relationship_kind` | A care profile is created; the kind, never the person |
| `care_circle_invite_sent` | `role` | An invitation is sent |
| `plan_limit_reached` | `limit` | A plan allowance blocks an action |
| `checkout_started` | `plan`, `interval` | Stripe embedded checkout mounts |
| `calendar_feed_subscribed` | — | Google or Outlook subscribe is clicked |
| `document_uploaded` | — | An upload succeeds; never the file name or category |
| `role_permissions_changed` | `role` | A profile role's permissions are saved |

Adding an event means adding it to `ANALYTICS_EVENTS` with the properties it may carry. A
property not listed there is dropped, which is deliberate: the review of what leaves the
browser happens once, in that file, rather than at every call site forever.

## Deliberately not sent

- Anything from the server. There is no backend PostHog client, so nothing can be captured
  alongside a database row by accident.
- Medications, symptoms, vitals, documents, notes, appointments, bills, contacts — the
  content of any care record.
- Names, emails, phone numbers, dates of birth, addresses.
- Real URLs, page titles, clicked text, typed input, screen recordings.
