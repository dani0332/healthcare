# Module Missing Items Added

## Care Profiles

- Added the missing Profiles navigation entry in the protected sidebar.
- Added the missing profile switcher to the sidebar for accounts managing multiple people.
- Added a consistent person-icon fallback wherever a profile has no uploaded photo.
- Connected profile creation and demographic updates to preventive-care recommendation seeding.

## Medications

- Added missing CSV import fields for prescribing doctor, pharmacy, refill date, refills remaining, uses, side effects, notes, and active status.
- Added flexible CSV header aliases so common export column names are recognized.
- Added CSV size, row, date, refill-count, parse-error, and duplicate validation.
- Added duplicate detection within both existing medications and the uploaded CSV itself.
- Added the missing imported-field review and editing controls before confirmation.

## Appointments

- Added the missing automatic 24-hour appointment reminder processor.
- Added retry-safe reminder claiming so duplicate reminder emails are avoided and failed sends can retry.
- Added appointment reminder email content and reminder audit logging.

## Vitals

- Added missing critical-low and critical-high heart-rate classification.
- Added tracked classification for weight readings.
- Added server-side flagged-reading counts instead of counting only the visible page.
- Added unit normalization for weight, temperature, and blood sugar trend comparisons.
- Added validation preventing future readings and unsupported weight or temperature units.
- Added 30-day, 90-day, and all-time trend ranges and ensured charts use the latest readings in the selected range.

## Preventive Care

- Added automatic age- and gender-based rule seeding when a profile is created or recovered.
- Added recommendation refresh when date of birth or gender changes without duplicating existing screenings.
- Added strict completed-date and snooze-date validation.
- Added calendar-safe next-due-date calculation.
- Added missing handling for recommendations whose due date is not yet known.

## Daily Check-ins

- Replaced the read-then-save flow with an atomic profile-and-date upsert.
- Added strict check-in date validation.
- Added medication-taken status to the seven-day history table.

## Care Circle

- Replaced the inline invitation form with the missing invitation modal workflow.
- Added missing frontend role-management controls for Admin, Editor, Caregiver, and Viewer roles.
- Added missing member-removal controls to the member list.
- Added manager-only visibility for invitation, resend, role, and removal actions.
- Extended care-circle management access to accepted Admin members while retaining owner access.
- Kept Viewer, Editor, and Caregiver members from accessing circle-management actions.

## Care Feed

- Added the missing frontend Socket.IO client and secure profile-room subscription.
- Added HTTP-only access-cookie authentication for Socket.IO connections.
- Connected websocket JWT verification to the same RS256 configuration and token-payload mapping used by HTTP authentication.
- Added real-time broadcasts for REST-created, edited, deleted, and pinned notes.
- Restricted websocket room access to profile owners and active, accepted care-circle members.
- Connected real-time note events to immediate threaded-feed refreshes while retaining the existing fallback polling.

## Documents

- Added configurable S3 server-side encryption headers, defaulting AWS uploads to `AES256` while allowing local MinIO encryption to remain disabled.
- Removed internal S3 object keys from document API responses.
- Added the missing drag-and-drop document upload interface.
- Added automatic document-name population from the selected filename.
- Added a category filter to the existing document table and removed the unused hidden card list.

## Bills

- Added the missing totals-by-category summary with bill counts, tracked totals, and outstanding totals.
- Added automatic overdue classification for unpaid bills whose due date has passed.
- Added distinct paid, due, and overdue status styling in the bill table.
- Added strict calendar-date and decimal amount validation.
- Removed the unused hidden bill-card list so the table remains the single list view.

## Contacts

- Normalized blank optional email values before validation so contacts without an email can be created and edited successfully.

## QR Emergency Card

- Added strict public emergency-token format validation before database lookup.
- Added server-side visibility filtering so disabled medical fields are not exposed through the public JSON response.
- Prevented internal care-profile IDs from being returned by the public emergency endpoint.
- Added an age-only public value so responders can see age without exposing the hidden date of birth.
- Removed medications entirely from public responses when medication visibility is disabled and masked prescriber and pharmacy details independently.

## Well Wishes

- Added Cloudflare Turnstile CAPTCHA rendering and server-side Siteverify validation for public submissions.
- Added production fail-closed behavior when CAPTCHA credentials are missing or verification is unavailable.
- Added per-IP submission limits alongside the existing profile-wide hourly limit.
- Changed rate-limit responses to HTTP 429 and retained pending-by-default moderation.
- Removed the submitted wish payload from the public success response to minimize exposed moderation data.
- Removed sender email addresses from approved public-wish responses while retaining them for authorized moderators.

## Symptom Journal

- Added the missing visible timeline view while retaining the table as the default symptom-log view.
- Removed internal S3 object keys from symptom and photo-URL API responses.
- Added whitespace-only symptom protection and future-occurrence validation.
- Added validation preventing an inverted symptom-history date range.
