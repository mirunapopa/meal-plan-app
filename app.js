{
// ---------- config ----------
// The Apps Script web app address (Deploy → Web app URL). Reading recipes is open; saving needs the passcode.
const SCRIPT_URL_DEFAULT = "https://script.google.com/macros/s/AKfycbxM-naEM4IB0PhjZM8BVsikQihaTruV2-jnZQEVlvQBNFqacYpLks5ztEb2ud23-PvPkA/exec";
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
};
const SCRIPT_URL = store.get("mealplan.scriptUrl", "") || SCRIPT_URL_DEFAULT;

// ---------- people & plans ----------
const PLANS = window.PLANS || (window.PLAN ? [{ id: "m", label: "M", plan: window.PLAN }] : []);
const KCAL = Object.assign({}, window.KCAL);
const SW = window.SWAPS;
const EXTRA = window.EXTRA_FOODS || {};
[SW.foods, EXTRA].forEach(t => Object.entries(t).forEach(([n, f]) => { if (KCAL[n] == null) KCAL[n] = f.kcal; }));
const DAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const MEALS = [
  { key: "breakfast", title: "Breakfast", color: "var(--breakfast)" },
  { key: "lunch",     title: "Lunch",     color: "var(--lunch)" },
  { key: "snack",     title: "Afternoon snack", color: "var(--snack)" },
  { key: "dinner",    title: "Dinner",    color: "var(--dinner)" },
];
const MEAL_TITLE = Object.fromEntries(MEALS.map(m => [m.key, m.title]));

const catsIn = (plan, d, meal) => (meal === "lunch" || meal === "dinner")
  ? plan.meals[d][meal] : plan[meal].find(g => g.days.includes(d)).cats;

// Meal IDs: one per distinct combination of food groups in a meal. Recipes are filed under these,
// so the same combination gets the same ID in everyone's plan. Known combinations keep their names;
// any new one gets an ID made from its main food groups.
const KNOWN_IDS = {
  "breakfast:Cereals products+Fresh fruit+Seeds+Yogurt/Milk": "flakes-seeds-yogurt",
  "lunch:Dried legumes+Oil+Pasta+Vegetables": "pasta-legumes",
  "snack:Chocolate+Yogurt/Milk": "yogurt-chocolate",
  "dinner:Corn or potatoes+Fresh fruit+Fresh meats+Oil+Vegetables": "meat-potatoes",
  "breakfast:Bread+Jelly+Sweet spreads": "bread-jam-spread",
  "lunch:Cereals+Fresh fish+Oil+Vegetables": "grains-fish",
  "dinner:Corn or potatoes+Eggs+Fresh fruit+Oil+Vegetables": "eggs-potatoes",
  "breakfast:Cereals products+Fresh fruit+Milk+Nuts": "flakes-milk-nuts",
  "lunch:Bread+Cheese and dairy products+Fresh fruit+Oil+Vegetables": "cheese-bread",
  "dinner:Bread+Fresh fruit+Legume based vegetable main courses+Oil+Vegetables": "veggie-main-bread",
  "lunch:Eggs+Oil+Pseudocereals+Vegetables": "pseudocereal-egg",
  "dinner:Bread+Fresh fish+Fresh fruit+Oil+Vegetables": "fish-bread",
  "lunch:Cereals+Fresh meats+Oil+Vegetables": "grains-meat",
  "snack:Fresh fruit+Nuts": "fruit-nuts",
  "lunch:Dried legumes+Oil+Vegetables": "legumes",
  "dinner:Bread+Fresh fruit+Oil+Preserved fish+Vegetables": "canned-fish-bread",
  "lunch:Bread+Fresh fruit+Legume based dairy-free cheese+Oil+Vegetables": "tofu-bread",
  "dinner:Oil+Pseudocereals+Vegetables": "pseudocereal"
};
const SHORT = {
  "Cereals products": "flakes", "Cereals": "grains", "Pseudocereals": "pseudocereal", "Pasta": "pasta", "Bread": "bread",
  "Jelly": "jam", "Sweet spreads": "spread", "Chocolate": "chocolate", "Milk": "milk", "Yogurt/Milk": "yogurt",
  "Cheese and dairy products": "cheese", "Seeds": "seeds", "Nuts": "nuts", "Dried legumes": "legumes",
  "Legume based vegetable main courses": "veggie-main", "Legume based dairy-free cheese": "tofu",
  "Fresh meats": "meat", "Fresh fish": "fish", "Preserved fish": "canned-fish", "Eggs": "eggs", "Corn or potatoes": "potatoes",
};
function mealIdFor(meal, cats) {
  const sig = meal + ":" + cats.map(c => c.name).sort().join("+");
  if (KNOWN_IDS[sig]) return KNOWN_IDS[sig];
  const main = cats.map(c => SHORT[c.name]).filter(Boolean);
  return meal + "-" + (main.length ? main.join("-") : cats.map(c => c.name.toLowerCase().replace(/[^a-z]+/g, "-")).join("-"));
}

// Current person: P is their plan, MEAL_INFO their meals by ID.
let person = PLANS.find(x => x.id === store.get("mealplan.person", "")) || PLANS[0];
let P, MEAL_INFO, SLOT_IDS;
function usePerson(pp) {
  person = pp; P = pp.plan; MEAL_INFO = {}; SLOT_IDS = {};
  store.set("mealplan.person", pp.id);
  DAYS.forEach(d => { SLOT_IDS[d] = {}; MEALS.forEach(m => {
    const cats = catsIn(P, d, m.key), id = mealIdFor(m.key, cats);
    SLOT_IDS[d][m.key] = id;
    if (!MEAL_INFO[id]) MEAL_INFO[id] = { id, meal: m.key, days: [], cats };
    MEAL_INFO[id].days.push(d);
  }); });
}
usePerson(person);
const mealIdOf = (day, meal) => SLOT_IDS[day][meal];
const categoriesFor = (d, meal) => catsIn(P, d, meal);

const dayRange = days => {
  const idx = days.map(d => DAYS.indexOf(d));
  const consecutive = idx.length > 2 && idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  return consecutive ? `${days[0].slice(0,3)}–${days[days.length - 1].slice(0,3)}` : days.map(d => d.slice(0,3)).join(", ");
};
const mealLabel = info => `${MEAL_TITLE[info.meal]} · ${dayRange(info.days)}`;

// ---------- food lookup (for icons, calories, plan portions) ----------
const FOOD = {}; // lower name → { name, group }
const addFood = (name, group) => { FOOD[name.toLowerCase()] = { name, group }; };
const walk = cats => cats.forEach(c => c.items.forEach(([n]) => addFood(n, c.name)));
PLANS.forEach(({ plan }) => {
  plan.breakfast.forEach(g => walk(g.cats)); plan.snack.forEach(g => walk(g.cats));
  Object.values(plan.meals).forEach(d => { walk(d.lunch); walk(d.dinner); });
});
[SW.foods, EXTRA].forEach(t => Object.entries(t).forEach(([n, f]) => { if (!FOOD[n.toLowerCase()]) addFood(n, f.group); }));
const ALIAS = {
  "olive oil": "Extra virgin olive oil", "oil": "Extra virgin olive oil",
  "eggs": "Hen's egg", "egg": "Hen's egg",
  "lentils": "Dried lentils", "chickpeas": "Dried chickpeas", "beans": "Dried beans", "peas": "Dried peas",
  "salmon": "Fresh salmon", "tuna": "Fresh tuna", "yogurt": "Whole milk yogurt (125 g)", "yoghurt": "Whole milk yogurt (125 g)",
  "milk": "Whole cow's milk", "ricotta": "Cow's milk ricotta cheese", "cottage cheese": "4% milkfat cottage cheese",
  "feta": "Feta cheese", "mozzarella": "Mozzarella cheese", "parmesan": "Parmesan cheese", "cheddar": "Cheddar cheese",
  "tofu": "Fresh tofu", "oats": "Oat flakes", "potato": "Potatoes", "sweet potato": "Sweet potatoes", "corn": "Canned corn",
  "tomato": "Tomatoes", "carrot": "Carrots", "onion": "Onions", "zucchini": "Zucchini", "courgette": "Zucchini",
  "aubergine": "Eggplants", "eggplant": "Eggplants", "bell pepper": "Bell peppers", "red pepper": "Bell peppers", "red peppers": "Bell peppers",
  "chicken": "Chicken breast", "turkey": "Turkey breast", "beef": "Lean beef", "pork": "Lean pork",
  "bread": "Wholewheat bread", "jam": "Jam", "peanut butter": "Creamy peanut butter", "chocolate": "Plain chocolate",
  "walnuts": "Dried walnuts", "cashews": "Cashew nuts", "pistachios": "Pistachio nuts", "spinach": "Spinach",
  "mayo": "Mayonnaise", "nut butter": "Nut butter", "almond butter": "Almond butter", "tortellini": "Tortellini/ravioli",
  "ravioli": "Tortellini/ravioli", "rice cakes": "Rice/corn cakes", "corn cakes": "Rice/corn cakes", "seitan": "Seitan",
  "garlic cloves": "Garlic", "garlic clove": "Garlic", "soya sauce": "Soy sauce", "tamari": "Soy sauce",
  "mushroom": "Mushrooms", "cucumber": "Cucumbers", "lettuce": "Lettuce", "rocket": "Arugula", "banana": "Bananas", "apple": "Apples",
};
Object.entries(ALIAS).forEach(([a, n]) => { const f = FOOD[n.toLowerCase()]; if (f) FOOD[a] = f; });
const FOOD_KEYS = Object.keys(FOOD).sort((a, b) => b.length - a.length);
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const FOOD_RE = FOOD_KEYS.map(k => [k, new RegExp(`(^|[^a-z])${escRe(k)}(s|es)?([^a-z]|$)`, "i")]);

function parseIngredient(text) {
  const t = text.trim();
  const hit = FOOD_RE.find(([, re]) => re.test(t));
  const food = hit ? FOOD[hit[0]] : null;
  const m = [...t.matchAll(/(\d+(?:[.,]\d+)?)\s*(kg|g|gr|grams?|ml|l|tsp|teaspoons?|tbsp|tablespoons?|eggs?|tubs?)?(?![a-z])/gi)].pop();
  let grams = null, qty = null;
  if (m) {
    const n = parseFloat(m[1].replace(",", "."));
    const u = (m[2] || "").toLowerCase();
    qty = { n, unit: m[2] || (food && food.group === "Eggs" ? "eggs" : "") };
    const tsp = !food ? 4 : food.name === "Jam" ? 10 : ((SW.foods[food.name] || EXTRA[food.name] || {}).tsp) || 4;
    if (/^(g|gr|grams?|ml)$/.test(u)) grams = n;
    else if (/^(kg|l)$/.test(u)) grams = n * 1000;
    else if (/^(tsp|teaspoons?)$/.test(u)) grams = n * tsp;
    else if (/^(tbsp|tablespoons?)$/.test(u)) grams = n * tsp * 3;
    else if (/^eggs?$/.test(u) || (!u && food && food.group === "Eggs")) grams = n * 60;
    else if (/^tubs?$/.test(u) || (!u && food && /tub/.test(food.name))) grams = n * 125;
  }
  const kcal = food && grams != null && KCAL[food.name] != null ? KCAL[food.name] * grams / 100 : null;
  return { text: t, food, grams, kcal, qty };
}
const fmtNum = n => (Math.round(n * 10) / 10).toString();
const splitIngredients = s => String(s || "").split(/[;\n]+/).map(x => x.trim()).filter(Boolean);

function recipeStats(r) {
  const servings = Math.max(1, parseFloat(r.servings) || 1);
  const parts = splitIngredients(r.ingredients).map(parseIngredient);
  const known = parts.filter(p => p.kcal != null);
  const kcal = known.length ? Math.round(known.reduce((s, p) => s + p.kcal, 0) / servings) : null;
  return { servings, parts, kcal, unknown: parts.length - known.length };
}

// ---------- swaps (scaled to each meal's own portion) ----------
const SW_ITEM = {};
Object.entries(SW.groups).forEach(([g, grp]) => grp.items.forEach(it => { SW_ITEM[it.id] = { ...it, group: g }; }));
const num = q => parseFloat(String(q).replace(",", "."));
const half = n => { const r = Math.round(n * 2) / 2, w = Math.floor(r); return ((w ? w : "") + (r % 1 ? "½" : "")) || "½"; };
function fmtAmt(v, unit) {
  if (unit === "g") return `${v < 20 ? Math.round(v) : Math.round(v / 5) * 5} g`;
  if (unit === "tsp") return `${half(v)} tsp`;
  if (unit === "eggs") { const n = Math.max(1, Math.round(v)); return `${n} ${n === 1 ? "egg" : "eggs"}`; }
  return `${fmtNum(v)} ${unit}`;
}
const swapCache = new Map();
function swapsFor(cat) {
  if (swapCache.has(cat)) return swapCache.get(cat);
  let out = null;
  const oil = cat.items.find(([n]) => n === SW.oil.food);
  if (oil && !isNaN(num(oil[1]))) {
    const f = num(oil[1]) / SW.oil.baseTsp;
    out = { sections: [{ title: "Instead of the oil", items: SW.oil.items.map(it => ({ name: it.name, q: fmtAmt(it.amount * f, it.unit) })) }],
            extras: SW.oil.extras };
  } else {
    const anchored = cat.items.map(([n, q]) => ({ q, it: SW_ITEM[SW.anchors[n]] })).filter(x => x.it);
    const base = anchored.find(x => !isNaN(num(x.q)));
    if (base) {
      const f = num(base.q) / base.it.amount, group = SW.groups[base.it.group];
      const have = new Set(anchored.map(x => x.it.id)), kinds = new Set(anchored.map(x => x.it.kind));
      const list = group.items.filter(it => it.showWhenInPlan || !have.has(it.id))
        .map(it => ({ name: it.name, q: fmtAmt(it.amount * f, it.unit), kind: it.kind }));
      const similar = list.filter(x => kinds.has(x.kind)), other = list.filter(x => !kinds.has(x.kind));
      const sections = [];
      if (similar.length) sections.push({ title: "Similar", items: similar });
      if (other.length) sections.push({ title: "Other " + group.label, items: other });
      if (sections.length) out = { sections, extras: null };
    }
  }
  swapCache.set(cat, out);
  return out;
}

// ---------- state ----------
const todayName = DAYS[(new Date().getDay() + 6) % 7];
let day = todayName;
let view = "day";
const expanded = new Set();
const picks = store.get("mealplan.picks", {});
Object.keys(picks).forEach(k => { if (DAYS.includes(k.split("|")[0])) { picks[(PLANS[0] || {}).id + "|" + k] = picks[k]; delete picks[k]; } });
const savePicks = () => store.set("mealplan.picks", picks);
let recipes = store.get("mealplan.recipes", []);
let recipesState = SCRIPT_URL ? "loading" : "off";
let scriptVersion = store.get("mealplan.scriptVersion", 1); // 2+ can update recipes
let inAppNav = false;

const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const slugify = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "recipe";
function withSlugs(list) {
  const seen = {};
  return list.map(r => {
    let s = slugify(r.name); seen[s] = (seen[s] || 0) + 1;
    if (seen[s] > 1) s += "-" + seen[s];
    return { ...r, mealId: String(r.mealId || "").split(/\s+—|\s+-\s/)[0].trim(), slug: s };
  });
}
recipes = withSlugs(recipes);
const recipesFor = id => recipes.filter(r => r.mealId === id);
const safeUrl = u => /^https?:\/\//i.test(String(u || "").trim()) ? String(u).trim() : "";

async function loadRecipes() {
  if (!SCRIPT_URL) return;
  try {
    const res = await fetch(SCRIPT_URL, { cache: "no-store" });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "failed");
    recipes = withSlugs(data.recipes || []);
    store.set("mealplan.recipes", data.recipes || []);
    scriptVersion = data.version || 1;
    store.set("mealplan.scriptVersion", scriptVersion);
    recipesState = "ok";
  } catch (e) {
    recipesState = recipes.length ? "stale" : "error";
  }
  route();
}

// ---------- day view ----------
function renderPeople() {
  const el = document.getElementById("people");
  el.classList.toggle("hidden", PLANS.length < 2);
  el.innerHTML = PLANS.map(x => `<button data-person="${esc(x.id)}" class="${x === person ? "on" : ""}" aria-pressed="${x === person}">${esc(x.label)}</button>`).join("");
}

function renderDays() {
  document.getElementById("days").innerHTML = DAYS.map(d =>
    `<button data-day="${d}" class="${d === day ? "on" : ""}"><b>${d.slice(0,3)}</b><small>${d === todayName ? "today" : "&nbsp;"}</small></button>`
  ).join("");
}

function recipesBlock(id) {
  const list = recipesFor(id);
  const key = `${id}|recipes`;
  if (recipesState === "off") return "";
  if (!list.length) {
    const msg = recipesState === "loading" ? "Loading recipes…" : recipesState === "error" ? "Couldn't load recipes" : "No recipes yet";
    return `<div class="cat recipes-cat"><div class="rowline"><div class="row muted"><span class="rdot">★</span><span class="cname">Recipes</span><span class="detail">${msg}</span></div>${acts("")}</div></div>`;
  }
  const open = expanded.has(key);
  return `<div class="cat recipes-cat ${open ? "open" : ""}">
    <div class="rowline"><button class="row" data-toggle="${esc(key)}" aria-expanded="${open}">
      <span class="rdot">★</span><span class="cname">Recipes</span>
      <span class="detail">${list.length} ${list.length === 1 ? "recipe" : "recipes"}</span>
    </button>${acts(expBtn(key, open, "recipes"))}</div>
    ${open ? `<div class="drawer rlist">${list.map(r => {
      const st = recipeStats(r), photo = safeUrl(r.photo);
      return `<a class="rcard" href="#recipe-${esc(r.slug)}" data-inapp="1">
        ${photo ? `<img src="${esc(photo)}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="noimg">${groupIcon(MEAL_INFO[id] ? MEAL_INFO[id].cats[0].name : "")}</span>`}
        <span class="rname">${esc(r.name)}</span>
        <span class="rkcal">${st.kcal != null ? `~${st.kcal} kcal` : ""}</span>
      </a>`;
    }).join("")}</div>` : ""}
  </div>`;
}

// Square buttons at the end of a row, styled alike: expand (chevron) or swaps (⇄).
function expBtn(key, open, label) {
  return `<button class="sqbtn ${open ? "on" : ""}" data-toggle="${esc(key)}" aria-expanded="${open}" aria-label="${open ? "Hide" : "Show"} ${esc(label)} options" title="${open ? "Hide" : "Show"} options"><svg class="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
}
function swapBtn(key, open, label) {
  return `<button class="sqbtn ${open ? "on" : ""}" data-toggle="${esc(key)}" aria-expanded="${open}" aria-label="Swaps for ${esc(label)}" title="Swaps">⇄</button>`;
}
// One button per row, in one column; the slot stays even when empty so the text lines up.
function acts(btn) {
  return `<div class="acts">${btn}</div>`;
}

function renderMeals() {
  document.getElementById("meals").innerHTML = MEALS.map(m => {
    const cats = categoriesFor(day, m.key);
    const id = mealIdOf(day, m.key);
    const body = cats.map(c => {
      const cid = `${person.id}|${day}|${m.key}|${c.name}`;
      const picked = picks[cid];
      const sw = swapsFor(c), sid = cid + "|swap", sopen = !!sw && expanded.has(sid);
      const swapItems = sw ? sw.sections.flatMap(x => x.items) : [];
      const single = c.items.length === 1;
      const open = !single && expanded.has(cid);
      let right;
      if (picked) {
        const q = (c.items.find(i => i[0] === picked) || [, (swapItems.find(x => x.name === picked) || {}).q || ""])[1];
        right = `<span class="detail chosen">✓ ${esc(picked)} · <b>${esc(q)}</b></span>`;
      }
      else if (single) right = `<span class="detail">${esc(c.items[0][0])} · <b>${esc(c.items[0][1])}</b></span>`;
      else right = `<span class="detail">${c.items.length} options</span>`;
      // Rows with options: one expand button; the swaps show inside the same drawer, under the options.
      // Rows with a single food but swaps (tofu, oil): one ⇄ button. Rows with neither: no button.
      const key = !single ? cid : sw ? sid : null, isOpen = !single ? open : sopen;
      const tag = key ? "button" : "div";
      const row = `<div class="rowline"><${tag} class="row" ${key ? `data-toggle="${esc(key)}" aria-expanded="${isOpen}"` : ""}>
          ${groupIcon(c.name)}<span class="cname">${esc(c.name)}</span>${right}
        </${tag}>${acts(!single ? expBtn(cid, open, c.name) : sw ? swapBtn(sid, sopen, c.name) : "")}</div>`;
      const clear = picked ? ` · <button data-clear="${esc(cid)}">clear choice</button>` : "";
      const swapHtml = sw ? `${sw.sections.map(sec => `<div class="swap-h">${esc(sec.title)}</div>
            <div class="items">${sec.items.map(x => `<button class="item ${picked === x.name ? "picked" : ""}" data-pick="${esc(cid)}" data-name="${esc(x.name)}"><span class="n">${esc(x.name)}</span><span class="q">${esc(x.q)}</span></button>`).join("")}</div>`).join("")}
          ${sw.extras ? `<div class="swap-h">Add freely, on top</div><p class="extras">${sw.extras.map(esc).join(" · ")}</p>` : ""}` : "";
      const swapPanel = single && sopen ? `<div class="drawer swaps">${swapHtml}
          <div class="drawer-foot">Amounts match this meal's portion${picked ? clear : ""}</div></div>` : "";
      const list = open ? `<div class="drawer">
          <div class="items">
            ${c.items.map(([n, q]) => `<button class="item ${picked === n ? "picked" : ""}" data-pick="${esc(cid)}" data-name="${esc(n)}"><span class="n">${esc(n)}</span><span class="q">${esc(q)}</span></button>`).join("")}
          </div>
          ${sw ? `<div class="swaps-in"><div class="swap-title">⇄ Or swap for <span>· amounts match this portion</span></div>${swapHtml}</div>` : ""}
          <div class="drawer-foot">Pick one${clear}</div>
        </div>` : "";
      return `<div class="cat ${picked ? "has-pick" : ""} ${open || sopen ? "open" : ""}">${row}${list}${swapPanel}</div>`;
    }).join("");
    const anyOpen = cats.some(c => expanded.has(`${person.id}|${day}|${m.key}|${c.name}`));
    return `<article class="meal" style="--c:${m.color}">
      <div class="meal-head"><h2>${m.title}</h2>
        <button class="all" data-all="${m.key}">${anyOpen ? "Collapse all" : "Expand all"}</button></div>
      <div class="cats">${body}${recipesBlock(id)}</div>
    </article>`;
  }).join("");
}

function renderWeek() {
  const names = cats => cats.map(c => esc(c.name)).join(" · ");
  document.getElementById("week-table").innerHTML =
    `<thead><tr><th></th><th>Breakfast</th><th>Lunch</th><th>Snack</th><th>Dinner</th></tr></thead><tbody>` +
    DAYS.map(d => `<tr class="${d === todayName ? "today" : ""}">
      <th><button data-goto="${d}">${d}</button></th>
      ${MEALS.map(m => `<td>${names(categoriesFor(d, m.key))}</td>`).join("")}
    </tr>`).join("") + `</tbody>`;
}

// ---------- recipe page ----------
function renderRecipe(slug) {
  const r = recipes.find(x => x.slug === slug);
  const el = document.getElementById("recipe-view");
  if (!r) {
    el.innerHTML = `<button class="back" data-back="1">← Back</button>
      <div class="empty">${recipesState === "loading" ? "Loading recipe…" : "This recipe wasn't found. It may have been renamed or removed in the sheet."}</div>`;
    return;
  }
  const info = MEAL_INFO[r.mealId];
  const st = recipeStats(r);
  const planPortion = food => {
    if (!info || !food) return "";
    for (const c of info.cats) { const it = c.items.find(i => i[0] === food.name); if (it) return it[1]; }
    return "";
  };
  const photo = safeUrl(r.photo), link = safeUrl(r.link);
  el.innerHTML = `<button class="back" data-back="1">← Back</button>
    <article class="recipe">
      ${photo ? `<img class="hero" src="${esc(photo)}" alt="${esc(r.name)}" onerror="this.remove()">` : ""}
      <div class="rbody">
        <h1>${esc(r.name)}</h1>
        <div class="rmeta">
          ${info ? `<span class="pill" style="--c:var(--${info.meal})">${mealLabel(info)}</span>`
                 : `<span class="pill warn">Not part of this plan</span>`}
        </div>
        <div class="facts">
          <div><b>${st.kcal != null ? `~${st.kcal}` : "–"}</b><span>kcal per serving${st.unknown && st.kcal != null ? `*` : ""}</span></div>
          <div><b>${st.servings}</b><span>${st.servings === 1 ? "serving" : "servings"}</span></div>
        </div>
        <h2>Ingredients <small>per serving</small></h2>
        <ul class="ing">${st.parts.map(p => {
          const per = p.qty ? `${fmtNum(p.qty.n / st.servings)}${p.qty.unit ? " " + p.qty.unit : ""}` : "";
          const plan = planPortion(p.food);
          return `<li>${p.food ? foodIcon(p.food) : `<span class="px blank"></span>`}
            <span class="itext">${esc(p.text)}</span>
            <span class="iper">${per ? `<b>${per}</b>` : ""}${plan ? `<small>plan: ${esc(plan)}</small>` : ""}</span></li>`;
        }).join("")}</ul>
        ${st.unknown && st.kcal != null ? `<p class="fine">* ${st.unknown} ingredient${st.unknown > 1 ? "s" : ""} not counted (not in the plan's food list or no amount).</p>` : ""}
        ${r.steps ? `<h2>Steps</h2><p class="pre">${esc(r.steps)}</p>` : ""}
        ${r.notes ? `<h2>Notes</h2><p class="pre">${esc(r.notes)}</p>` : ""}
        ${link ? `<p><a class="ext" href="${esc(link)}" target="_blank" rel="noopener">Original recipe ↗</a></p>` : ""}
        ${info ? `<p class="fine">On the plan: ${info.cats.map(c => esc(c.name)).join(" + ")}. Calories are rough estimates.</p>` : ""}
        ${SCRIPT_URL ? `<div class="remove" id="remove-box"><div class="rmbtns">
          ${scriptVersion >= 2 ? `<button class="rm plain" data-edit="${esc(r.slug)}">Edit recipe</button>` : ""}
          <button class="rm" data-remove="${esc(r.slug)}">Remove recipe</button></div></div>` : ""}
      </div>
    </article>`;
}

function askRemove(slug) {
  const r = recipes.find(x => x.slug === slug);
  const needPass = !store.get("mealplan.passcode", "");
  document.getElementById("remove-box").innerHTML = `
    <p class="rmq">Remove <b>${esc(r.name)}</b>? It's deleted from your sheet, and its photo goes to Drive's trash.</p>
    ${needPass ? `<label class="rmpass">Passcode<input id="rm-pass" type="password" autocomplete="current-password"></label>` : ""}
    <p class="error hidden" id="rm-error"></p>
    <div class="rmbtns"><button class="rm danger" data-confirm-remove="${esc(slug)}">Yes, remove</button>
    <button class="rm plain" data-cancel-remove="1">Cancel</button></div>`;
}

async function removeRecipe(slug, btn) {
  const r = recipes.find(x => x.slug === slug);
  const fail = msg => {
    const err = document.getElementById("rm-error");
    if (err) { err.textContent = msg; err.classList.remove("hidden"); }
    btn.disabled = false; btn.textContent = "Yes, remove";
  };
  if (!r) return;
  if (!r.row) { loadRecipes(); return fail("Still syncing with the sheet. Try again in a few seconds."); }
  const passInput = document.getElementById("rm-pass");
  const passcode = store.get("mealplan.passcode", "") || (passInput ? passInput.value.trim() : "");
  if (!passcode) return fail("Enter your passcode.");
  btn.disabled = true; btn.textContent = "Removing…";
  try {
    const res = await fetch(SCRIPT_URL, { method: "POST", body: JSON.stringify({ passcode, action: "delete", row: r.row, name: r.name }) });
    const data = await res.json();
    if (!data.ok) {
      if (data.error === "wrong-passcode") { store.del("mealplan.passcode"); askRemove(slug); return fail("That passcode doesn't match the PASSCODE in your sheet's script settings."); }
      if (data.error === "not-found") { loadRecipes(); return fail("This recipe changed in the sheet meanwhile. Refreshing; try again in a moment."); }
      if (data.error === "no-passcode-set") return fail("Your sheet's script has no PASSCODE yet.");
      return fail(/delete|unknown/i.test(data.error) ? "Your sheet's script needs updating before it can remove recipes." : "Couldn't remove: " + data.error);
    }
    store.set("mealplan.passcode", passcode);
    const raw = store.get("mealplan.recipes", []).filter(x => !(x.row === r.row && x.name === r.name));
    store.set("mealplan.recipes", raw);
    recipes = recipes.filter(x => x !== r);
    if (inAppNav && history.length > 1) history.back(); else location.hash = "";
    loadRecipes();
  } catch (e) {
    fail(e.message === "Failed to fetch" ? "No connection to the sheet. Check your internet and try again." : e.message);
  }
}

// ---------- add page ----------
let photoData = null;
function renderAdd(editSlug) {
  const el = document.getElementById("add-view");
  const mode = editSlug ? "edit:" + editSlug : "add";
  const editing = editSlug ? recipes.find(x => x.slug === editSlug) : null;
  if (editSlug && !editing) {
    el.dataset.ready = "";
    el.innerHTML = `<button class="back" data-back="1">← Back</button><div class="empty">${recipesState === "loading" ? "Loading recipe…" : "This recipe wasn't found."}</div>`;
    return;
  }
  if (el.dataset.ready === mode) return;
  el.dataset.ready = mode;
  photoData = null;
  const options = MEALS.map(m => `<optgroup label="${m.title}">${
    Object.values(MEAL_INFO).filter(i => i.meal === m.key).map(i =>
      `<option value="${i.id}">${m.key === "snack" ? "Snack" : m.title} · ${dayRange(i.days)} · ${i.cats.filter(c => !["Vegetables","Oil"].includes(c.name)).map(c => c.name).join(" + ")}</option>`).join("")
  }</optgroup>`).join("");
  const preId = mealIdOf(day, nextMealKey());
  el.innerHTML = `<button class="back" data-back="1">← Back</button>
    <form class="addform" id="addform" novalidate data-edit="${editing ? esc(editing.slug) : ""}">
      <h1>${editing ? "Edit recipe" : "Add a recipe"}</h1>
      ${SCRIPT_URL ? "" : `<p class="notice">Saving isn't connected yet: the recipes sheet script still needs to be set up.</p>`}
      <label>Name<input name="name" required autocomplete="off" placeholder="Lentil & carrot stew"></label>
      <label>Which meal is it for?<select name="mealId" required>${options}</select></label>
      <p class="hint" id="meal-hint"></p>
      <label>Servings<input name="servings" type="number" min="1" step="1" value="1" inputmode="numeric"></label>
      <label>Ingredients<textarea name="ingredients" rows="5" required placeholder="dried lentils 260 g&#10;carrots 300 g&#10;onions 100 g&#10;olive oil 6 tsp"></textarea></label>
      <p class="hint">One per line (or separated by ;), with amounts for the whole recipe.</p>
      <div id="ing-preview" class="ing-preview"></div>
      <label>Steps<textarea name="steps" rows="5"></textarea></label>
      <label>Notes<textarea name="notes" rows="2"></textarea></label>
      <label>Link to original recipe<input name="link" type="url" inputmode="url" placeholder="https://…"></label>
      <label>${editing && safeUrl(editing.photo) ? "Replace photo" : "Photo"}<input name="photo" type="file" accept="image/*"></label>
      <img id="photo-preview" class="photo-preview hidden" alt="">
      <label id="pass-label" class="${store.get("mealplan.passcode", "") ? "hidden" : ""}">Passcode <small>(the one you set in the sheet's script; asked once per device)</small><input name="passcode" type="password" autocomplete="current-password"></label>
      <p class="error hidden" id="add-error"></p>
      <button class="save" type="submit" id="save-btn">${editing ? "Save changes" : "Save recipe"}</button>
    </form>`;
  const form = el.querySelector("form");
  form.mealId.value = preId;
  if (editing) {
    if (MEAL_INFO[editing.mealId]) form.mealId.value = editing.mealId;
    form.name.value = editing.name || "";
    form.servings.value = parseFloat(editing.servings) || 1;
    form.ingredients.value = splitIngredients(editing.ingredients).join("\n");
    form.steps.value = editing.steps || "";
    form.notes.value = editing.notes || "";
    form.link.value = editing.link || "";
    const cur = safeUrl(editing.photo);
    if (cur) { const prev = document.getElementById("photo-preview"); prev.src = cur; prev.classList.remove("hidden"); }
  }
  const updateHint = () => {
    const i = MEAL_INFO[form.mealId.value];
    document.getElementById("meal-hint").textContent = `${mealLabel(i)} · ${i.cats.map(c => c.name).join(" + ")}`;
  };
  updateHint();
  form.mealId.addEventListener("change", () => { updateHint(); updatePreview(); });
  const updatePreview = () => {
    const st = recipeStats({ ingredients: form.ingredients.value, servings: form.servings.value });
    const box = document.getElementById("ing-preview");
    if (!st.parts.length) { box.innerHTML = ""; return; }
    box.innerHTML = `<div class="chips">${st.parts.map(p => `<span class="chip ${p.food ? "" : "unk"}">${p.food ? foodIcon(p.food) : ""}${esc(p.food ? p.food.name : p.text)}</span>`).join("")}</div>
      <div class="hint">${st.kcal != null ? `≈ ${st.kcal} kcal per serving` : "Add amounts to estimate calories"}${st.unknown ? ` · ${st.unknown} not recognised` : ""}</div>`;
  };
  form.ingredients.addEventListener("input", updatePreview);
  updatePreview();
  form.servings.addEventListener("input", updatePreview);
  form.photo.addEventListener("change", async () => {
    photoData = null;
    const prev = document.getElementById("photo-preview");
    const f = form.photo.files[0];
    if (!f) { if (!editing || !safeUrl(editing.photo)) prev.classList.add("hidden"); else prev.src = safeUrl(editing.photo); return; }
    try {
      photoData = await shrinkPhoto(f);
      prev.src = "data:image/jpeg;base64," + photoData;
      prev.classList.remove("hidden");
    } catch (e) { showError("That photo couldn't be read. Try another one."); }
  });
  form.addEventListener("submit", e => { e.preventDefault(); saveRecipe(form); });
}

function nextMealKey() {
  const h = new Date().getHours();
  return h < 11 ? "breakfast" : h < 15 ? "lunch" : h < 18 ? "snack" : "dinner";
}

function shrinkPhoto(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 1600, s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.85).split(",")[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("bad image")); };
    img.src = url;
  });
}

function showError(msg) {
  const e = document.getElementById("add-error");
  e.textContent = msg; e.classList.toggle("hidden", !msg);
}

async function saveRecipe(form) {
  showError("");
  const v = name => form[name].value.trim();
  if (!v("name") || !v("ingredients")) return showError("Add at least a name and the ingredients.");
  if (!SCRIPT_URL) return showError("Saving isn't connected yet.");
  const passcode = store.get("mealplan.passcode", "") || v("passcode");
  if (!passcode) return showError("Enter your passcode.");
  const editSlug = form.dataset.edit;
  const editing = editSlug ? recipes.find(x => x.slug === editSlug) : null;
  if (editSlug && (!editing || !editing.row)) { loadRecipes(); return showError("Still syncing with the sheet. Try again in a few seconds."); }
  const btn = document.getElementById("save-btn");
  const idleText = btn.textContent;
  btn.disabled = true; btn.textContent = photoData ? "Uploading photo…" : "Saving…";
  const recipe = { name: v("name"), mealId: form.mealId.value, servings: v("servings") || "1",
    ingredients: splitIngredients(form.ingredients.value).join("; "), steps: v("steps"), notes: v("notes"), link: v("link") };
  try {
    const photo = photoData ? { data: photoData, mimeType: "image/jpeg" } : null;
    const payload = editing ? { passcode, action: "update", row: editing.row, name: editing.name, recipe, photo } : { passcode, recipe, photo };
    const res = await fetch(SCRIPT_URL, { method: "POST", body: JSON.stringify(payload) });
    const data = await res.json();
    if (!data.ok) {
      if (data.error === "wrong-passcode") {
        store.del("mealplan.passcode");
        document.getElementById("pass-label").classList.remove("hidden");
        throw new Error("That passcode doesn't match the PASSCODE in your sheet's script settings.");
      }
      if (data.error === "not-found") { loadRecipes(); throw new Error("This recipe changed in the sheet meanwhile. Refreshing; try again in a moment."); }
      throw new Error(data.error === "no-passcode-set"
        ? "Your Google sheet's script has no PASSCODE yet, so nothing can be saved. Add it in Apps Script → Project Settings (gear) → Script properties, then try again here."
        : "Couldn't save: " + data.error);
    }
    store.set("mealplan.passcode", passcode);
    let raw = store.get("mealplan.recipes", []), slug;
    if (editing) {
      const saved = { ...recipe, row: editing.row, photo: data.photo != null ? data.photo : editing.photo };
      raw = raw.map(x => (x.row === editing.row && x.name === editing.name ? saved : x));
      store.set("mealplan.recipes", raw);
      recipes = withSlugs(raw);
      slug = (recipes.find(x => x.row === editing.row) || {}).slug;
    } else {
      raw = [...raw, { ...recipe, photo: data.photo || "" }];
      store.set("mealplan.recipes", raw);
      recipes = withSlugs(raw);
      slug = recipes[recipes.length - 1].slug;
    }
    const saved = recipe;
    resetAdd();
    expanded.add(`${saved.mealId}|recipes`);
    if (editing && inAppNav && history.length > 1) {
      // Came here from the recipe page: step back to it (so Back later returns to the plan).
      pendingSlug = slug;
      history.back();
    } else {
      location.replace("#recipe-" + slug);
    }
    loadRecipes();
  } catch (e) {
    showError(e.message === "Failed to fetch" ? "No connection to the sheet. Check your internet and try again." : e.message);
  } finally {
    btn.disabled = false; btn.textContent = idleText;
  }
}
function resetAdd() { photoData = null; delete document.getElementById("add-view").dataset.ready; }

// ---------- routing ----------
function show(id) {
  ["main-view", "recipe-view", "add-view"].forEach(v => document.getElementById(v).classList.toggle("hidden", v !== id));
  document.getElementById("addbar").classList.toggle("hidden", id !== "main-view");
}
function route() {
  const h = location.hash.slice(1);
  if (h.startsWith("recipe-")) { renderRecipe(h.slice(7)); show("recipe-view"); }
  else if (h === "add") { renderAdd(); show("add-view"); }
  else if (h.startsWith("edit-")) { renderAdd(h.slice(5)); show("add-view"); }
  else {
    show("main-view");
    document.getElementById("day-view").classList.toggle("hidden", view !== "day");
    document.getElementById("week-view").classList.toggle("hidden", view !== "week");
    document.getElementById("v-day").classList.toggle("on", view === "day");
    document.getElementById("v-week").classList.toggle("on", view === "week");
    renderPeople(); renderDays(); renderMeals(); renderWeek();
    document.getElementById("units").innerHTML = (P.units || []).map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join("");
  }
}
let lastScroll = 0, pendingSlug = null;
window.addEventListener("hashchange", () => {
  if (pendingSlug) {
    const want = "recipe-" + pendingSlug;
    pendingSlug = null;
    if (location.hash.slice(1) !== want) { location.replace("#" + want); return; }
  }
  const h = location.hash.slice(1);
  route();
  if (!h) requestAnimationFrame(() => window.scrollTo(0, lastScroll)); else window.scrollTo(0, 0);
});

document.addEventListener("click", e => {
  const a = e.target.closest("a[data-inapp]");
  if (a) { inAppNav = true; lastScroll = window.scrollY; return; }
  const t = e.target.closest("button");
  if (!t) return;
  if (t.dataset.back) {
    if (inAppNav && history.length > 1) history.back(); else location.hash = "";
    return;
  }
  if (t.dataset.edit) { inAppNav = true; location.hash = "edit-" + t.dataset.edit; return; }
  if (t.dataset.remove) { askRemove(t.dataset.remove); return; }
  if (t.dataset.confirmRemove) { removeRecipe(t.dataset.confirmRemove, t); return; }
  if (t.dataset.cancelRemove) { route(); return; }
  if (t.id === "addbtn") { inAppNav = true; lastScroll = window.scrollY; location.hash = "add"; return; }
  if (t.dataset.person) { const pp = PLANS.find(x => x.id === t.dataset.person); if (pp && pp !== person) { usePerson(pp); resetAdd(); route(); } return; }
  if (t.dataset.day) { day = t.dataset.day; route(); }
  else if (t.dataset.pick) {
    const id = t.dataset.pick, n = t.dataset.name;
    if (picks[id] === n) delete picks[id]; else picks[id] = n;
    savePicks(); route();
  }
  else if (t.dataset.clear) { delete picks[t.dataset.clear]; savePicks(); route(); }
  else if (t.dataset.toggle) { const id = t.dataset.toggle; expanded.has(id) ? expanded.delete(id) : expanded.add(id); route(); }
  else if (t.dataset.all) {
    const ids = categoriesFor(day, t.dataset.all).filter(c => c.items.length > 1).map(c => `${person.id}|${day}|${t.dataset.all}|${c.name}`);
    const anyOpen = ids.some(id => expanded.has(id));
    ids.forEach(id => anyOpen ? expanded.delete(id) : expanded.add(id)); route();
  }
  else if (t.dataset.goto) { day = t.dataset.goto; view = "day"; route(); window.scrollTo(0, 0); }
  else if (t.id === "v-day") { view = "day"; route(); }
  else if (t.id === "v-week") { view = "week"; route(); }
});

route();
loadRecipes();
}
