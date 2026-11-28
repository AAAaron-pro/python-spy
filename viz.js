/* 觀念頁的視覺化：逐步播放器（資料由 tools/trace_demo.py 實際執行產生）＋ 互動實驗室。 */
(() => {
  "use strict";
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const h = html => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };

  // ---------------- 逐步播放器 ----------------
  const badge = n => `<span class="ref b${(n - 1) % 6}" title="物件 ${n}">${n}</span>`;
  const val = x => x.r ? badge(x.r) : `<span class="pv">${esc(x.v)}</span>`;
  function objHtml(n, o, changed) {
    if (!o) return "";
    let head, body;
    if (o.k === "list" || o.k === "tuple" || o.k === "set") {
      head = { list: "list 串列", tuple: "tuple", set: "set" }[o.k];
      body = o.items.length ? `<div class="cells">${o.items.map((x, i) => `<div class="cell"><i>${o.k === "set" ? "" : i}</i>${val(x)}</div>`).join("")}</div>` : `<div class="emptyobj">（空）</div>`;
    } else if (o.k === "dict") {
      head = "dict 字典";
      body = o.items.length ? `<table class="kv">${o.items.map(([a, b]) => `<tr><td>${val(a)}</td><td>${val(b)}</td></tr>`).join("")}</table>` : `<div class="emptyobj">（空）</div>`;
    } else if (o.k === "class") {
      head = `類別 ${esc(o.name)}${o.bases.length ? `（繼承 ${o.bases.map(esc).join("、")}）` : ""}`;
      body = `${o.attrs.length ? `<table class="kv">${o.attrs.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${val(b)}</td></tr>`).join("")}</table>` : ""}
              ${o.methods.length ? `<div class="meths">${o.methods.map(m => `<span>${esc(m)}()</span>`).join("")}</div>` : ""}`;
    } else {
      head = `${esc(o.cls)} 物件`;
      body = o.attrs.length ? `<table class="kv">${o.attrs.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${val(b)}</td></tr>`).join("")}</table>` : `<div class="emptyobj">（還沒有屬性）</div>`;
    }
    return `<div class="obj ${o.k === "class" ? "cls" : ""} ${changed ? "chg" : ""}"><div class="objh">${badge(n)}<span>${head}</span></div>${body}</div>`;
  }

  function player(demo) {
    const root = h(`<div class="viz" tabindex="0" aria-label="${esc(demo.title)} 逐步動畫，可用左右方向鍵切換">
      <div class="viz-main">
        <div class="viz-code"></div>
        <div class="viz-state"><div class="viz-frames"></div><div class="viz-heap"></div></div>
      </div>
      <div class="viz-cap" aria-live="polite"></div>
      <div class="viz-out-wrap"><span>輸出</span><pre class="viz-out"></pre></div>
      <div class="viz-ctl">
        <button class="vb" data-a="first" aria-label="回到開頭">⏮</button>
        <button class="vb" data-a="prev" aria-label="上一步">◀</button>
        <button class="vb play" data-a="play" aria-label="自動播放">▶ 播放</button>
        <button class="vb" data-a="next" aria-label="下一步">▶|</button>
        <input type="range" min="0" value="0" aria-label="步驟">
        <span class="viz-n"></span>
      </div>
    </div>`);
    const steps = demo.steps;
    const codeEl = root.querySelector(".viz-code");
    codeEl.innerHTML = `<pre class="code">${window.PyHL(demo.code)}</pre>`;
    const lines = [...codeEl.querySelectorAll(".ln")];
    const range = root.querySelector("input[type=range]");
    range.max = steps.length - 1;
    let i = 0, timer = null;

    function draw() {
      const s = steps[i], p = steps[i - 1];
      lines.forEach((l, k) => l.classList.toggle("cur", k + 1 === s.line));
      const cur = lines[s.line - 1];
      if (cur) { const box = codeEl.querySelector("pre"); const top = cur.offsetTop - box.clientHeight / 2; if (top > box.scrollTop + box.clientHeight - 40 || cur.offsetTop < box.scrollTop) box.scrollTop = Math.max(0, top); }
      const prevVar = {};
      if (p) p.stack.forEach((f, d) => f.vars.forEach(([k, v]) => { prevVar[d + f.fn + k] = JSON.stringify(v); }));
      root.querySelector(".viz-frames").innerHTML = s.stack.map((f, d) => `
        <div class="frame ${d === s.stack.length - 1 ? "now" : ""}"><div class="fh">${f.fn === "全域" ? "全域變數" : esc(f.fn) + "() 的區域變數"}</div>
          ${f.vars.length ? f.vars.map(([k, v]) => `<div class="var ${p && prevVar[d + f.fn + k] !== JSON.stringify(v) ? "chg" : ""}"><span class="vn">${esc(k)}</span>${val(v)}</div>`).join("") : `<div class="emptyobj">（還沒有變數）</div>`}
        </div>`).join("");
      const ids = Object.keys(s.heap).map(Number).sort((a, b) => a - b);
      root.querySelector(".viz-heap").innerHTML = ids.length
        ? `<div class="hh">物件（編號相同＝同一個物件）</div>` + ids.map(n => objHtml(n, s.heap[n], p && JSON.stringify(p.heap[n]) !== JSON.stringify(s.heap[n]))).join("")
        : "";
      root.querySelector(".viz-cap").innerHTML = s.err ? `<b class="err">${esc(s.err)}</b>` : s.cap ? window.Emph(s.cap) : `<span class="muted">執行第 ${s.line} 行</span>`;
      root.querySelector(".viz-out").textContent = s.out || " ";
      root.querySelector(".viz-n").textContent = `${i + 1} / ${steps.length}`;
      range.value = i;
      root.querySelector("[data-a=prev]").disabled = root.querySelector("[data-a=first]").disabled = i === 0;
      root.querySelector("[data-a=next]").disabled = i === steps.length - 1;
    }
    const go = n => { i = Math.max(0, Math.min(steps.length - 1, n)); draw(); };
    const stop = () => { clearInterval(timer); timer = null; root.querySelector(".play").textContent = "▶ 播放"; };
    const play = () => {
      if (timer) return stop();
      if (i === steps.length - 1) go(0);
      root.querySelector(".play").textContent = "⏸ 暫停";
      timer = setInterval(() => { if (i >= steps.length - 1 || !root.isConnected) return stop(); go(i + 1); }, reduced() ? 2200 : 1300);
    };
    root.addEventListener("click", e => {
      const a = e.target.closest("[data-a]")?.dataset.a;
      if (!a) return;
      if (a !== "play") stop();
      ({ first: () => go(0), prev: () => go(i - 1), next: () => go(i + 1), play })[a]();
    });
    range.addEventListener("input", () => { stop(); go(+range.value); });
    root.addEventListener("keydown", e => {
      if (e.target.tagName === "INPUT") return;
      if (e.key === "ArrowRight") { e.preventDefault(); stop(); go(i + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); stop(); go(i - 1); }
    });
    draw();
    return root;
  }

  // ---------------- 實驗室：切片 ----------------
  function pySlice(len, start, stop, step) {
    step = step == null ? 1 : step;
    if (step === 0) throw new Error("ValueError: slice step cannot be zero");
    const adj = (v, def, lo, hi) => { if (v == null) return def; if (v < 0) { v += len; if (v < lo) v = lo; } else if (v > hi) v = hi; return v; };
    let s, e;
    if (step > 0) { s = adj(start, 0, 0, len); e = adj(stop, len, 0, len); }
    else { s = adj(start, len - 1, -1, len - 1); e = adj(stop, -1, -1, len - 1); }
    const out = [];
    if (step > 0) for (let k = s; k < e; k += step) out.push(k); else for (let k = s; k > e; k += step) out.push(k);
    return out;
  }
  function sliceLab() {
    const root = h(`<div class="lab"><div class="lab-h">切片實驗室 <span class="muted small">改數字看看選到哪幾格（留空＝省略）</span></div>
      <div class="row lab-in"><label>s = <input class="lab-txt" value="PIKACHU" maxlength="12" aria-label="字串"></label></div>
      <div class="slice-expr" aria-label="切片運算式">s[<input data-k="a" inputmode="numeric" aria-label="start">:<input data-k="b" inputmode="numeric" aria-label="stop">:<input data-k="c" inputmode="numeric" aria-label="step">]</div>
      <div class="chips">${[["1", "4", ""], ["", "", "-1"], ["-3", "", ""], ["", "", "2"], ["5", "1", "-1"], ["", "-1", ""]].map(([a, b, c]) => `<button data-p="${a}|${b}|${c}">s[${a}:${b}${c ? ":" + c : ""}]</button>`).join("")}</div>
      <div class="boxes"></div><div class="lab-out" aria-live="polite"></div></div>`);
    const inp = k => root.querySelector(`[data-k=${k}]`);
    const num = el => el.value.trim() === "" ? null : Number(el.value);
    function draw() {
      const s = root.querySelector(".lab-txt").value, a = num(inp("a")), b = num(inp("b")), c = num(inp("c"));
      let idx = [], err = "";
      if ([a, b, c].some(x => x !== null && !Number.isInteger(x))) err = "TypeError：索引要是整數";
      else try { idx = pySlice(s.length, a, b, c); } catch (e) { err = e.message; }
      root.querySelector(".boxes").innerHTML = [...s].map((ch, k) => {
        const ord = idx.indexOf(k);
        return `<div class="box ${ord >= 0 ? "on" : ""}"><i>${k}</i><b>${esc(ch)}</b><i>${k - s.length}</i>${ord >= 0 ? `<em>${ord + 1}</em>` : ""}</div>`;
      }).join("");
      const expr = `s[${a ?? ""}:${b ?? ""}${c !== null ? ":" + c : ""}]`;
      root.querySelector(".lab-out").innerHTML = err ? `<b class="err">${esc(err)}</b>` : `<code>${esc(expr)}</code> → <code>${esc("'" + idx.map(k => s[k]).join("") + "'")}</code>　<span class="muted small">上排是正索引、下排是負索引；含頭不含尾${c !== null && c < 0 ? "，step 為負就由右往左走" : ""}</span>`;
    }
    root.addEventListener("input", draw);
    root.querySelectorAll("[data-p]").forEach(btn => btn.addEventListener("click", () => { const [a, b, c] = btn.dataset.p.split("|"); inp("a").value = a; inp("b").value = b; inp("c").value = c; draw(); }));
    inp("a").value = "1"; inp("b").value = "4";
    draw();
    return root;
  }

  // ---------------- 實驗室：網址拆解 ----------------
  function urlLab() {
    const root = h(`<div class="lab"><div class="lab-h">網址拆解器 <span class="muted small">改網址看各段變成什麼</span></div>
      <input class="lab-txt wide" value="https://pydex.kevinwei.workers.dev/pokemon?type=fire&page=2" aria-label="網址">
      <div class="url-parts" aria-live="polite"></div></div>`);
    const input = root.querySelector("input");
    function draw() {
      let u;
      try { u = new URL(input.value.trim()); } catch { root.querySelector(".url-parts").innerHTML = `<b class="err">這不是完整的網址（要有 https://）</b>`; return; }
      const q = [...u.searchParams];
      root.querySelector(".url-parts").innerHTML = `
        <div class="url-line"><span class="u1">${esc(u.protocol)}//</span><span class="u2">${esc(u.host)}</span><span class="u3">${esc(u.pathname)}</span>${u.search ? `<span class="u4">${esc(u.search)}</span>` : ""}</div>
        <div class="url-legend"><span class="u1">協定：怎麼傳</span><span class="u2">網域：哪一台伺服器（先被換成 IP）</span><span class="u3">路徑：哪一頁</span><span class="u4">查詢參數：? 開頭、& 分隔</span></div>
        ${q.length ? `<table class="kv"><tr><th>參數名</th><th>值</th></tr>${q.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</table><p class="small muted">共 ${q.length} 個查詢參數。換一個值就是換一個請求，爬蟲翻頁、篩選常常就是改這裡。</p>` : `<p class="small muted">沒有查詢參數。</p>`}`;
    }
    input.addEventListener("input", draw);
    draw();
    return root;
  }

  // ---------------- 實驗室：狀態碼 ----------------
  const CODES = {
    200: ["ok", "OK，拿到了", "可以交給 BeautifulSoup 解析。"],
    301: ["mv", "搬家了（轉址）", "requests 會自動跟到新網址，最後通常看到 200。"],
    403: ["bad", "不給你看", "可能看到不是瀏覽器就擋。先看使用條款，允許的話才用 headers= 改 User-Agent。"],
    404: ["bad", "找不到這頁", "通常是你的網址打錯，檢查路徑。"],
    429: ["bad", "太快了", "每次請求之間 time.sleep 停一下，不要開更多程式狂送。"],
    500: ["srv", "伺服器出錯", "不是你的問題，晚點再試。"],
    503: ["srv", "伺服器忙不過來", "不是你的問題，放慢、晚點再試。"],
  };
  function statusLab() {
    const root = h(`<div class="lab"><div class="lab-h">請求與回應 <span class="muted small">點一個狀態碼，看一次請求的來回</span></div>
      <div class="net"><div class="node">🐍<span>你的爬蟲<br><code>requests.get()</code></span></div><div class="wire"><span class="pkt" aria-hidden="true">GET</span></div><div class="node">🖥️<span>伺服器</span></div></div>
      <div class="chips">${Object.keys(CODES).map(c => `<button data-c="${c}">${c}</button>`).join("")}</div>
      <div class="lab-out" aria-live="polite"><span class="muted small">2xx 成功、3xx 換地方、4xx 你這邊的問題、5xx 伺服器的問題</span></div></div>`);
    const pkt = root.querySelector(".pkt");
    root.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => {
      const c = b.dataset.c, [cls, name, todo] = CODES[c];
      root.querySelectorAll("[data-c]").forEach(x => x.setAttribute("aria-pressed", x === b));
      const show = () => { root.querySelector(".lab-out").innerHTML = `<b class="st-${cls}">${c} ${esc(name)}</b>　${esc(todo)}${c === "200" ? "" : "<br><span class=\"small muted\">爬蟲先看狀態碼：不是 200 先別解析，內容可能是錯誤頁。</span>"}`; };
      if (reduced()) { pkt.textContent = c; pkt.className = `pkt back st-${cls}`; show(); return; }
      pkt.className = "pkt"; pkt.textContent = "GET"; void pkt.offsetWidth;
      pkt.classList.add("go");
      setTimeout(() => { pkt.textContent = c; pkt.className = `pkt back st-${cls}`; }, 700);
      setTimeout(show, 1300);
    }));
    return root;
  }

  // ---------------- 實驗室：CSS 選擇器 ----------------
  const PYDEX = `<html><head><title>PyDex 圖鑑</title></head><body>
<h1>PyDex 寶可夢圖鑑</h1>
<div class="card" id="pikachu"><img src="/img/pikachu.svg" alt="皮卡丘"><h2 class="name">皮卡丘</h2><span class="type electric">電</span><a href="/pokemon/pikachu">詳細資料</a></div>
<div class="card" id="charmander"><img src="/img/charmander.svg" alt="小火龍"><h2 class="name">小火龍</h2><span class="type fire">火</span><a href="/pokemon/charmander">詳細資料</a></div>
<a class="next" href="/page/2">下一頁</a>
</body></html>`;
  function selectorLab() {
    const root = h(`<div class="lab"><div class="lab-h">選擇器實驗室 <span class="muted small">輸入 CSS 選擇器，看它在 DOM tree 上選到誰</span></div>
      <div class="row"><code class="muted">soup.select("</code><input class="lab-txt" value=".card .name" aria-label="CSS 選擇器" spellcheck="false"><code class="muted">")</code></div>
      <div class="chips">${["h2", ".card", "#pikachu", "div.card", ".card .name", "#charmander .type", ".card a", "a.next", "span.fire", "h1.name"].map(s => `<button data-s="${esc(s)}">${esc(s)}</button>`).join("")}</div>
      <div class="tree"></div><div class="lab-out" aria-live="polite"></div></div>`);
    const doc = new DOMParser().parseFromString(PYDEX, "text/html");
    const map = new Map();
    const label = el => {
      const a = [...el.attributes].filter(x => ["class", "id", "href"].includes(x.name)).map(x => ` <span class="at">${x.name}</span>="${esc(x.value)}"`).join("");
      const txt = el.children.length === 0 && el.textContent.trim() ? `<span class="tx">${esc(el.textContent.trim())}</span>` : "";
      return `<span class="tg">&lt;${el.tagName.toLowerCase()}</span>${a}<span class="tg">&gt;</span>${txt}`;
    };
    const build = (el, depth) => {
      const row = h(`<div class="tn" style="--d:${depth}">${label(el)}</div>`);
      map.set(el, row);
      const frag = [row];
      for (const c of el.children) frag.push(...build(c, depth + 1));
      return frag;
    };
    root.querySelector(".tree").append(...build(doc.documentElement, 0));
    const input = root.querySelector("input");
    function draw() {
      map.forEach(r => r.classList.remove("hit", "first"));
      const sel = input.value.trim();
      if (!sel) { root.querySelector(".lab-out").textContent = ""; return; }
      let hits;
      try { hits = [...doc.querySelectorAll(sel)]; } catch { root.querySelector(".lab-out").innerHTML = `<b class="err">這不是合法的選擇器</b>`; return; }
      hits.forEach((el, k) => map.get(el)?.classList.add("hit", ...(k === 0 ? ["first"] : [])));
      const texts = hits.map(el => el.textContent.trim()).filter(Boolean);
      root.querySelector(".lab-out").innerHTML = hits.length
        ? `<code>select()</code> 回傳 <b>${hits.length}</b> 個；<code>select_one()</code> 只拿第一個（粗框）。${texts.length && hits.length <= 4 ? `<br><code>.text</code>：${texts.map(t => `<code>${esc(t.length > 14 ? t.slice(0, 13) + "…" : t)}</code>`).join("、")}` : ""}`
        : `選不到任何東西：<code>select()</code> 回傳空串列 <code>[]</code>，<code>select_one()</code> 回傳 <code>None</code>${sel.includes(".") && !sel.includes(" ") && /^[a-z]/.test(sel) ? "。注意 <code>h1.name</code> 是「h1 而且 class 有 name」，跟 <code>h1 .name</code> 不同" : ""}`;
    }
    input.addEventListener("input", draw);
    root.querySelectorAll("[data-s]").forEach(b => b.addEventListener("click", () => { input.value = b.dataset.s; draw(); }));
    draw();
    return root;
  }

  // ---------------- 實驗室：方法查找 ----------------
  const CHAIN = [
    ["Charizard", ["fly"]], ["Charmeleon", ["slash"]], ["Charmander", []],
    ["FirePokemon", ["special_attack", "__str__"]], ["Pokemon", ["heal", "take_damage", "attack", "__str__"]], ["object", ["__str__（預設）"]],
  ];
  function mroLab() {
    const root = h(`<div class="lab"><div class="lab-h">方法查找 <span class="muted small">charizard = Charizard()，呼叫一個方法看 Python 從哪裡找到</span></div>
      <div class="chips">${["fly", "slash", "special_attack", "heal", "__str__", "swim"].map(m => `<button data-m="${m}">${m === "__str__" ? "print(charizard)" : `charizard.${m}()`}</button>`).join("")}</div>
      <div class="mro">${CHAIN.map(([c, ms], k) => `<div class="mro-c" data-k="${k}"><b>${c}</b>${k < CHAIN.length - 1 ? `<span class="muted small">${k === 0 ? "（自己）" : "↑ 父類別"}</span>` : `<span class="muted small">最上層</span>`}<div class="meths">${ms.map(m => `<span data-meth="${m.replace(/（.*/, "")}">${m}</span>`).join("") || `<span class="muted">只有 __init__</span>`}</div></div>`).join("")}</div>
      <div class="lab-out" aria-live="polite"><span class="muted small">由下往上：先找自己，找不到才往父類別找（Charizard.__mro__ 的順序）</span></div></div>`);
    const boxes = [...root.querySelectorAll(".mro-c")];
    let busy = 0;
    root.querySelectorAll("[data-m]").forEach(b => b.addEventListener("click", () => {
      const m = b.dataset.m, run = ++busy;
      boxes.forEach(x => x.classList.remove("look", "found", "miss"));
      root.querySelectorAll("[data-meth]").forEach(x => x.classList.remove("found"));
      const hit = CHAIN.findIndex(([, ms]) => ms.some(x => x.replace(/（.*/, "") === m));
      const last = hit < 0 ? CHAIN.length - 1 : hit;
      const finish = () => {
        if (run !== busy) return;
        if (hit < 0) { boxes.forEach(x => x.classList.add("miss")); root.querySelector(".lab-out").innerHTML = `<b class="err">AttributeError</b>：一路找到 object 都沒有 <code>${m}</code>。父類別也不會有子類別才有的方法。`; return; }
        boxes[hit].classList.add("found");
        boxes[hit].querySelector(`[data-meth="${m}"]`)?.classList.add("found");
        root.querySelector(".lab-out").innerHTML = `在 <b>${CHAIN[hit][0]}</b> 找到 <code>${m}</code>${hit ? `，往上找了 ${hit} 層` : "，自己就有"}。${m === "__str__" ? "FirePokemon 覆寫了 __str__，所以先在它那裡找到，不會用到 Pokemon 的版本。" : ""}`;
      };
      if (reduced()) { for (let k = 0; k <= last; k++) boxes[k].classList.add("look"); return finish(); }
      for (let k = 0; k <= last; k++) setTimeout(() => { if (run === busy) boxes[k].classList.add("look"); }, k * 380);
      setTimeout(finish, last * 380 + 300);
    }));
    return root;
  }

  window.Viz = { player, labs: { str: [sliceLab], http: [urlLab, statusLab], dom: [selectorLab], inherit: [mroLab] } };
})();
