// Tiny pixel icons, one per food group. Each sprite is a 10x10 grid; each letter is a colour.
(function () {
  const C = {
    k: "#3b2f2a", r: "#e04a3a", R: "#ff8f7a", d: "#a8322a", g: "#3f8f3a", G: "#86c96f",
    o: "#f08a24", O: "#ffc06b", y: "#f2c14c", Y: "#fff0a6", b: "#9a6332", B: "#d39a5c",
    n: "#5e3b1d", w: "#ffffff", W: "#ecebe6", s: "#a9a59b", u: "#4a7fc1", U: "#a9cdf2",
    m: "#c8563f", p: "#ee9c84", c: "#cdd6da", K: "#1f1a18", q: "#fbf1d3", Q: "#f3dfa8", e: "#c9a96a",
  };
  const S = {
    fruit: [
      ".....g....", "....gG....", "..rrnrr...", ".rRrrrrrr.", ".rRrrrrrr.",
      ".rrrrrrrr.", ".rrrrrrrd.", "..rrrrrd..", "...rddr...", "..........",
    ],
    veg: [  // lettuce, carrot and tomato
      ".GG....g.g", "GgGG....gG", "GGgGG..oo.", "GgGgG.oOo.", ".GGgGooo..",
      ".GgGoOrrr.", "..GorRrrrr", "..oorRrrrd", "..o..rrrd.", "......dd..",
    ],
    legumes: [
      "..........", "...bbbb...", "..bBBbbb..", ".bBbbbbbb.", ".bbbb..bb.",
      ".bbbb.....", ".nbbbbbb..", "..nnbbbb..", "....nnn...", "..........",
    ],
    grains: [
      "....y.....", "...yYy....", "...yyy....", "..yYyYy...", "...yyy....",
      "..yYyYy...", "...yyy....", "....b.....", "....b.....", "....b.....",
    ],
    flakes: [
      "..........", "..y.O.y...", ".yOyByOy..", "uuuuuuuuuu", "uUUUUUUUUu",
      ".uUUUUUUu.", "..uuuuuu..", "...uuuu...", "..........", "..........",
    ],
    pseudo: [
      "..........", "..........", "..........", "....Y.....", "...ywy....",
      "..wyYyw...", ".yBywyBy..", "yBwyYywBy.", "BBBBBBBBB.", "..........",
    ],
    pasta: [
      "..........", "......yYy.", ".....yYyy.", "....yOyy..", "...yYyy...",
      "..yOyy....", ".yYyy.....", ".yyy......", "..........", "..........",
    ],
    bread: [
      "..........", "..bbbbbb..", ".bBBBBBBb.", "bBYYYYYYBb", "bBYYYYYYBb",
      ".bYYYYYYb.", ".bYYYYYYb.", ".bYYYYYYb.", ".bbbbbbbb.", "..........",
    ],
    jam: [
      "...ssss...", "..ssssss..", "..kkkkkk..", ".rRrrrrrr.", ".rRrrrrrr.",
      ".rRwwwwrr.", ".rRwwwwrr.", ".rrrrrrrr.", "..dddddd..", "..........",
    ],
    spread: [
      "...ssss...", "..ssssss..", "..kkkkkk..", ".bBbbbbbb.", ".bBbbbbbb.",
      ".bBwwwwbb.", ".bBwwwwbb.", ".bbbbbbbb.", "..nnnnnn..", "..........",
    ],
    choc: [
      "..........", ".nnnnnnnn.", ".nbnbnbnn.", ".nnnnnnnn.", ".nbnbnbnn.",
      ".nnnnnnnn.", ".wwwwwwww.", ".uuuuuuuu.", ".uuuuuuuu.", "..........",
    ],
    milk: [
      "...ssss...", "..sUUUUs..", ".swwwwwws.", ".swwwwwws.", ".suuuuuus.",
      ".suUUUUus.", ".suuuuuus.", ".swwwwwws.", ".ssssssss.", "..........",
    ],
    cheese: [
      "..........", ".......yy.", ".....yyYy.", "...yyYYyy.", ".yyYYyyYy.",
      ".yyyyyyyy.", ".yOyyyOyy.", ".yyyOyyyy.", ".OOOOOOOO.", "..........",
    ],
    seeds: [
      "..........", "..n....b..", ".nb...bB..", "..n....b..", ".....n....",
      "....nb....", ".b...n..n.", "bB.....nb.", ".b......n.", "..........",
    ],
    nuts: [
      "....g.....", "...gGg....", "..bbbbb...", ".bBBbbbb..", ".bBbbbbbn.",
      ".bbbbbbbn.", ".bbbbbbnn.", "..nbbbnn..", "...nnnn...", "..........",
    ],
    oil: [
      "....kk....", "....yy....", "....yy....", "...yyyy...", "..yYyyyy..",
      "..yYyyyy..", "..yYgggy..", "..yygGgy..", "..yyyyyy..", "..........",
    ],
    meat: [
      "..........", "....mmmm..", "...mpmmmm.", "...mpmmmm.", "....mmmmm.",
      "....mmmm..", "...ws.....", "..ws......", ".wws......", "..s.......",
    ],
    fish: [
      "..........", "..........", "u...uuuu..", "uu.uUUUUu.", ".uuUUUUUku",
      "uu.uUUUUu.", "u...uuuu..", "..........", "..........", "..........",
    ],
    canfish: [
      "..........", ".cccccccc.", ".ssssssss.", ".cuuuuuuc.", ".cuwwwwuc.",
      ".cuuuuuuc.", ".ssssssss.", ".cccccccc.", "..........", "..........",
    ],
    egg: [
      "..........", "...ssss...", "..swwwws..", ".swwwwwws.", ".swwyywws.",
      ".swyOyyws.", ".swyyyyws.", ".swwyywws.", "..ssssss..", "..........",
    ],
    tofu: [
      "..........", "..........", "..qqqqqe..", "..qQQQQe..", "..qQQQQe..",
      "..qQQQQe..", "uueeeeeeuu", ".uUUUUUUu.", "..uuuuuu..", "..........",
    ],
    garlic: [
      "..........", "...e......", "...qe.....", "..qYqe..e.", "..qYqe..qe",
      ".qYqqe.qYe", ".qYqqe.qYe", ".qqqe..qqe", "..eee...ee", "..........",
    ],
    soy: [
      "....rr....", "....rr....", "....KK....", "...KKKK...", "..KKKKKK..",
      "..KsKKKK..", "..KwwwwK..", "..KwwwwK..", "..KKKKKK..", "..........",
    ],
    potato: [
      "..........", "..........", "...BBBB...", "..BbBBBBB.", ".BBBBBbBB.",
      ".BbBBBBBB.", ".BBBBBBbB.", "..BBBBBB..", "...BBBB...", "..........",
    ],
    burger: [
      "..........", "..BBBBBB..", ".BBYBBYBB.", ".BBBBBBBB.", ".gGgGgGgg.",
      ".nnnnnnnn.", ".nbnnnbnn.", ".BBBBBBBB.", "..BBBBBB..", "..........",
    ],
  };
  const GROUP_ICON = {
    "Cereals products": "flakes", "Cereals": "grains", "Pseudocereals": "pseudo", "Pasta": "pasta",
    "Bread": "bread", "Jelly": "jam", "Sweet spreads": "spread", "Chocolate": "choc",
    "Milk": "milk", "Yogurt/Milk": "milk", "Cheese and dairy products": "cheese",
    "Seeds": "seeds", "Nuts": "nuts", "Fresh fruit": "fruit", "Vegetables": "veg",
    "Dried legumes": "legumes", "Legume based vegetable main courses": "burger",
    "Legume based dairy-free cheese": "tofu", "Oil": "oil", "Fresh meats": "meat",
    "Fresh fish": "fish", "Preserved fish": "canfish", "Eggs": "egg", "Corn or potatoes": "potato",
  };
  const cache = {};
  function svg(key) {
    if (cache[key]) return cache[key];
    const rows = S[key] || [];
    let rects = "";
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (C[ch]) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${C[ch]}"/>`;
    }));
    return (cache[key] = `<svg class="px" viewBox="0 0 10 10" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`);
  }
  // A few foods get their own icon instead of their group's.
  const FOOD_ICON = { "Garlic": "garlic", "Soy sauce": "soy" };
  window.groupIcon = name => (GROUP_ICON[name] ? svg(GROUP_ICON[name]) : "");
  window.foodIcon = food => (food && FOOD_ICON[food.name] ? svg(FOOD_ICON[food.name]) : groupIcon(food && food.group));
})();
