# Meal plan app

A readable version of my meal plan, with my own recipes attached to each meal.

Live: https://mirunapopa.github.io/meal-plan-app/

- `index.html`, `app.js`: the app (Day/Week views, recipes, recipe pages, "Add a recipe")
- `plan.js`: the plan, extracted from the PDF
- `foods.js`: rough kcal per 100 g for every food in the plan
- `icons.js`: pixel icons, one per food group
- `apps-script/Code.gs`: the script that lives in the recipes Google Sheet

## Meal IDs

Every recipe belongs to one of 18 meals, named after their food groups
(for example `legumes` = Saturday lunch, `eggs-potatoes` = Tuesday and Friday dinner).
The ID is shown on each meal card in the app.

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
