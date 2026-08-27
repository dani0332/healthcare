# Caregiver Guide: Backend Data Handoff

## Current API

The page gets caregiver-guide content from:

`GET /caregiver-guide/content`

The response contains:

- `checklistCategories`
- `resources`
- `resourceCategoryLabels`
- `totalItems`

Each checklist item contains:

- `id`
- `title`
- `explanation`
- `whyItMatters`
- `proTip`
- `kinCareFeature` (optional)

## Where the API data is used

### New locked design

The locked accordion cards use the checklist item data:

- Card title = `title`
- Card description = `explanation`
- Expanded text = `whyItMatters`
- Pro tip = `proTip`

The checklist items are currently mapped to the locked cards in API array order.

### Original old design

The old section below the locked design uses the same API content:

- `Essential First Steps` shows checklist categories and checklist items.
- `Helpful Resources` shows the API `resources` as resource cards.
- Checklist completion uses the existing progress API.

The progress endpoints are:

- `GET /caregiver-guide/progress`
- `PATCH /caregiver-guide/progress`

## What is currently static in the frontend

The following items are still frontend/static presentation data:

- Icons for the locked cards
- Locked-card visual layout and styling
- Fallback locked-card content if the API has fewer items
- Medication/quick-resource cards in the locked design
- Important reminder section
- Support/help section
- Some informational copy in the old section, such as the resource-evaluation tips

Static data is currently stored in:

`src/components/caregiver-guide/caregiver-guide-overview-data.ts`

It has not been removed yet.

## Backend recommendation

The API should remain the single source of truth for caregiver-guide content. For reliable card matching, return a stable `order` field or a stable section/card identifier. The frontend currently follows the item array order, so changing the API order can change which content appears in each locked card.

## Short message for the backend developer

“Caregiver Guide ka checklist content API se dynamic aa raha hai: title, explanation, why-it-matters, pro tip, checklist items, aur external resources. New locked accordion aur old section dono isi API content ko use karte hain. Frontend par abhi sirf icons, layout, reminder/help cards, quick resources, aur fallback presentation data static hai. Please response mein stable order ya IDs maintain karein.”
