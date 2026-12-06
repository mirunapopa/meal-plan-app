# Meal plan app

A readable version of my meal plan, with my own recipes attached to each meal.

Live: https://mirunapopa.github.io/meal-plan-app/

- `index.html`, `app.js`: the app (Day/Week views, recipes, recipe pages, "Add a recipe")
- `plan.js`: the plan, extracted from the PDF
- `foods.js`: rough kcal per 100 g for every food in the plan
- `icons.js`: pixel icons, one per food group
- `swaps.js`: substitutions (food groups and oil)
- `apps-script/Code.gs`: the script that lives in the recipes Google Sheet

## Swaps

`swaps.js` holds the nutritionist's substitution table and the oil/dressing swaps. Amounts in a group are
equivalent to each other; the app scales them to each meal's own portion (via `anchors`: plan food → table row).

## Adding a person

Copy `plan.js` to e.g. `plan-l.js`, change `id`/`label` and the plan, and add
`<script src="plan-l.js?v=…"></script>` after `plan.js` in `index.html`. A switcher appears in the header.
Recipes are shared: a recipe shows for everyone whose plan has that meal (same food groups).
Bump the `?v=` numbers in `index.html` whenever the scripts change, so phones don't mix old and new files.

## Meal IDs

Every recipe belongs to a meal, identified by its combination of food groups
(for example `legumes` = Saturday lunch, `eggs-potatoes` = Tuesday and Friday dinner).
IDs are worked out automatically in `app.js`; known combinations keep the names in `KNOWN_IDS`.

## Recipes sheet setup (once)

1. Open the "Meal plan recipes" sheet → Extensions → Apps Script.
2. Replace everything in `Code.gs` with `apps-script/Code.gs` from this repo, and save.
3. Project Settings (gear) → Script properties → Add: `PASSCODE` = a passcode of your choice.
4. Deploy → New deployment → type "Web app" → Execute as: Me, Who has access: Anyone → Deploy.
   Approve the permissions (Advanced → Go to … (unsafe) is expected for your own script).
5. Copy the Web app URL into `SCRIPT_URL_DEFAULT` at the top of `app.js`.

After changing `Code.gs` later: Deploy → Manage deployments → edit → Version: New version.

## Run locally

    python3 -m http.server 8765

then open http://localhost:8765
