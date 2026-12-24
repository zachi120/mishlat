// הרשימה הקבועה נמצאת בגיליון Google (הקוד שלו: sheet/Code.gs), וכל מי שפותח את הדף יכול לערוך אותה.
// כאן שמים את הקישור שמתקבל מ-Deploy ב-Apps Script. הוא מסתיים ב-/exec
const SHEET_URL = "https://script.google.com/macros/s/AKfycbzL5abOKaeFsmeH1y_lZfWSZZEzrXJhxCdrPxWaXNHEk8H36LdsR1cA0g_s9_buufYm/exec";
const Shared = (() => {
  const CACHE = "mishlat-list";
  let ver = 0;
  // מחליף את תוכן PRODUCTS. products.js משמש רק עד הטעינה הראשונה מהגיליון
  function put(list) {
    for (const g of Object.keys(PRODUCTS)) delete PRODUCTS[g];
    for (const [g, a] of list) if (!(g in {})) PRODUCTS[g] = a;
  }
  const good = l => Array.isArray(l) && l.every(x => typeof x[0] === "string" && Array.isArray(x[1]) && x[1].every(n => typeof n === "string"));
  function take(list) {
    const now = JSON.stringify(Object.entries(PRODUCTS));
    put(list);
    try { localStorage.setItem(CACHE, JSON.stringify(list)) } catch {}
    return now !== JSON.stringify(Object.entries(PRODUCTS));
  }
  try { const l = JSON.parse(localStorage.getItem(CACHE)); if (l && good(l)) put(l) } catch {}

  async function call(body) {
    let o;
    try {
      // טקסט רגיל, כי Apps Script לא עונה לבדיקת CORS מוקדמת
      const r = await fetch(SHEET_URL, { cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(25000), ...(body && { method: "POST", body: JSON.stringify(body) }) });
      o = await r.json();
    } catch { throw Error("לא הצלחתי להגיע לרשימה המשותפת. כדאי לבדוק את האינטרנט ולנסות שוב") }
    if (o.error || !good(o.list)) throw Error(o.error || "הגיליון החזיר תשובה לא תקינה");
    return o;
  }
  return {
    // מחזיר true אם הרשימה השתנתה. תשובה שיצאה לפני שמירה כבר לא עדכנית
    async load() { const v = ver, o = await call(); return v === ver && take(o.list) },
    async send(body) { ver++; try { const o = await call(body); take(o.list); return o } finally { ver++ } },
  };
})();
