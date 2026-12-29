"use strict";
{
  // Everything about versions comes from the published releases. A new release shows up here on its own, nothing has to be edited.
  const API = "https://api.github.com/repos/yxnnick9/texture-studio/releases?per_page=100";
  const FILES = "https://github.com/yxnnick9/texture-studio/releases/download/";
  const KEEP = "texture-studio-releases";
  const root = document.documentElement, $ = id => document.getElementById(id);
  let list = [], asked = 0, stale = false;

  const german = () => root.dataset.l === "de";
  const t = (de, en) => german() ? de : en;
  const el = (tag, text, attrs = {}) => {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  };
  /** newest first: 1.15.0 before 1.9.0 */
  const compare = (a, b) => {
    const x = a.split(".").map(Number), y = b.split(".").map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (y[i] || 0) - (x[i] || 0);
    return 0;
  };

  /** Only finished releases with files of this mod from the right address. */
  const read = json => (Array.isArray(json) ? json : []).filter(r => !r.draft && !r.prerelease && /^v\d+\.\d+\.\d+$/.test(r.tag_name)).map(r => ({
    version: r.tag_name.slice(1),
    date: r.published_at,
    body: String(r.body || ""),
    files: (r.assets || []).map(a => ({m: /^yxnnick9-texturestudio-[\d.]+\+([\d.]+)\.jar$/.exec(a.name), url: String(a.browser_download_url), size: a.size, sum: String(a.digest || "")}))
      .filter(a => a.m && a.url.startsWith(FILES)).map(a => ({mc: a.m[1], url: a.url, size: a.size, sum: a.sum.replace("sha256:", "")})).sort((a, b) => compare(a.mc, b.mc))
  })).filter(r => r.files.length).sort((a, b) => compare(a.version, b.version));

  const lines = body => {
    const part = body.split(/^## /m).find(p => p.startsWith(german() ? "Neu" : "New")) || "";
    return part.split("\n").filter(l => /^[-*] /.test(l)).map(l => l.slice(2).trim());
  };
  const fix = l => /behoben|korrigiert|repariert|\bfixed\b|\bfix(es)?\b/i.test(l.slice(0, 60));
  const day = d => new Date(d).toLocaleDateString(german() ? "de-DE" : "en-GB", {day: "numeric", month: "long", year: "numeric"});
  const mb = n => Math.round(n / 1e6) + " MB";
  const points = l => {
    const u = el("ul");
    l.forEach(x => u.append(el("li", x)));
    return u;
  };

  const show = () => {
    const last = list[0];
    if (!last) return;
    $("get").replaceChildren(...last.files.map(f => {
      const a = el("a", null, {class: "btn", href: f.url});
      a.append(el("b", t("Download für Minecraft ", "Download for Minecraft ") + f.mc), el("small", t("Version ", "Version ") + last.version + ", " + mb(f.size)));
      return a;
    }));
    $("state").textContent = stale ? t("GitHub antwortet gerade nicht. Das ist der zuletzt bekannte Stand vom ", "GitHub does not answer right now. This is the last known version, from ") + day(last.date) + "."
      : t("Neueste Version, erschienen am ", "Newest version, released on ") + day(last.date) + t(". Kostenlos, für Fabric.", ". Free, for Fabric.");
    $("ver").textContent = last.version;
    $("when").textContent = day(last.date);
    const all = lines(last.body), fresh = all.filter(l => !fix(l)), fixed = all.filter(fix), box = $("changes");
    if (all.length) {
      box.replaceChildren();
      if (fresh.length) box.append(...(fixed.length ? [el("h3", t("Neu und besser", "New and better"))] : []), points(fresh));
      if (fixed.length) box.append(el("h3", t("Behobene Fehler", "Fixed bugs")), points(fixed));
    }
    const sums = el("details", null, {class: "sum"});
    sums.append(el("summary", t("Prüfsummen (SHA-256)", "Checksums (SHA-256)")), ...last.files.filter(f => f.sum).map(f => el("p", f.mc + ": " + f.sum)));
    if (all.length) box.append(sums);
    const open = new Set([...document.querySelectorAll(".old[open]")].map(d => d.dataset.v));
    const older = list.slice(1).map(r => {
      const d = el("details", null, {class: "old", "data-v": r.version}), s = el("summary"), inner = el("div"), dl = el("p", null, {class: "dl"});
      d.open = open.has(r.version);
      s.append(el("b", r.version), el("span", day(r.date), {class: "dim"}));
      r.files.forEach(f => dl.append(el("a", t("Für Minecraft ", "For Minecraft ") + f.mc + " (" + mb(f.size) + ")", {href: f.url})));
      inner.append(dl, points(lines(r.body)));
      d.append(s, inner);
      return d;
    });
    $("old").replaceChildren(...(older.length ? older : [el("p", t("Es gibt noch keine älteren Versionen.", "There are no older versions yet."))]));
    // things that came with a version are only shown once that version is out
    document.querySelectorAll("[data-since]").forEach(e => e.hidden = compare(last.version, e.dataset.since) > 0);
  };

  const load = async () => {
    asked = Date.now();
    try {
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 12000);
      const r = await fetch(API, {headers: {Accept: "application/vnd.github+json"}, signal: stop.signal, credentials: "omit"});
      if (!r.ok) throw new Error(r.status);
      const now = read(await r.json());
      clearTimeout(timer);
      if (!now.length) throw new Error("empty");
      list = now;
      stale = false;
      try { localStorage.setItem(KEEP, JSON.stringify(list)); } catch { /* private window */ }
    } catch {
      stale = true;
      if (!list.length) try { list = JSON.parse(localStorage.getItem(KEEP)) || []; } catch { list = []; }
      // nothing known: the button in the page still leads to the newest version on GitHub
    }
    show();
  };

  const language = l => {
    root.dataset.l = root.lang = l;
    show();
  };
  $("lang").addEventListener("click", () => {
    const l = german() ? "en" : "de";
    try { localStorage.setItem("texture-studio-language", l); } catch { /* private window */ }
    language(l);
  });
  $("chips").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    const next = new Image();
    next.onload = () => {
      if (b.getAttribute("aria-pressed") !== "true") return;
      $("sky").src = next.src;
      root.style.setProperty("--bg", b.dataset.bg);
      document.querySelector("meta[name=theme-color]").content = b.dataset.bg;
    };
    $("chips").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    next.src = "bilder/" + b.dataset.sky + ".jpg";
  });
  // a tab that stays open looks again when somebody comes back to it
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - asked > 300000) load(); });

  let wish = null;
  try { wish = localStorage.getItem("texture-studio-language"); } catch { /* private window */ }
  language(wish === "de" || wish === "en" ? wish : /^de/i.test(navigator.language) ? "de" : "en");
  load();
}
