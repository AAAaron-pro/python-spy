/* PWS Exam 2 複習 — 間隔重複 + 模擬考 + 觀念卡。資料來自 data/bank.js（tools/build.py 產生）。 */
(() => {
  "use strict";
  const BANK = window.BANK;
  const $app = document.getElementById("app");
  const EXAM_DATE = new Date(2026, 11, 8); // 12/8（二）
  const DAY = 864e5;
  const BOX_DAYS = [0, 1, 2, 4, 8, 16]; // Leitner：答對升一格，答錯回第 1 格
  const KEY = "pws-exam2:v1";
  const topicById = Object.fromEntries(BANK.topics.map(t => [t.id, t]));
  const qById = Object.fromEntries(BANK.questions.map(q => [q.id, q]));
  const NEW_TOPICS = new Set(["class", "encap", "inherit", "http", "dom", "crawl"]);
  const DIFF = { 1: "容易", 2: "普通", 3: "困難" };
  const diffChip = q => `<span class="chip d${q.diff}">${DIFF[q.diff]}</span>`;
  const unitsOf = q => [q.topic, ...(q.mix || [])];
  let drill = null; // 進行中的刷題：跳去觀念頁複習後可以接著刷

  // ---------- storage (per-browser convenience; export/import for moving devices) ----------
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  }
  let S = Object.assign({ q: {}, exams: [] }, load());
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode: progress lives for this tab only */ } }
  const rec = id => S.q[id] || (S.q[id] = { box: 0, due: 0, seen: 0, wrong: 0 });

  function grade(id, correct, guessed) {
    const r = rec(id), now = Date.now();
    r.seen++; r.last = now;
    if (correct && !guessed) { r.box = Math.min(r.box + 1, 5); r.due = now + BOX_DAYS[r.box] * DAY; }
    else if (correct) { r.box = 1; r.due = now + DAY; }
    else { r.wrong++; r.box = 1; r.due = now + 10 * 60e3; }
    save();
  }
  // 精熟 = box≥3（連續答對且間隔已拉長）；學習中 = 有作答；弱點 = 最近答錯
  function status(id) {
    const r = S.q[id];
    if (!r || !r.seen) return "new";
    if (r.box >= 3) return "m";
    if (r.box === 1 && r.wrong) return "w";
    return "l";
  }
  function topicStats(tid) {
    const qs = BANK.questions.filter(q => q.topic === tid);
    const c = { total: qs.length, m: 0, l: 0, w: 0, new: 0, due: 0 };
    const now = Date.now();
    for (const q of qs) { c[status(q.id)]++; const r = S.q[q.id]; if (r && r.seen && r.due <= now) c.due++; }
    return c;
  }

  // ---------- helpers ----------
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const LETTERS = "ABCD";
  const daysLeft = () => Math.max(0, Math.ceil((EXAM_DATE - new Date().setHours(0, 0, 0, 0)) / DAY));
  function toast(msg) {
    const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
  }

  const PY_KW = /^(?:def|class|return|if|elif|else|for|while|in|not|and|or|is|None|True|False|import|from|as|try|except|finally|raise|with|lambda|pass|break|continue|global|nonlocal|yield|del|assert)$/;
  function highlight(code) {
    const looksHtml = /^\s*</.test(code);
    const re = looksHtml
      ? /(<!--[\s\S]*?-->)|(<\/?[a-zA-Z][\w-]*)|(\s[\w-]+)(?==)|("[^"]*"|'[^']*')/g
      : /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|[rbfu]?"(?:\\.|[^"\\\n])*"|[rbfu]?'(?:\\.|[^'\\\n])*')|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_]\w*)\b(?=\s*\()|\b([A-Za-z_]\w*)\b/g;
    let out = "", last = 0, m;
    while ((m = re.exec(code))) {
      out += esc(code.slice(last, m.index));
      const t = esc(m[0]);
      if (looksHtml) out += m[1] ? `<span class="co">${t}</span>` : m[2] ? `<span class="tg">${t}</span>` : m[3] ? `<span class="at">${t}</span>` : `<span class="st">${t}</span>`;
      else if (m[1]) out += `<span class="co">${t}</span>`;
      else if (m[2]) out += `<span class="st">${t}</span>`;
      else if (m[3]) out += `<span class="nu">${t}</span>`;
      else if (m[4]) out += PY_KW.test(m[4]) ? `<span class="kw">${t}</span>` : `<span class="fn">${t}</span>`;
      else out += PY_KW.test(m[5]) ? `<span class="kw">${t}</span>` : t;
      last = re.lastIndex;
    }
    out += esc(code.slice(last));
    return out.split("\n").map(l => `<span class="ln">${l}</span>`).join("");
  }
  window.PyHL = highlight;
  // 重點自動粗體：**標記**、「引號內的詞」、程式碼片段（函式呼叫、self.x、max_hp、@property、關鍵字、'字串'）
  const KW = "None|True|False|self|cls|super|return|break|continue|for|while|if|elif|else|def|class|import|try|except|lambda|global|setter|getter|property|classmethod|staticmethod|GET|POST|API|JSON|DOM|HTML|CSS|cookie|Cookie|Set-Cookie|User-Agent|Content-Type|robots\.txt|MRO|is-a|has-a";
  const EMPH = new RegExp(String.raw`\*\*(.+?)\*\*|「([^」\n]{1,40})」|([A-Za-z_@][\w.@]*\([^()\s，。、]*\)|@[A-Za-z_][\w.]*|[A-Za-z_]+_[\w.]*|(?<!\w)_[A-Za-z]\w*|[A-Za-z_]\w*\.[A-Za-z_]\w*(?:\[[^\]\s]*\])?|\b(?:${KW})\b|\b\dxx\b|'[^'\n]{1,24}'|"[^"\n]{1,24}")`, "g");
  function emph(text, lead) {
    text = String(text).replace(/^考前\s*\d+\s*秒錦囊[：:]\s*/, "");
    let pre = "";
    if (lead === true) { const m = /^([^：:，。]{2,14})[：:]/.exec(text); if (m) { pre = `<b>${esc(m[1])}</b>${esc(text[m[1].length])}`; text = text.slice(m[0].length); } }
    let out = "", last = 0, m;
    EMPH.lastIndex = 0;
    while ((m = EMPH.exec(text))) {
      out += esc(text.slice(last, m.index));
      out += m[1] ? `<b>${esc(m[1])}</b>` : m[2] ? `「<b>${esc(m[2])}</b>」` : `<b class="code">${esc(m[3])}</b>`;
      last = EMPH.lastIndex;
    }
    out = pre + out + esc(text.slice(last));
    // 口訣裡沒有可標的詞時，把第一個短句整段加粗
    if (lead === "tip" && !out.includes("<b")) out = out.replace(/^([^，；！。,]{2,24})/, "<b>$1</b>");
    return out;
  }
  window.Emph = emph;
  const codeBlock = code => code && code.trim() ? `<pre class="code" aria-label="程式碼">${highlight(code.replace(/\s+$/, ""))}</pre>` : "";
  const isMono = s => /[()[\]{}=_'"]|\n|^\s*[\d\-.,\s]+$|^[A-Za-z]+Error/.test(s) && !/[一-鿿]{4,}/.test(s);

  function setTab(name) {
    document.querySelectorAll(".tabs a").forEach(a => a.dataset.tab === name ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  }
  function render(html, tab) { setTab(tab); $app.innerHTML = html; window.scrollTo(0, 0); }

  // ---------- queue building ----------
  function dailyQueue(n = 20) {
    const now = Date.now(), qs = BANK.questions;
    const due = shuffle(qs.filter(q => { const r = S.q[q.id]; return r && r.seen && r.due <= now; })).sort((a, b) => S.q[a.id].box - S.q[b.id].box);
    // 新題：從精熟度最低的主題輪流抽，W8、W11 主題加倍權重
    const fresh = [];
    const byTopic = BANK.topics.map(t => ({ t, list: shuffle(qs.filter(q => q.topic === t.id && !(S.q[q.id] && S.q[q.id].seen))).sort((a, b) => a.diff - b.diff) }))
      .filter(x => x.list.length)
      .sort((a, b) => { const sa = topicStats(a.t.id), sb = topicStats(b.t.id); return (sa.m / sa.total) - (sb.m / sb.total); });
    let round = 0;
    while (fresh.length < n && byTopic.some(x => x.list.length)) {
      for (const x of byTopic) {
        const take = NEW_TOPICS.has(x.t.id) ? 2 : 1;
        for (let k = 0; k < take && x.list.length; k++) fresh.push(x.list.shift());
      }
      if (++round > 50) break;
    }
    return due.concat(fresh).slice(0, n);
  }

  // ---------- views ----------
  function viewHome() {
    const all = BANK.topics.map(t => topicStats(t.id));
    const sum = k => all.reduce((a, c) => a + c[k], 0);
    const total = BANK.questions.length, seen = total - sum("new"), due = sum("due");
    const last = S.exams[S.exams.length - 1];
    render(`
      <section class="card hero">
        <div>
          <h1>今天先做 20 題</h1>
          <p class="sub">${due ? `有 <b>${due}</b> 題到了該複習的時間，會優先出；` : ""}其餘從你最不熟的主題抽新題，第 8、11 週的題目出現機率加倍。答錯的題目 10 分鐘內會在同一輪再出一次。</p>
          <div class="row">
            <a class="btn primary big" href="#/study/daily">開始今日複習</a>
            <a class="btn ghost" href="#/exam">無限刷題</a>
          </div>
        </div>
        <div class="count" aria-label="距離 Exam 2 天數"><b>${daysLeft()}</b>天後 Exam 2<br><span class="small">12/8（二）</span></div>
      </section>
      <div class="stats">
        <div class="stat"><b>${Math.round(sum("m") / total * 100)}%</b><span>精熟（${sum("m")} / ${total} 題）</span></div>
        <div class="stat"><b>${seen}</b><span>已做過的題目</span></div>
        <div class="stat"><b>${last ? `${last.score}/${last.total}` : "—"}</b><span>上次模擬考</span></div>
      </div>
      <h2>各主題進度</h2>
      ${legend()}
      ${topicGrid()}
      ${footerTools()}
    `, "home");
    bindTopicGrid(); bindFooter();
  }
  const legend = () => `<div class="legend"><span><i style="background:var(--ok)"></i>精熟</span><span><i style="background:var(--warn)"></i>學習中</span><span><i style="background:var(--bad)"></i>最近答錯</span><span><i style="background:var(--surface-2);border:1px solid var(--line)"></i>還沒做</span></div>`;
  function topicGrid() {
    const tile = t => {
      const c = topicStats(t.id), pct = k => (c[k] / (c.total || 1) * 100).toFixed(1);
      return `<button class="topic" data-topic="${t.id}">
        <span class="name">${esc(t.name)}</span>
        <span class="bar" aria-hidden="true"><i class="m" style="width:${pct("m")}%"></i><i class="l" style="width:${pct("l")}%"></i><i class="w" style="width:${pct("w")}%"></i></span>
        <span class="meta"><span>${t.scope}</span><span>${c.m}/${c.total} 精熟${c.w ? `・${c.w} 錯` : ""}</span></span>
      </button>`;
    };
    return `<div class="group-label">依週次 W1–W11</div><div class="topics">${BANK.topics.map(tile).join("")}</div>`;
  }
  function bindTopicGrid() {
    $app.querySelectorAll("[data-topic]").forEach(b => b.addEventListener("click", () => { location.hash = `#/study/${b.dataset.topic}`; }));
  }

  function viewTopics() {
    render(`<h1>分章練習</h1><p class="sub">點主題開始練：還沒做過的題目先出，接著是到期與答錯的題目，一輪 15 題。</p>${legend()}${topicGrid()}`, "topics");
    bindTopicGrid();
  }

  function topicQueue(tid, n = 15) {
    const qs = BANK.questions.filter(q => q.topic === tid), now = Date.now();
    const rank = q => { const r = S.q[q.id]; if (!r || !r.seen) return 0; if (r.due <= now) return 1 + r.box / 10; return 3 + r.box; };
    return shuffle(qs).sort((a, b) => rank(a) - rank(b) || a.diff - b.diff).slice(0, n);
  }

  // ---------- study session ----------
  function startSession(queue, title, tab) {
    if (!queue.length) { render(`<div class="empty"><h1>這裡沒有題目了</h1><p>全部都已精熟或還沒到複習時間。</p><a class="btn primary" href="#/">回首頁</a></div>`, tab); return; }
    const sess = { queue: queue.slice(), title, tab, i: 0, done: 0, right: 0, retried: new Set(), wrongIds: [] };
    showQuestion(sess);
  }

  function showQuestion(sess) {
    if (sess.endless && sess.i >= sess.queue.length) { const nq = nextDrill(sess); if (nq) sess.queue.push(nq); }
    const q = sess.queue[sess.i];
    if (!q) return sess.endless && !sess.done ? render(`<div class="empty"><h1>沒有符合條件的題目</h1><a class="btn primary" href="#/exam">改一下單元或難度</a></div>`, sess.tab) : showSummary(sess);
    const order = shuffle([0, 1, 2, 3]);
    const pct = sess.i / sess.queue.length * 100;
    render(`
      <div class="row"><b>${esc(sess.title)}</b><span class="spacer"></span><span class="muted small">${sess.endless ? `第 ${sess.i + 1} 題・答對 ${sess.right} / ${sess.done}` : `${sess.i + 1} / ${sess.queue.length}`}</span><button class="btn ghost" id="quit">結束</button></div>
      ${sess.endless ? `<div class="progress" aria-hidden="true"></div>` : `<div class="progress" aria-hidden="true"><i style="width:${pct}%"></i></div>`}
      <article class="card">
        <div class="qhead">${diffChip(q)}${q.mix ? `<span class="chip mixq">混合大題</span>` : ""}${S.q[q.id] && S.q[q.id].wrong ? `<span>之前錯過 ${S.q[q.id].wrong} 次</span>` : ""}</div>
        <div class="qtext">${esc(q.q)}</div>
        ${codeBlock(q.code)}
        <div class="opts" role="group" aria-label="選項">
          ${order.map((oi, k) => `<button class="opt" data-oi="${oi}"><span class="k">${LETTERS[k]}</span><span class="v ${isMono(q.opts[oi]) ? "mono" : ""}">${esc(q.opts[oi])}</span></button>`).join("")}
        </div>
        <div id="fb" aria-live="polite"></div>
      </article>
      <p class="hint keys">鍵盤：<kbd>1</kbd>–<kbd>4</kbd> 或 <kbd>A</kbd>–<kbd>D</kbd> 作答，<kbd>Enter</kbd> 下一題</p>
    `, sess.tab);
    const btns = [...$app.querySelectorAll(".opt")];
    let answered = false;
    const answer = btn => {
      if (answered) return; answered = true; sess.answeredIdx = sess.i;
      const pick = +btn.dataset.oi, ok = pick === q.ans;
      btns.forEach(b => { b.disabled = true; const oi = +b.dataset.oi; if (oi === q.ans) b.classList.add("right"); else if (b === btn) b.classList.add("wrong"); });
      grade(q.id, ok, false);
      sess.done++; if (ok) sess.right++;
      if (sess.log) sess.log.push([q.id, ok]);
      let requeued = false;
      if (!ok) {
        sess.wrongIds.push(q.id);
        if (!sess.retried.has(q.id)) { sess.retried.add(q.id); sess.queue.splice(Math.min(sess.i + 4, sess.queue.length), 0, q); requeued = true; }
      }
      const concept = BANK.concepts.find(c => c.topic === q.topic && conceptMatches(c, q));
      document.getElementById("fb").innerHTML = `
        <div class="feedback ${ok ? "ok" : "no"}">
          <div class="verdict">${ok ? "答對" : `答錯，正解是 ${LETTERS[order.indexOf(q.ans)]}`}</div>
          <div class="reveal"><span class="muted small">${q.mix ? "考的單元" : "單元"}</span>${unitsOf(q).map(u => `<a class="chip unit" href="#/notes/${u}" title="去觀念頁複習">${esc(topicById[u].scope)}・${esc(shortName(topicById[u]))}</a>`).join("")}</div>
          <p>${emph(q.exp)}</p>
          ${q.trace && q.trace.length ? `<details><summary>逐步追蹤</summary><ol>${q.trace.map(s => `<li>${emph(s)}</li>`).join("")}</ol></details>` : ""}
          ${concept ? `<details><summary>相關觀念：${esc(concept.title)}</summary>${noteBody(concept)}</details>` : ""}
          ${requeued ? `<p class="small muted">這題過幾題會再出一次。</p>` : ""}
        </div>
        <div class="actions">
          <button class="btn primary" id="next">下一題 →</button>
          <a class="btn" href="#/notes/${q.topic}">複習這個單元</a>
          ${ok ? `<button class="btn ghost" id="guess">其實是猜的</button>` : ""}
        </div>`;
      const nx = document.getElementById("next");
      nx.focus({ preventScroll: true });
      nx.addEventListener("click", next);
      const g = document.getElementById("guess");
      if (g) g.addEventListener("click", () => { grade(q.id, true, true); S.q[q.id].seen--; save(); g.disabled = true; g.textContent = "已改成「明天再考」"; });
    };
    const next = () => { sess.i++; cleanup(); showQuestion(sess); };
    btns.forEach(b => b.addEventListener("click", () => answer(b)));
    document.getElementById("quit").addEventListener("click", () => { cleanup(); if (sess.endless) { if (sess.answeredIdx === sess.i) sess.i++; showSummary(sess); } else location.hash = "#/"; });
    const onKey = e => {
      if (e.target.closest("input, textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toUpperCase(), idx = "1234".indexOf(k) >= 0 ? "1234".indexOf(k) : LETTERS.indexOf(k);
      if (!answered && idx >= 0 && k.length === 1) { e.preventDefault(); answer(btns[idx]); }
      else if (answered && (e.key === "Enter" || e.key === " ") && document.activeElement?.id !== "guess") { e.preventDefault(); next(); }
    };
    const cleanup = () => document.removeEventListener("keydown", onKey);
    document.addEventListener("keydown", onKey);
    window.addEventListener("hashchange", cleanup, { once: true });
  }

  function conceptMatches(c, q) {
    // 以觀念卡標題裡的程式關鍵字比對題目；比對不到就不顯示，避免硬塞無關的卡
    const words = (c.title.match(/[A-Za-z_@.][\w.@]{2,}/g) || []).map(w => w.replace(/^[.@]/, "").toLowerCase());
    const hay = (q.q + " " + q.code).toLowerCase();
    return words.some(w => hay.includes(w));
  }

  function showSummary(sess) {
    const wrong = [...new Set(sess.wrongIds)];
    render(`
      <section class="card">
        <h1>${sess.endless ? "刷題紀錄" : "這輪完成"}</h1>
        <p class="sub">作答 ${sess.done} 次，答對 ${sess.right} 次${sess.done ? `（${Math.round(sess.right / sess.done * 100)}%）` : ""}，重出的題目也算一次。</p>
        ${sess.endless && sess.done ? unitBreakdown(sess) : ""}
        ${wrong.length ? `<h2>答錯過的 ${wrong.length} 題</h2>${wrong.map(id => mistakeRow(qById[id])).join("")}` : sess.done ? `<p>全對，明天到期的題目會再回來。</p>` : ""}
        <div class="actions">${sess.endless ? `<a class="btn primary" href="#/drill">繼續刷</a><a class="btn" href="#/exam">改單元或難度</a>` : `<a class="btn primary" href="#/study/daily">再來 20 題</a><a class="btn" href="#/">回首頁</a>`}</div>
      </section>`, sess.tab);
  }

  function unitBreakdown(sess) {
    const per = {};
    sess.log.forEach(([id, ok]) => { for (const u of unitsOf(qById[id])) { const r = per[u] = per[u] || { r: 0, n: 0 }; r.n++; if (ok) r.r++; } });
    return `<table class="breakdown"><thead><tr><th>單元（混合大題每個單元都算）</th><th class="n">答對</th><th></th></tr></thead><tbody>${Object.entries(per).sort((a, b) => a[1].r / a[1].n - b[1].r / b[1].n)
      .map(([u, v]) => `<tr><td>${esc(topicById[u].scope)}・${esc(topicById[u].name)}</td><td class="n">${v.r} / ${v.n}</td><td class="n"><a href="#/notes/${u}">複習</a></td></tr>`).join("")}</tbody></table>`;
  }

  // ---------- endless drill ----------
  const drillCfg = () => Object.assign({ units: BANK.topics.map(t => t.id), diffs: [1, 2, 3] }, S.drill || {});
  const drillPool = cfg => BANK.questions.filter(q => cfg.units.includes(q.topic) && cfg.diffs.includes(q.diff));
  function nextDrill(sess) {
    const pool = drillPool(sess.cfg), now = Date.now();
    if (!pool.length) return null;
    const k = Math.min(20, pool.length - 1);
    const recent = new Set(k > 0 ? sess.queue.slice(-k).map(q => q.id) : []);
    const cand = pool.filter(q => !recent.has(q.id));
    // 先出到期的錯題，再出沒做過的，最後是最不熟的
    const rank = q => { const r = S.q[q.id]; if (!r || !r.seen) return 1; if (r.due <= now) return r.wrong && r.box <= 1 ? 0 : 2; return 3 + r.box; };
    const list = cand.length ? cand : pool, best = Math.min(...list.map(rank)), top = list.filter(q => rank(q) === best);
    return top[Math.floor(Math.random() * top.length)];
  }
  function startDrill(cfg) {
    drill = { queue: [], title: "刷題", tab: "exam", i: 0, done: 0, right: 0, retried: new Set(), wrongIds: [], log: [], endless: true, cfg };
    showQuestion(drill);
  }

  // ---------- mock exam ----------
  function viewExamSetup() {
    const hist = S.exams.slice(-5).reverse(), cfg = drillCfg();
    const nOf = pred => BANK.questions.filter(pred).length;
    render(`
      <h1>刷題</h1>
      <p class="sub">選好單元和難度就一直刷，沒有題數上限。每題先只看得到難度，作答後才揭曉考的是哪個單元，點單元就能直接去複習。</p>
      <section class="card">
        <div class="row"><div class="group-label" style="margin:0">單元</div><span class="spacer"></span><button class="btn ghost" data-sel="all">全選</button><button class="btn ghost" data-sel="none">清除</button></div>
        <div class="unit-grid">${BANK.topics.map(t => `<label><input type="checkbox" name="u" value="${t.id}" ${cfg.units.includes(t.id) ? "checked" : ""}><span><span class="wk">${t.scope}</span>${esc(shortName(t))}</span><span class="muted small">${nOf(q => q.topic === t.id)}</span></label>`).join("")}</div>
        <div class="group-label">難度</div>
        <div class="choice">${[1, 2, 3].map(d => `<label><input type="checkbox" name="d" value="${d}" ${cfg.diffs.includes(d) ? "checked" : ""}><span class="chip d${d}">${DIFF[d]}</span><span class="muted small">${nOf(q => q.diff === d)} 題</span></label>`).join("")}</div>
        <p class="small muted">混合單元的觀念大題只出現在「普通」和「困難」，依它主要考的單元篩選。</p>
        <div class="actions"><button class="btn primary big" id="drill">開始刷題</button><span class="muted" id="pooln"></span>${drill && drill.done ? `<a class="btn" href="#/drill">接著剛剛刷（已做 ${drill.done} 題）</a>` : ""}</div>
      </section>
      <h2>限時模擬考</h2>
      <section class="card">
        <p class="sub" style="margin-top:0">仿正式考試：限時、交卷前不給答案，W1–W5 與 W8–W11 各半。交卷後答錯的題目自動排進複習。</p>
        <div class="choice" role="radiogroup">
          <label><input type="radio" name="n" value="20"> 20 題・17 分鐘</label>
          <label><input type="radio" name="n" value="40" checked> 40 題・34 分鐘</label>
          <label><input type="radio" name="n" value="60"> 60 題・50 分鐘</label>
        </div>
        <div class="actions"><button class="btn" id="go">開始模擬考</button></div>
      </section>
      ${hist.length ? `<h2>最近模擬考成績</h2><div class="card"><table class="breakdown"><tbody>${hist.map(h => `<tr><td>${new Date(h.at).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</td><td class="n">${h.score} / ${h.total}</td><td class="n">${Math.round(h.score / h.total * 100)}%</td></tr>`).join("")}</tbody></table></div>` : ""}
    `, "exam");
    const read = () => ({ units: [...$app.querySelectorAll("input[name=u]:checked")].map(x => x.value), diffs: [...$app.querySelectorAll("input[name=d]:checked")].map(x => +x.value) });
    const upd = () => {
      const c = read(), n = drillPool(c).length;
      S.drill = c; save();
      document.getElementById("pooln").textContent = n ? `${n} 題可出` : "至少選一個單元和一個難度";
      document.getElementById("drill").disabled = !n;
    };
    $app.querySelectorAll("input[name=u], input[name=d]").forEach(x => x.addEventListener("change", upd));
    $app.querySelectorAll("[data-sel]").forEach(b => b.addEventListener("click", () => { $app.querySelectorAll("input[name=u]").forEach(x => { x.checked = b.dataset.sel === "all"; }); upd(); }));
    upd();
    document.getElementById("drill").addEventListener("click", () => { history.replaceState(null, "", "#/drill"); startDrill(read()); });
    document.getElementById("go").addEventListener("click", () => {
      const n = +$app.querySelector("input[name=n]:checked").value;
      startExam(n);
    });
  }

  function pickExam(n) {
    const half = Math.round(n / 2);
    const from = (set, k) => {
      const topics = BANK.topics.filter(t => set.has(t.id) === true);
      const per = Math.floor(k / topics.length), extra = k - per * topics.length;
      return shuffle(topics).flatMap((t, i) => shuffle(BANK.questions.filter(q => q.topic === t.id)).slice(0, per + (i < extra ? 1 : 0)));
    };
    const neu = from(NEW_TOPICS, half);
    const oldSet = new Set(BANK.topics.map(t => t.id).filter(id => !NEW_TOPICS.has(id)));
    return shuffle(neu.concat(from(oldSet, n - neu.length)));
  }

  function startExam(n) {
    const qs = pickExam(n);
    const ex = { qs, orders: qs.map(() => shuffle([0, 1, 2, 3])), picks: qs.map(() => null), i: 0, end: Date.now() + Math.round(n * 50 / 60) * 60e3 };
    let timer;
    const tick = () => {
      const left = Math.max(0, ex.end - Date.now()), el = document.getElementById("timer");
      if (el) { el.textContent = `${String(Math.floor(left / 60e3)).padStart(2, "0")}:${String(Math.floor(left / 1e3) % 60).padStart(2, "0")}`; el.classList.toggle("low", left < 5 * 60e3); }
      if (!left) finish();
    };
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toUpperCase(), idx = "1234".indexOf(k) >= 0 ? "1234".indexOf(k) : LETTERS.indexOf(k);
      if (idx >= 0 && k.length === 1) { e.preventDefault(); ex.picks[ex.i] = ex.orders[ex.i][idx]; draw(); }
      else if (e.key === "ArrowRight") { if (ex.i < qs.length - 1) { ex.i++; draw(); } }
      else if (e.key === "ArrowLeft") { if (ex.i > 0) { ex.i--; draw(); } }
    };
    const stop = () => { clearInterval(timer); document.removeEventListener("keydown", onKey); window.removeEventListener("hashchange", leave); };
    const leave = () => stop();
    function draw() {
      const q = qs[ex.i], order = ex.orders[ex.i], answered = ex.picks.filter(p => p !== null).length;
      render(`
        <div class="row"><b>模擬考</b><span class="spacer"></span><span class="timer" id="timer" aria-live="off">--:--</span><button class="btn" id="submit">交卷（${answered}/${qs.length}）</button></div>
        <div class="progress" aria-hidden="true"><i style="width:${answered / qs.length * 100}%"></i></div>
        <article class="card">
          <div class="qhead"><span class="chip">第 ${ex.i + 1} 題</span>${diffChip(q)}${q.mix ? `<span class="chip mixq">混合大題</span>` : ""}</div>
          <div class="qtext">${esc(q.q)}</div>
          ${codeBlock(q.code)}
          <div class="opts">${order.map((oi, k) => `<button class="opt ${ex.picks[ex.i] === oi ? "picked" : ""}" data-oi="${oi}" aria-pressed="${ex.picks[ex.i] === oi}"><span class="k">${LETTERS[k]}</span><span class="v ${isMono(q.opts[oi]) ? "mono" : ""}">${esc(q.opts[oi])}</span></button>`).join("")}</div>
          <div class="actions"><button class="btn" id="prev" ${ex.i ? "" : "disabled"}>← 上一題</button><span class="spacer"></span><button class="btn primary" id="nxt" ${ex.i < qs.length - 1 ? "" : "disabled"}>下一題 →</button></div>
        </article>
        <div class="grid-nav" aria-label="題號">${qs.map((_, k) => `<button data-go="${k}" class="${ex.picks[k] !== null ? "done" : ""} ${k === ex.i ? "cur" : ""}" aria-label="第 ${k + 1} 題${ex.picks[k] !== null ? "，已作答" : ""}">${k + 1}</button>`).join("")}</div>
        <p class="hint keys"><kbd>1</kbd>–<kbd>4</kbd> 選答，<kbd>←</kbd> <kbd>→</kbd> 換題</p>
      `, "exam");
      tick();
      $app.querySelectorAll(".opt").forEach(b => b.addEventListener("click", () => { ex.picks[ex.i] = +b.dataset.oi; if (ex.i < qs.length - 1) ex.i++; draw(); }));
      $app.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => { ex.i = +b.dataset.go; draw(); }));
      document.getElementById("prev").addEventListener("click", () => { ex.i--; draw(); });
      document.getElementById("nxt").addEventListener("click", () => { ex.i++; draw(); });
      document.getElementById("submit").addEventListener("click", () => {
        const blank = ex.picks.filter(p => p === null).length;
        if (!blank || confirm(`還有 ${blank} 題沒作答，確定交卷？`)) finish();
      });
    }
    function finish() {
      stop();
      let score = 0;
      const per = {};
      qs.forEach((q, k) => {
        const ok = ex.picks[k] === q.ans;
        if (ok) score++;
        grade(q.id, ok, false); // 空白也算錯
        (per[q.topic] = per[q.topic] || { r: 0, n: 0 }).n++; if (ok) per[q.topic].r++;
      });
      S.exams.push({ at: Date.now(), score, total: qs.length }); save();
      const wrong = qs.filter((q, k) => ex.picks[k] !== q.ans);
      render(`
        <section class="card">
          <div class="row"><div><div class="score">${score}<span class="muted" style="font-size:24px"> / ${qs.length}</span></div><p class="sub">${Math.round(score / qs.length * 100)}%・答錯與空白的題目已排進複習</p></div></div>
          <table class="breakdown"><thead><tr><th>主題</th><th class="n">答對</th></tr></thead><tbody>
            ${Object.entries(per).sort((a, b) => a[1].r / a[1].n - b[1].r / b[1].n).map(([t, v]) => `<tr><td>${esc(topicById[t].name)}</td><td class="n">${v.r} / ${v.n}</td></tr>`).join("")}
          </tbody></table>
          ${wrong.length ? `<h2>錯題檢討（${wrong.length}）</h2>${wrong.map(q => mistakeRow(q, ex.picks[qs.indexOf(q)])).join("")}` : ""}
          <div class="actions"><a class="btn primary" href="#/study/mistakes">馬上重練錯題</a><a class="btn" href="#/exam">再考一次</a></div>
        </section>`, "exam");
    }
    window.addEventListener("hashchange", leave);
    document.addEventListener("keydown", onKey);
    timer = setInterval(tick, 1000);
    draw();
  }

  function mistakeRow(q, pick) {
    return `<details class="mistake"><summary><span class="q">${esc(q.q)}</span> ${diffChip(q)} ${unitsOf(q).map(u => `<span class="chip">${esc(shortName(topicById[u]))}</span>`).join(" ")}</summary>
      ${codeBlock(q.code)}
      ${pick !== undefined && pick !== null ? `<p>你選：<span class="v mono">${esc(q.opts[pick])}</span></p>` : pick === null ? `<p class="muted">沒作答</p>` : ""}
      <p><b>正解：</b><span class="${isMono(q.opts[q.ans]) ? "mono" : ""}" style="white-space:pre-wrap">${esc(q.opts[q.ans])}</span></p>
      <p class="muted">${emph(q.exp)}</p><p><a href="#/notes/${q.topic}">複習「${esc(shortName(topicById[q.topic]))}」→</a></p></details>`;
  }

  // ---------- notes ----------
  function noteBody(c) {
    return `${c.points && c.points.length ? `<ul>${c.points.map(p => `<li>${emph(p, true)}</li>`).join("")}</ul>` : ""}${codeBlock(c.code || "")}${c.tip ? `<div class="tip">${emph(c.tip, "tip")}</div>` : ""}`;
  }
  const shortName = t => t.name.split("：")[0].split("・").slice(0, 2).join("・");
  function viewNotes(topic, query = "") {
    try { topic = topic || localStorage.getItem(KEY + ":topic"); } catch { }
    if (!topicById[topic]) topic = BANK.topics[0].id;
    try { localStorage.setItem(KEY + ":topic", topic); } catch { }
    if (!query) history.replaceState(null, "", `#/notes/${topic}`);
    const q = query.trim().toLowerCase();
    const card = c => `<article class="card note">
        ${q ? `<div class="qhead"><span class="chip">${esc(topicById[c.topic].name)}</span></div>` : ""}
        <h3>${esc(c.title)}</h3>
        <div class="tip">${emph(c.tip || c.points[0] || "", "tip")}</div>
        <details><summary>展開重點與範例</summary>${noteBody({ ...c, tip: "" })}</details></article>`;
    if (q) {
      const hits = BANK.concepts.filter(c => (c.title + c.points.join("") + (c.code || "") + (c.tip || "")).toLowerCase().includes(q));
      render(`<h1>觀念</h1>${searchBox(query)}<p class="sub">找到 ${hits.length} 張重點卡</p>${hits.map(card).join("") || `<div class="empty">找不到符合的重點卡</div>`}`, "notes");
      bindSearch(topic);
      return;
    }
    const t = topicById[topic], demos = (BANK.demos || []).filter(d => d.topic === topic), labs = (window.Viz && Viz.labs[topic]) || [];
    const cards = BANK.concepts.filter(c => c.topic === topic);
    render(`
      ${drill && drill.done ? `<a class="btn back-drill" href="#/drill">← 回到刷題（已做 ${drill.done} 題）</a>` : ""}
      <h1>觀念</h1>
      ${searchBox("")}
      <div class="filterbar" role="group" aria-label="選擇主題">
        ${BANK.topics.map(x => `<button data-f="${x.id}" aria-pressed="${x.id === topic}"><span class="wk">${x.scope}</span>${esc(shortName(x))}</button>`).join("")}
      </div>
      <h2 class="sec">${esc(t.name)} <span class="muted small">${t.scope}</span></h2>
      ${demos.length ? `<div class="sec-h">看它怎麼跑 <span class="muted small">按「播放」或用 ← → 一步步看，程式真的執行過</span></div>
        <div class="chips demo-tabs" role="tablist">${demos.map((d, k) => `<button role="tab" data-d="${d.id}" aria-selected="${k === 0}">${esc(d.title)}</button>`).join("")}</div>
        <div id="player"></div>` : ""}
      ${labs.length ? `<div class="sec-h">自己試試看</div><div id="labs"></div>` : ""}
      ${cards.length ? `<div class="sec-h">重點卡 <span class="muted small">先看口訣，不懂再展開</span></div>${cards.map(card).join("")}` : ""}
      <div class="actions"><a class="btn primary" href="#/study/${topic}">練這個主題的題目</a></div>
    `, "notes");
    bindSearch(topic);
    $app.querySelectorAll("[data-f]").forEach(b => b.addEventListener("click", () => viewNotes(b.dataset.f)));
    const holder = document.getElementById("player");
    const show = id => { holder.replaceChildren(Viz.player(demos.find(d => d.id === id))); $app.querySelectorAll("[data-d]").forEach(b => b.setAttribute("aria-selected", b.dataset.d === id)); };
    if (demos.length) { show(demos[0].id); $app.querySelectorAll("[data-d]").forEach(b => b.addEventListener("click", () => show(b.dataset.d))); }
    if (labs.length) document.getElementById("labs").append(...labs.map(f => f()));
  }
  const searchBox = v => `<input class="search" id="q" type="search" placeholder="搜尋重點卡：super、select_one、預設參數…" value="${esc(v)}" aria-label="搜尋重點卡">`;
  function bindSearch(topic) {
    const input = document.getElementById("q");
    input.addEventListener("input", () => { const pos = input.selectionStart; viewNotes(topic, input.value); const i2 = document.getElementById("q"); i2.focus(); i2.setSelectionRange(pos, pos); });
  }

  // ---------- mistakes ----------
  function mistakeList() {
    return BANK.questions.filter(q => { const r = S.q[q.id]; return r && r.wrong && r.box <= 2; })
      .sort((a, b) => S.q[b.id].wrong - S.q[a.id].wrong);
  }
  function viewMistakes() {
    const list = mistakeList();
    render(`
      <h1>錯題本</h1>
      <p class="sub">答錯過、還沒連續答對兩次的題目。答對兩次以上就會自動畢業。</p>
      ${list.length ? `<div class="actions" style="margin-top:0"><a class="btn primary" href="#/study/mistakes">重練全部 ${list.length} 題</a></div>
        <div class="card" style="margin-top:14px">${list.map(q => mistakeRow(q).replace("</summary>", ` <span class="small muted">錯 ${S.q[q.id].wrong} 次</span></summary>`)).join("")}</div>`
        : `<div class="empty"><p>目前沒有錯題。</p><a class="btn primary" href="#/study/daily">去做今日複習</a></div>`}
    `, "mistakes");
  }

  // ---------- export / import / reset ----------
  function footerTools() {
    return `<footer class="tools"><button id="exp">匯出進度</button><button id="imp">匯入進度</button><button id="theme">切換深淺色</button><button id="reset">清除全部進度</button></footer>`;
  }
  function bindFooter() {
    document.getElementById("exp").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(S)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `pws-exam2-progress-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    document.getElementById("imp").addEventListener("click", () => {
      const f = document.createElement("input"); f.type = "file"; f.accept = "application/json,.json";
      f.addEventListener("change", async () => {
        try {
          const d = JSON.parse(await f.files[0].text());
          if (!d || typeof d.q !== "object" || !Array.isArray(d.exams)) throw new Error("格式不符");
          // 合併：同一題保留做得比較多的那份紀錄
          for (const [id, r] of Object.entries(d.q)) if (qById[id] && (!S.q[id] || (r.seen || 0) > S.q[id].seen)) S.q[id] = r;
          S.exams = S.exams.concat(d.exams).sort((a, b) => a.at - b.at).filter((e, i, arr) => !i || e.at !== arr[i - 1].at);
          save(); toast("已匯入並合併進度"); route();
        } catch (e) { toast("匯入失敗：" + e.message); }
      });
      f.click();
    });
    document.getElementById("theme").addEventListener("click", () => {
      const cur = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      document.documentElement.dataset.theme = cur === "dark" ? "light" : "dark";
      try { localStorage.setItem(KEY + ":theme", document.documentElement.dataset.theme); } catch { }
    });
    document.getElementById("reset").addEventListener("click", () => {
      if (confirm("清除這台裝置上的所有作答紀錄與模擬考成績？無法復原，建議先匯出。")) { S = { q: {}, exams: [] }; save(); route(); }
    });
  }
  try { const th = localStorage.getItem(KEY + ":theme"); if (th) document.documentElement.dataset.theme = th; } catch { }

  // ---------- router ----------
  function route() {
    const [, page, arg] = (location.hash || "#/").split("/");
    if (page === "study") {
      if (arg === "daily") return startSession(dailyQueue(), "今日複習", "home");
      if (arg === "mistakes") return startSession(shuffle(mistakeList()).slice(0, 25), "錯題重練", "mistakes");
      if (topicById[arg]) return startSession(topicQueue(arg), topicById[arg].name, "topics");
    }
    if (page === "topics") return viewTopics();
    if (page === "exam") return viewExamSetup();
    if (page === "drill") {
      if (!drill) return viewExamSetup();
      if (drill.answeredIdx === drill.i) drill.i++;
      return showQuestion(drill);
    }
    if (page === "notes") return viewNotes(arg && decodeURIComponent(arg));
    if (page === "mistakes") return viewMistakes();
    viewHome();
  }
  window.addEventListener("hashchange", route);
  route();
})();
