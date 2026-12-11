// Times the main clicks in a fresh demo account (the /demo page) and prints
// a table, the "Instant app" baseline in project-summary.md.
// "shown" = click until the screen shows the result; "server" = click until
// the last server request it caused finished (0 = no server trip).
//
// Usage: node scripts/measure-clicks.mjs [baseUrl] [runs] [width] [height]
//   ONLY=lists,journal node scripts/measure-clicks.mjs   (sections: load,
//   popups, weeks, events, lists, journal)
// Needs Google Chrome; set CHROME to its path if it isn't the Windows default.
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

const BASE = process.argv[2] || "https://www.mindfulplanner.app";
const RUNS = Number(process.argv[3] || 5);
const W = Number(process.argv[4] || 1280), H = Number(process.argv[5] || 800);
const out = `${tmpdir()}/measure-clicks`;
const profile = `${out}/chrome-profile`;
rmSync(profile, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const chrome = spawn(process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", [
  "--headless=new", "--remote-debugging-port=9337", `--user-data-dir=${profile}`, "about:blank",
]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 40; i++) {
  try {
    targets = await (await fetch("http://127.0.0.1:9337/json")).json();
    if (targets.some((t) => t.type === "page")) break;
  } catch {}
  await sleep(500);
}
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result ?? msg.error); pending.delete(msg.id); }
});
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async (expression) => {
  const res = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (res.message) throw new Error(res.message);
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description ?? res.exceptionDetails.text);
  return res.result?.value;
};

// Runs in the page: logs every fetch (Next's page loads and saves go
// through fetch) and waits for conditions frame by frame.
const PAGE_HELPERS = `
(() => {
  window.__net = [];
  const orig = window.fetch;
  window.fetch = function (input, init) {
    const h = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
    const keys = [...h.keys()];
    const kind = h.has("next-action") ? "save" : keys.some((k) => k.includes("prefetch")) ? "prefetch" : h.has("rsc") ? "load" : "other";
    const rec = { kind, start: performance.now(), end: null };
    window.__net.push(rec);
    const p = orig.apply(this, arguments);
    p.then((r) => r.clone().arrayBuffer()).then(() => (rec.end = performance.now()), () => (rec.end = performance.now()));
    p.catch(() => (rec.end = performance.now()));
    return p;
  };
  window.__start = () => { window.__t0 = performance.now(); window.__from = window.__net.length; };
  window.__wait = async (conds, timeout = 30000) => {
    const t0 = window.__t0, times = conds.map(() => null);
    while (performance.now() - t0 < timeout && times.some((t) => t === null)) {
      conds.forEach((c, i) => { try { if (times[i] === null && c()) times[i] = performance.now() - t0; } catch {} });
      await new Promise((r) => requestAnimationFrame(r));
    }
    let quiet = performance.now();
    while (performance.now() - t0 < timeout) {
      const reqs = window.__net.slice(window.__from).filter((r) => r.kind !== "prefetch");
      if (reqs.some((r) => r.end === null)) quiet = performance.now();
      else if (performance.now() - quiet > 700) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    const reqs = window.__net.slice(window.__from).filter((r) => r.kind !== "prefetch");
    const server = reqs.length ? Math.max(...reqs.map((r) => r.end ?? performance.now())) - t0 : 0;
    return { times, server, reqs: reqs.map((r) => r.kind + " " + Math.round((r.end ?? performance.now()) - r.start)) };
  };
  window.__el = (sel, text) => [...document.querySelectorAll(sel)].find((e) => e.offsetParent !== null && (text === undefined || e.textContent.trim() === text || e.getAttribute("aria-label") === text));
  window.__ready = () => { const d = document.querySelector("[role=dialog]"); return d && !d.querySelector("[role=status].animate-pulse") && d.innerText.length > 30; };
})();
`;
await send("Page.enable");
await send("Page.addScriptToEvaluateOnNewDocument", { source: PAGE_HELPERS });
await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: W < 1024 });

const results = [];
const waitFor = async (cond, ms = 60000) => {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await evaluate(`(() => { try { return !!(${cond}); } catch { return false; } })()`)) return; await sleep(200); }
  throw new Error("timed out waiting for " + cond);
};
/** Times one click: `action` does it, `conds` are [label, condition] pairs. */
const measure = async (name, action, conds) => {
  let r;
  try {
    await evaluate("window.__start()");
    await action();
    r = await evaluate(`window.__wait([${conds.map(([, c]) => `() => (${c})`).join(",")}])`);
  } catch (e) { console.log(`skipped a "${name}" sample: ${e.message.split(String.fromCharCode(10))[0]}`); }
  if (!r) { await sleep(1500); return; }
  const row = { name, server: Math.round(r.server), reqs: r.reqs };
  conds.forEach(([label], i) => (row[label] = r.times[i] === null ? null : Math.round(r.times[i])));
  results.push(row);
  console.log(JSON.stringify(row));
  await sleep(400);
};
const click = (sel, text) => () => evaluate(`window.__el(${JSON.stringify(sel)}, ${JSON.stringify(text)}).click()`);
const key = async (k) => {
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: k, code: k, windowsVirtualKeyCode: 27 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code: k, windowsVirtualKeyCode: 27 });
};
const type = async (sel, text) => { await evaluate(`window.__el(${JSON.stringify(sel)}).focus()`); await send("Input.insertText", { text }); };
const NO_DIALOG = "!document.querySelector('[role=dialog]')";
const IS_WEEK = "!!document.querySelector('[data-calendar-scroll]')";
const EVENTS_SHOWN = "document.querySelectorAll('[aria-roledescription=draggable]').length > 0";

// 1. Start a demo account.
await send("Page.navigate", { url: BASE + "/demo" });
await waitFor("document.querySelector('form button[type=submit]')");
await sleep(1500);
await evaluate("document.querySelector('form button[type=submit]').click()");
await waitFor(`location.pathname === '/dashboard' && ${IS_WEEK}`, 90000);
await sleep(4000);
// A new demo account opens the guided tour, whose card is a dialog too.
await evaluate("[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Skip tour')?.click()");
await sleep(1000);

const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const runs = (section) => !ONLY || ONLY.includes(section);
const freshDashboard = async () => { await send("Page.navigate", { url: BASE + "/dashboard" }); await waitFor(`${IS_WEEK} && ${EVENTS_SHOWN}`); await sleep(2500); };

// 2. Full page load (cold-ish: the first, then repeats).
for (let i = 0; i < (runs("load") ? RUNS : 0); i++) {
  await send("Page.navigate", { url: BASE + "/dashboard" });
  await waitFor(`${IS_WEEK} && ${EVENTS_SHOWN}`);
  const t = await evaluate("performance.now()");
  const nav = await evaluate("JSON.stringify(performance.getEntriesByType('navigation')[0])");
  const n = JSON.parse(nav);
  const row = { name: "load the dashboard", shown: Math.round(t), server: Math.round(n.responseEnd), reqs: [`html ttfb ${Math.round(n.responseStart)}`] };
  results.push(row); console.log(JSON.stringify(row));
  await sleep(3000);
}

// 3. Open and close each popup.
const POPUPS = ["/dashboard/account", "/dashboard/affirmations", "/dashboard/projects", "/dashboard/quick-lists", "/dashboard/journals", "/dashboard/dopamine-menu", "/dashboard/intentions", "/dashboard/event?view=new"];
for (let i = 0; i < (runs("popups") ? RUNS : 0); i++) {
  for (const href of POPUPS) {
    await measure(`open ${href.replace("/dashboard/", "")}`, click(`a[href="${href}"]`), [["frame", "document.querySelector('[role=dialog]')"], ["shown", "window.__ready()"]]);
    await sleep(600);
    await measure("close a popup", () => key("Escape"), [["shown", NO_DIALOG]]);
    await sleep(600);
  }
}

// 4. Flip weeks, then switch week/month.
// Forward into weeks not seen yet, then back through weeks already loaded.
for (const [name, text] of (runs("weeks") ? [["next week (new week)", "Next week →"], ["previous week (seen)", "← Previous week"]] : [])) {
  for (let i = 0; i < RUNS; i++) {
    const before = await evaluate("window.__el('a', 'Next week →').getAttribute('href')");
    await measure(name, click("a", text), [["shown", `window.__el('a', 'Next week →')?.getAttribute('href') !== ${JSON.stringify(before)}`]]);
    await sleep(800);
  }
}
for (let i = 0; i < (runs("weeks") ? RUNS : 0); i++) {
  await measure("week to month", click("a", "Month"), [["shown", `!(${IS_WEEK}) && location.search.includes('mode=month')`]]);
  await sleep(800);
  await measure("month to week", click("a", "Week"), [["shown", `${IS_WEEK} && ${EVENTS_SHOWN}`]]);
  await sleep(800);
}

// 5. Create, edit and drag an event.
const today = await evaluate("new Date().toLocaleDateString('en-CA')");
for (let i = 0; i < (runs("events") ? RUNS : 0); i++) {
  const title = `Timing test ${i + 1}`, edited = `Timed edit ${i + 1}`;
  await click('a[href="/dashboard/event?view=new"]')();
  await waitFor("window.__ready() && document.querySelector('[role=dialog] input[name=title]')");
  await type("[role=dialog] input[name=title]", title);
  await evaluate(`(() => { const d = document.querySelector('[role=dialog]'); d.querySelector('[name=startAt]').value = '${today}T${String(8 + i * 3).padStart(2, "0")}:00'; d.querySelector('[name=endAt]').value = '${today}T${String(9 + i * 3).padStart(2, "0")}:00'; })()`);
  await measure("create an event", click("[role=dialog] button[type=submit]", "Add event"), [["shown", `${NO_DIALOG} && !!window.__el('a', ${JSON.stringify(title)})`]]);
  await sleep(1500);

  await measure("open an event's edit form", click("a", title), [["frame", "document.querySelector('[role=dialog]')"], ["shown", "window.__ready() && document.querySelector('[role=dialog] input[name=title]')?.value"]]);
  await evaluate("(() => { const t = document.querySelector('[role=dialog] input[name=title]'); t.focus(); t.select(); })()");
  await send("Input.insertText", { text: edited });
  await measure("save an event edit", click("[role=dialog] button[type=submit]", "Save"), [["shown", `${NO_DIALOG} && !!window.__el('a', ${JSON.stringify(edited)})`]]);
  await sleep(1500);

  await evaluate(`window.__el('a', ${JSON.stringify(edited)}).scrollIntoView({ block: 'center' })`);
  await sleep(500);
  const box = JSON.parse(await evaluate(`JSON.stringify((() => { const b = window.__el('a', ${JSON.stringify(edited)}).parentElement; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + 6, top: b.style.top }; })())`));
  const mouse = (type, y) => send("Input.dispatchMouseEvent", { type, x: box.x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
  await mouse("mousePressed", box.y);
  for (let s = 1; s <= 6; s++) { await mouse("mouseMoved", box.y + s * 8); await sleep(30); }
  await measure("drag an event", () => mouse("mouseReleased", box.y + 48), [["shown", `window.__el('a', ${JSON.stringify(edited)})?.parentElement.style.top !== ${JSON.stringify(box.top)}`]]);
  await sleep(1500);
}

// 6. Add and tick quick-list items.
if (runs("lists")) {
await freshDashboard();
await click('a[href="/dashboard/quick-lists"]')();
await waitFor("window.__ready() && document.querySelector('[role=dialog] input[name=text]')");
}
for (let i = 0; i < (runs("lists") ? RUNS : 0); i++) {
  const text = `Timing item ${i + 1}`;
  await type("[role=dialog] input[name=text]", text);
  const liOf = `[...document.querySelectorAll('[role=dialog] li')].find((li) => li.textContent.includes(${JSON.stringify(text)}))`;
  await measure("add a list item", () => evaluate("window.__el('[role=dialog] input[name=text]').form.requestSubmit()"), [["shown", `!!${liOf}`]]);
  await waitFor(`${liOf}?.querySelector('button[aria-label="Mark done"]')`);
  await measure("tick a list item", () => evaluate(`${liOf}.querySelector('button[aria-label="Mark done"]').click()`), [["shown", `!!${liOf}?.querySelector('button[aria-label="Mark not done"]')`]]);
}
await key("Escape");
await sleep(1500);

// 7. Save a journal page (typing shows at once; the save is the wait).
if (runs("journal")) {
await freshDashboard();
await click('a[href="/dashboard/journals"]')();
await waitFor("window.__ready() && document.querySelector('[role=dialog] textarea')");
}
for (let i = 0; i < (runs("journal") ? RUNS : 0); i++) {
  await type("[role=dialog] textarea", ` Timing ${i + 1}.`);
  await measure("save a journal page", () => evaluate("document.querySelector('[role=dialog] textarea').dispatchEvent(new FocusEvent('focusout', { bubbles: true }))"), [["shown", "document.querySelector('[role=dialog] p[aria-live]')?.textContent === 'Saved' && window.__net.slice(window.__from).some((r) => r.kind === 'save' && r.end)"]]);
  await sleep(1200);
}

// Summary: median of each action.
const med = (xs) => { const s = xs.filter((x) => x !== null && x !== undefined).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const names = [...new Set(results.map((r) => r.name))];
const summary = names.map((name) => {
  const rows = results.filter((r) => r.name === name);
  return { name, n: rows.length, frame: med(rows.map((r) => r.frame)), shown: med(rows.map((r) => r.shown)), shownMax: Math.max(...rows.map((r) => r.shown ?? 0)), server: med(rows.map((r) => r.server)), reqs: rows[rows.length - 1].reqs.join(", ") };
});
console.table(summary);
const file = `${out}/measure-${W}-${Date.now()}.json`;
console.log("Saved", file);
writeFileSync(file, JSON.stringify({ base: BASE, width: W, results, summary }, null, 2));
ws.close(); chrome.kill(); process.exit(0);
