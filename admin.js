// "הוספה לכולם": זמין רק בטלפון שבו נשמר מפתח GitHub עם הרשאת כתיבה למאגר הזה.
// הפעלה: פותחים את הדף עם ‎#admin בסוף הכתובת. המפתח נשמר רק בדפדפן ונשלח רק ל-GitHub.
const Admin = (() => {
  const API = "https://api.github.com/repos/zachi120/mishlat/contents/products.js", KEY = "mishlat-key";
  const get = () => { try { return localStorage.getItem(KEY) || "" } catch { return "" } };
  const set = v => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); return get() === v } catch { return false } };

  // קורא את הקובץ כנתונים בלבד, בלי להריץ אותו. מתעלם מהערות ומפסיקים מיותרים.
  function parse(src) {
    const at = src.indexOf("const PRODUCTS"), open = src.indexOf("{", at), close = src.lastIndexOf("}");
    const json = src.slice(open, close + 1).replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*/g, (m, s) => s || "").replace(/("(?:[^"\\]|\\.)*")|,(?=\s*[}\]])/g, (m, s) => s || "");
    const data = JSON.parse(json);
    if (at < 0 || !Object.values(data).every(a => Array.isArray(a) && a.every(x => typeof x === "string"))) throw Error("format");
    return { head: src.slice(0, at), data };
  }
  const print = ({ head, data }) => head + "const PRODUCTS = {\n" + Object.entries(data).map(([g, a]) => `  ${JSON.stringify(g)}: [${a.map(x => JSON.stringify(x)).join(", ")}],\n`).join("") + "};\n";
  const b64 = t => btoa(Array.from(new TextEncoder().encode(t), b => String.fromCharCode(b)).join(""));
  const unb64 = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, "")), c => c.charCodeAt(0)));

  async function call(opt = {}, key = get()) {
    let r;
    try { r = await fetch(API + (opt.method ? "" : "?t=" + Date.now()), { cache: "no-store", ...opt, headers: { Accept: "application/vnd.github+json", Authorization: "Bearer " + key } }) }
    catch { throw Error("אין חיבור ל-GitHub. כדאי לבדוק את האינטרנט ולנסות שוב") }
    if (r.ok) return r.json();
    if (r.status === 409) throw Object.assign(Error("מישהו שינה את הרשימה באותו רגע. כדאי לנסות שוב"), { again: true });
    throw Error(r.status === 401 ? "המפתח לא תקין או שפג תוקפו. צריך להתנתק ולהכניס מפתח חדש"
      : r.status === 403 || r.status === 404 ? "למפתח אין הרשאת כתיבה למאגר mishlat" : "GitHub החזיר שגיאה " + r.status);
  }
  // קורא את הגרסה העדכנית, משנה אותה ושומר. change מחזיר הודעה אם אין מה לשנות.
  async function update(message, change) {
    for (let i = 0; ; i++) try {
      const f = await call();
      let doc; try { doc = parse(unb64(f.content)) } catch { throw Error("הקובץ products.js ב-GitHub לא תקין, ולכן לא שיניתי אותו") }
      change(doc.data);
      await call({ method: "PUT", body: JSON.stringify({ message, content: b64(print(doc)), sha: f.sha }) });
      return doc.data;
    } catch (e) { if (!e.again || i) throw e }
  }
  const base = n => n.split("|")[0];
  return {
    on: () => !!get(), connect: async key => { await call({}, key); if (!set(key)) throw Error("הדפדפן לא מאפשר לשמור את המפתח") }, disconnect: () => set(""),
    add: (g, n) => update("הוספת " + base(n), d => {
      const has = Object.keys(d).find(c => d[c].some(x => base(x) === base(n)));
      if (has) throw Error(`"${base(n)}" כבר נמצא בקטגוריה ${has}`);
      (d[g] ??= []).push(n);
    }),
    remove: (g, n) => update("ביטול הוספת " + base(n), d => { if (!d[g]) return; d[g] = d[g].filter(x => x !== n); if (!d[g].length) delete d[g] }),
    parse, print,
  };
})();
