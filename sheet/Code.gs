/**
 * הרשימה הקבועה של "קניות משלט" בתוך גיליון Google.
 * מדביקים ב: תוספים ← Apps Script. ההרשאה היא לגיליון הזה בלבד.
 * @OnlyCurrentDoc
 */
const LIST = "רשימה", LOG = "יומן", MAX = 500;

// הרשימה שאיתה הגיליון נפתח בפעם הראשונה. אחרי זה עורכים בגיליון או בדף, לא כאן.
const SEED = {
  "ירקות": ["עגבניה", "מלפפון בייבי"],
  "לחם ופיתות": ["פיתות כוסמין", "פיתות רגילות", "לחם לבן פרוס", "לחם דגנים מלא"],
  "מקרר": ["ביצים", "נקניק תה|לא ביחד עם הפסטרמה", "גבינה לבנה", "חלב", "חלב סויה", "קוטג׳", "גבינה צהובה", "לאבנה", "חומוס|יחידות אישי", "מילקי", "דנונה טבעי"],
  "שמנים, ממתיקים וגרנולה": ["שמן זית", "שמן קנולה", "דבש|בקבוק לחיץ", "סילאן|בקבוק לחיץ", "טחינה", "גרנולה|איכותי, עדיף עם שביבי שוקולד", "שוקולד נוטלה"],
  "תבלינים": ["פפריקה", "כורכום", "זעתר"],
  "קורנפלקס": ["קורנפלקס רגיל|שוגי עם סוכר", "קורנפלקס כריות"],
  "קפואים ונקניקיות": ["פיצה מעדנות", "בורקס גבינה", "בורקס תפוח אדמה", "נקניקיות"],
  "רטבים ושימורים": ["קטשופ", "מיונז|אוסם / היינס", "חרדל", "ממרח זיתים", "אריסה חריפה", "טבסקו", "רסק עגבניות", "מלפפון חמוץ במלח", "זיתים ללא גלעין", "תירס|קופסאות קטנות (יכין / פרי גליל)", "טונה בשמן"],
};

// מריצים פעם אחת כדי לאשר הרשאה וליצור את הגיליונות
function setup() { sheet_(LIST); sheet_(LOG); }

function doGet() { return reply_(() => ({ list: list_() })); }

function doPost(e) {
  return reply_(() => {
    const q = JSON.parse(e.postData.contents), lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) throw Error("מישהו אחר שומר עכשיו. כדאי לנסות שוב");
    try {
      const out = q.op === "add" ? add_(q.items) : q.op === "remove" ? remove_(q.items) : q.op === "edit" ? edit_(q.from, q.to) : null;
      if (!out) throw Error("פעולה לא מוכרת");
      SpreadsheetApp.flush();
      out.list = list_();
      return out;
    } finally { lock.releaseLock(); }
  });
}

function reply_(fn) {
  let out;
  try { out = fn(); } catch (x) { out = { error: x.message }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// בלי תווים שהגיליון מפרש כנוסחה בתחילת הטקסט
function clean_(v, max) { return String(v == null ? "" : v).replace(/[|\s]+/g, " ").replace(/^[=+\-@' ]+/, "").slice(0, max).trim(); }

function sheet_(name) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let s = book.getSheetByName(name);
  if (s) return s;
  s = book.insertSheet(name);
  s.setRightToLeft(true);
  const rows = name === LIST
    ? [["קטגוריה", "מוצר", "הערה"]].concat(...Object.entries(SEED).map(([g, a]) => a.map(n => [g, n.split("|")[0], n.split("|")[1] || ""])))
    : [["מתי", "פעולה", "קטגוריה", "מוצר", "הערה"]];
  if (name === LIST) s.getRange(1, 1, s.getMaxRows(), 3).setNumberFormat("@");
  s.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  s.setFrozenRows(1);
  return s;
}

// כל שורה: r מספר השורה, g קטגוריה, a שם, d הערה
function rows_() {
  const s = sheet_(LIST), last = s.getLastRow();
  if (last < 2) return [];
  return s.getRange(2, 1, last - 1, 3).getDisplayValues()
    .map((v, i) => ({ r: i + 2, g: clean_(v[0], 40) || "שונות", a: clean_(v[1], 60), d: clean_(v[2], 60) }))
    .filter(x => x.a);
}

function list_() {
  const by = new Map(), seen = new Set();
  rows_().forEach(x => {
    if (seen.has(x.a)) return;
    seen.add(x.a);
    if (!by.has(x.g)) by.set(x.g, []);
    by.get(x.g).push(x.d ? x.a + "|" + x.d : x.a);
  });
  return [...by];
}

function item_(x) {
  const [a, d] = String(x[1]).split("|"), it = { g: clean_(x[0], 40), a: clean_(a, 60), d: clean_(d, 60) };
  if (!it.a || !it.g || it.g === "הוספתי") throw Error("צריך למלא שם וקטגוריה");
  return it;
}

function items_(v) {
  if (!Array.isArray(v) || !v.length || v.length > 100) throw Error("אפשר עד 100 מוצרים בכל פעם");
  return v.map(item_);
}

function log_(what, items) {
  const s = sheet_(LOG), now = new Date();
  s.getRange(s.getLastRow() + 1, 1, items.length, 5).setValues(items.map(x => [now, what, x.g, x.a, x.d]));
  if (s.getLastRow() > 3000) s.deleteRows(2, 1000);
}

function add_(v) {
  const have = new Set(rows_().map(x => x.a)), fresh = [], skipped = [];
  items_(v).forEach(x => { if (have.has(x.a)) skipped.push(x.a); else { have.add(x.a); fresh.push(x); } });
  if (have.size > MAX) throw Error("הרשימה מלאה (" + MAX + " מוצרים)");
  if (fresh.length) {
    const s = sheet_(LIST), at = s.getLastRow() + 1;
    if (at + fresh.length > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), fresh.length + 50);
    s.getRange(at, 1, fresh.length, 3).setNumberFormat("@").setValues(fresh.map(x => [x.g, x.a, x.d]));
    log_("הוספה", fresh);
  }
  return { skipped };
}

function remove_(v) {
  const names = new Set(items_(v).map(x => x.a)), gone = rows_().filter(x => names.has(x.a));
  gone.slice().reverse().forEach(x => sheet_(LIST).deleteRow(x.r));
  if (gone.length) log_("מחיקה", gone);
  return {};
}

function edit_(from, to) {
  from = item_(from); to = item_(to);
  const same = (x, y) => x.g === y.g && x.a === y.a && x.d === y.d, rows = rows_(), row = rows.find(x => same(x, from));
  if (!row) {
    if (rows.some(x => same(x, to))) return {}; // כבר נשמר בניסיון קודם
    throw Error("מישהו כבר שינה או מחק את המוצר הזה. הרשימה תתעדכן כשפותחים את הדף מחדש");
  }
  if (to.a !== from.a && rows.some(x => x.a === to.a)) throw Error('"' + to.a + '" כבר נמצא ברשימה');
  sheet_(LIST).getRange(row.r, 1, 1, 3).setNumberFormat("@").setValues([[to.g, to.a, to.d]]);
  log_("עריכה: לפני", [from]); log_("עריכה: אחרי", [to]);
  return {};
}
