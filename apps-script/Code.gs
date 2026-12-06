/**
 * Meal plan recipes: the bridge between the app and the "Meal plan recipes" sheet.
 *
 * Setup (once): paste this into Extensions → Apps Script of the sheet, set a
 * script property named PASSCODE (Project Settings → Script properties), then
 * Deploy → New deployment → Web app, Execute as: Me, Who has access: Anyone.
 *
 * GET  → { ok, recipes: [...] }            reading is open (recipes are not secret)
 * POST → { passcode, action: "check" }     checks the passcode
 * POST → { passcode, recipe, photo? }      adds a recipe row (and saves the photo)
 * POST → { passcode, action: "update", row, name, recipe, photo? }
 *                                          rewrites that row (if its name still matches);
 *                                          a new photo replaces the old one (old goes to trash)
 * POST → { passcode, action: "delete", row, name }
 *                                          removes that row (if its name still matches)
 *                                          and moves its photo to Drive's trash
 */

const PHOTO_FOLDER = 'Meal plan recipe photos';
const HEADERS = ['Name', 'Meal ID', 'Servings', 'Ingredients', 'Steps', 'Notes', 'Link', 'Photo', 'Added'];

function doGet() {
  return json({ ok: true, version: 2, recipes: readRecipes() });  // version 2: supports update
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    const passcode = PropertiesService.getScriptProperties().getProperty('PASSCODE');
    if (!passcode) return json({ ok: false, error: 'no-passcode-set' });
    if (String(body.passcode || '') !== passcode) return json({ ok: false, error: 'wrong-passcode' });
    if (body.action === 'check') return json({ ok: true });
    if (body.action === 'delete') return deleteRecipe(Number(body.row), String(body.name || ''));

    const r = body.recipe || {};
    if (!clean(r.name) || !clean(r.mealId) || !clean(r.ingredients)) {
      return json({ ok: false, error: 'missing-fields' });
    }
    if (body.action === 'update') return updateRecipe(Number(body.row), String(body.name || ''), r, body.photo);

    const photo = body.photo && body.photo.data ? savePhoto(body.photo, r.name) : '';
    const values = {
      'Name': clean(r.name),
      'Meal ID': clean(r.mealId),
      'Servings': Number(r.servings) > 0 ? Number(r.servings) : 1,
      'Ingredients': clean(r.ingredients),
      'Steps': clean(r.steps),
      'Notes': clean(r.notes),
      'Link': clean(r.link),
      'Photo': photo,
      'Added': new Date(),
    };

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const sheet = getSheet();
      const head = ensureHeaders(sheet);
      sheet.appendRow(head.map(h => (h in values ? values[h] : '')));
    } finally {
      lock.releaseLock();
    }
    return json({ ok: true, photo: photo });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function getSheet() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
}

/** Adds any missing columns (e.g. Photo, Added) to the header row; returns the headers. */
function ensureHeaders(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const head = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  if (head.length === 1 && head[0] === '') head.length = 0;
  HEADERS.forEach(h => {
    if (head.indexOf(h) === -1) {
      head.push(h);
      sheet.getRange(1, head.length).setValue(h);
    }
  });
  return head;
}

function readRecipes() {
  const sheet = getSheet();
  const rows = sheet.getDataRange().getDisplayValues();
  if (rows.length < 2) return [];
  const head = rows[0];
  const col = name => head.indexOf(name);
  return rows.slice(1)
    .map((row, i) => ({ row, n: i + 2 }))
    .filter(({ row }) => (row[col('Name')] || '').trim())
    .map(({ row, n }) => {
      const get = name => (col(name) === -1 ? '' : row[col(name)]);
      return {
        row: n,
        name: get('Name'), mealId: get('Meal ID'), servings: get('Servings'),
        ingredients: get('Ingredients'), steps: get('Steps'), notes: get('Notes'),
        link: get('Link'), photo: get('Photo'),
      };
    });
}

function updateRecipe(rowNumber, name, r, newPhoto) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = getSheet();
    const head = ensureHeaders(sheet);
    if (!(rowNumber >= 2 && rowNumber <= sheet.getLastRow())) return json({ ok: false, error: 'not-found' });
    const row = sheet.getRange(rowNumber, 1, 1, head.length).getDisplayValues()[0];
    if (row[head.indexOf('Name')].trim() !== name.trim()) return json({ ok: false, error: 'not-found' });
    const oldPhoto = row[head.indexOf('Photo')];
    let photo = oldPhoto;
    if (newPhoto && newPhoto.data) {
      photo = savePhoto(newPhoto, r.name);
      trashPhoto(oldPhoto);
    }
    const values = {
      'Name': clean(r.name),
      'Meal ID': clean(r.mealId),
      'Servings': Number(r.servings) > 0 ? Number(r.servings) : 1,
      'Ingredients': clean(r.ingredients),
      'Steps': clean(r.steps),
      'Notes': clean(r.notes),
      'Link': clean(r.link),
      'Photo': photo,
    };
    Object.keys(values).forEach(h => sheet.getRange(rowNumber, head.indexOf(h) + 1).setValue(values[h]));
    return json({ ok: true, photo: photo });
  } finally {
    lock.releaseLock();
  }
}

function trashPhoto(url) {
  const m = String(url || '').match(/[?&]id=([\w-]+)/);
  if (!m) return;
  try { DriveApp.getFileById(m[1]).setTrashed(true); } catch (err) { /* already gone: fine */ }
}

function deleteRecipe(rowNumber, name) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = getSheet();
    if (!(rowNumber >= 2 && rowNumber <= sheet.getLastRow())) return json({ ok: false, error: 'not-found' });
    const head = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
    const row = sheet.getRange(rowNumber, 1, 1, head.length).getDisplayValues()[0];
    const nameCol = head.indexOf('Name'), photoCol = head.indexOf('Photo');
    // The row must still be the same recipe (rows shift if the sheet was edited meanwhile).
    if (nameCol === -1 || row[nameCol].trim() !== name.trim()) return json({ ok: false, error: 'not-found' });
    if (photoCol !== -1) trashPhoto(row[photoCol]);
    sheet.deleteRow(rowNumber);
    return json({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function savePhoto(photo, recipeName) {
  const folders = DriveApp.getFoldersByName(PHOTO_FOLDER);
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(PHOTO_FOLDER);
  const blob = Utilities.newBlob(
    Utilities.base64Decode(photo.data),
    photo.mimeType || 'image/jpeg',
    (clean(recipeName) || 'recipe') + '.jpg'
  );
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1600';
}

/** Trims text and stops it being read as a formula by the sheet. */
function clean(v) {
  const s = String(v == null ? '' : v).trim();
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
