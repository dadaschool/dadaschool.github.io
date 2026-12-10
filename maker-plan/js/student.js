/* =========================================================
   student.js — 학생 화면
   ---------------------------------------------------------
   흐름 : 처음 화면 → (새로 쓰기 | 내 설계 불러오기) → 쓰기 화면 → 제출 창
          제출 창에서만 학번·이름·비밀번호를 받는다(쓰기 화면에는 없다).

   🔒 개인정보
     · 학번·이름·비밀번호는 브라우저에 저장하지 않는다 — 제출·불러오기 하는 동안 메모리에만.
     · 새로 고쳐도 쓰던 글이 사라지지 않게 «글 내용만» sessionStorage 에 임시로 둔다
       (탭을 닫으면 사라진다). 그 안에 학번·이름·비밀번호는 넣지 않는다 — draftOf() 참고.
     · 태블릿을 여럿이 돌려 쓰므로, 불러온 설계에서 «처음으로» 가면 화면과 임시 글을 모두 지운다.
   ========================================================= */
(function () {
  "use strict";

  var DRAFT_KEY = "maker-plan.draft.v1";
  var TARGET_EX = ["우리 반 친구들", "할머니·할아버지", "어린 동생", "반려동물을 키우는 사람", "선생님", "나 자신"];
  var FUNC_EX = ["어두워지면 LED가 저절로 켜진다", "사람이 다가오면 부저가 울린다", "버튼을 누르면 화면에 온도가 나온다"];

  var S = {
    keywords: [], parts: [], funcs: ["", "", ""],
    loaded: null,       // 불러온 설계 { sid, name, pin, status, reason } — 메모리에만
    touched: {},        // 손댄 칸 — 손대기 전에는 빨간 안내를 띄우지 않는다
    tried: false,       // 제출을 한 번 눌렀으면 모든 칸의 안내를 띄운다
    dirty: false,       // 내지 않은 고친 내용이 있다
    locked: false       // 승인된 설계 — 고칠 수 없다
  };

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;            // 🔒 글은 늘 textContent 로 — 태그가 실행되지 않게
    return e;
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3500);
  }

  function fmtTime(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return (d.getMonth() + 1) + "월 " + d.getDate() + "일 " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  /* ---------------- 화면 바꾸기 ---------------- */

  function show(which) {
    $("start").hidden = which !== "start";
    $("editor").hidden = which !== "editor";
    document.body.classList.toggle("editing", which === "editor");   // 넓은 화면에서 앱 셸을 켠다(css)
    window.scrollTo(0, 0);
    if (which === "start") paintStart();
  }

  function paintStart() {
    var has = hasContent();
    $("btnNew").textContent = has ? "✏️ 쓰던 것 이어 쓰기" : "✏️ 새로 쓰기";
    var wipe = $("btnWipe");
    if (has && !wipe) {
      wipe = el("button", "link", "🗑 지우고 새로 쓰기");
      wipe.id = "btnWipe"; wipe.type = "button";
      wipe.addEventListener("click", function () {
        if (!window.confirm("쓰던 내용을 지우고 새로 쓸까요?")) return;
        resetAll(); show("editor");
      });
      $("btnNew").parentNode.appendChild(wipe);
    } else if (!has && wipe) wipe.remove();
  }

  /* ---------------- 양식 읽기·채우기 ---------------- */

  function readForm() {
    return {
      title: $("fTitle").value, target: $("fTarget").value,
      keywords: S.keywords.slice(), parts: S.parts.slice(),
      funcs: S.funcs.slice(), desc: $("fDesc").value
    };
  }

  function fillForm(d) {
    $("fTitle").value = d.title || "";
    $("fTarget").value = d.target || "";
    $("fDesc").value = d.desc || "";
    S.keywords = (d.keywords || []).slice();
    S.parts = (d.parts || []).slice();
    S.funcs = (d.funcs || []).slice();
    while (S.funcs.length < 3) S.funcs.push("");
    renderKeywords(); renderParts(); renderFuncs();
    refresh();
  }

  function hasContent() {
    var d = readForm();
    return !!(d.title.trim() || d.target.trim() || d.desc.trim() || d.keywords.length || d.parts.length ||
              d.funcs.some(function (f) { return f.trim(); }));
  }

  function resetAll() {
    S.loaded = null; S.touched = {}; S.tried = false; S.dirty = false;
    setLocked(false);
    fillForm({});
    $("statusBand").hidden = true;
    try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) {}
  }

  /* ---------------- 임시 저장 (글 내용만) ---------------- */

  // 🔒 학번·이름·비밀번호는 여기에 절대 넣지 않는다
  function draftOf() {
    var d = readForm();
    return { title: d.title, target: d.target, keywords: d.keywords, parts: d.parts, funcs: d.funcs, desc: d.desc };
  }
  function saveDraft() {
    if (S.locked) return;
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draftOf())); } catch (e) {}
  }
  function loadDraft() {
    try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null"); } catch (e) { return null; }
  }

  function changed(f) {
    if (f) S.touched[f] = true;
    S.dirty = true;
    refresh();
    saveDraft();
  }

  /* ---------------- 키워드 ---------------- */

  function addKeywords(text) {
    var added = 0;
    String(text).split(/[,，]/).forEach(function (w) {
      w = Rules.line(w);
      if (!w) return;
      if (S.keywords.length >= Rules.LIMIT.keyword.max) { toast("핵심 키워드는 " + Rules.LIMIT.keyword.max + "개까지예요"); return; }
      if (w.length > Rules.LIMIT.keyword.each) { toast("키워드 하나는 " + Rules.LIMIT.keyword.each + "자까지예요"); return; }
      var k = w.replace(/ /g, "").toLowerCase();
      if (S.keywords.some(function (x) { return x.replace(/ /g, "").toLowerCase() === k; })) { toast("이미 넣은 키워드예요"); return; }
      S.keywords.push(w); added++;
    });
    if (added) { renderKeywords(); changed("keywords"); }
    return added;
  }

  function renderKeywords() {
    var box = $("keywordList");
    box.textContent = "";
    S.keywords.forEach(function (w, i) {
      var c = el("button", "chip on", "# " + w + "  ✕");
      c.type = "button";
      c.setAttribute("aria-label", w + " 지우기");
      c.addEventListener("click", function () {
        if (S.locked) return;
        S.keywords.splice(i, 1); renderKeywords(); changed("keywords");
      });
      box.appendChild(c);
    });
  }

  /* ---------------- 부품 ---------------- */

  function partKey(p) { return p.replace(/ /g, "").toLowerCase(); }
  function hasPart(p) { var k = partKey(p); return S.parts.some(function (x) { return partKey(x) === k; }); }

  function togglePart(p) {
    if (S.locked) return;
    var k = partKey(p);
    var i = -1;
    S.parts.forEach(function (x, j) { if (partKey(x) === k) i = j; });
    if (i >= 0) S.parts.splice(i, 1);
    else {
      if (S.parts.length >= Rules.LIMIT.part.max) { toast("부품은 " + Rules.LIMIT.part.max + "개까지 고를 수 있어요"); return; }
      S.parts.push(p);
    }
    renderParts(); changed("parts");
  }

  function addCustomPart() {
    var inp = $("fPart");
    var p = Rules.line(inp.value).replace(/[,，]/g, " ").replace(/ +/g, " ").trim();
    if (!p) { inp.focus(); return; }
    if (p.length > Rules.LIMIT.part.each) { toast("부품 이름은 " + Rules.LIMIT.part.each + "자까지예요"); return; }
    if (hasPart(p)) { toast("이미 고른 부품이에요"); inp.value = ""; return; }
    togglePart(p);
    inp.value = "";
  }

  function renderPicker() {
    var box = $("partPicker");
    box.textContent = "";
    PARTS.forEach(function (g) {
      var wrap = el("div", "pgroup");
      wrap.appendChild(el("h3", null, g.group));
      var row = el("div", "chips");
      g.items.forEach(function (p) {
        var b = el("button", "chip pick", p);
        b.type = "button";
        b.dataset.part = p;
        b.addEventListener("click", function () { togglePart(p); });
        row.appendChild(b);
      });
      wrap.appendChild(row);
      box.appendChild(wrap);
    });
  }

  function renderParts() {
    var box = $("partList");
    box.textContent = "";
    if (!S.parts.length) box.appendChild(el("span", "empty", "아래 목록에서 눌러 고르세요"));
    S.parts.forEach(function (p) {
      var c = el("button", "chip on", p + "  ✕");
      c.type = "button";
      c.setAttribute("aria-label", p + " 빼기");
      c.addEventListener("click", function () { togglePart(p); });
      box.appendChild(c);
    });
    // 목록 단추의 «골랐음» 표시 — 색 + ✓ 글자 + 굵기(전자칠판·조명에서 색만으로는 안 보인다)
    var picks = $("partPicker").querySelectorAll(".pick");
    for (var i = 0; i < picks.length; i++) {
      var on = hasPart(picks[i].dataset.part);
      picks[i].classList.toggle("on", on);
      picks[i].setAttribute("aria-pressed", on ? "true" : "false");
      picks[i].textContent = (on ? "✓ " : "") + picks[i].dataset.part;
    }
  }

  /* ---------------- 기능 ---------------- */

  function renderFuncs(focusIdx) {
    var ol = $("funcList");
    ol.textContent = "";
    S.funcs.forEach(function (f, i) {
      var li = el("li");
      li.appendChild(el("span", "fno", (i + 1) + "."));
      var inp = el("input");
      inp.value = f;
      inp.maxLength = Rules.LIMIT.func.each;
      inp.placeholder = "예) " + FUNC_EX[i % FUNC_EX.length];
      inp.disabled = S.locked;
      inp.setAttribute("aria-label", "기능 " + (i + 1));
      inp.addEventListener("input", function () { S.funcs[i] = inp.value; changed("funcs"); });
      inp.addEventListener("keydown", function (e) {
        if (e.key !== "Enter") return;
        e.preventDefault();
        var next = ol.querySelectorAll("input")[i + 1];
        if (next) next.focus(); else addFunc();
      });
      li.appendChild(inp);
      if (S.funcs.length > 3 && !S.locked) {
        var x = el("button", "del", "✕");
        x.type = "button";
        x.setAttribute("aria-label", "기능 " + (i + 1) + " 지우기");
        x.addEventListener("click", function () { S.funcs.splice(i, 1); renderFuncs(); changed("funcs"); });
        li.appendChild(x);
      }
      ol.appendChild(li);
    });
    $("btnFunc").hidden = S.locked || S.funcs.length >= Rules.LIMIT.func.max;
    if (focusIdx != null) { var f = ol.querySelectorAll("input")[focusIdx]; if (f) f.focus(); }
  }

  function addFunc() {
    if (S.funcs.length >= Rules.LIMIT.func.max) { toast("기능은 " + Rules.LIMIT.func.max + "개까지예요"); return; }
    S.funcs.push("");
    renderFuncs(S.funcs.length - 1);
  }

  /* ---------------- 검사해서 보여 주기 ---------------- */

  var LABEL = { title: "제목", target: "대상자", keywords: "키워드", parts: "부품", funcs: "기능", desc: "설명" };
  var ORDER = ["title", "target", "keywords", "parts", "funcs", "desc"];

  function refresh() {
    var d = Rules.normalize(readForm());
    var chk = Rules.check(d);
    var miss = {}, warn = {};
    chk.missing.forEach(function (m) { (miss[m.f] = miss[m.f] || []).push(m.msg); });
    chk.warn.forEach(function (m) { (warn[m.f] = warn[m.f] || []).push(m.msg); });

    var counts = { keywords: d.keywords.length, parts: d.parts.length, funcs: d.funcs.length };
    var mins = { keywords: Rules.LIMIT.keyword.min, parts: Rules.LIMIT.part.min, funcs: Rules.LIMIT.func.min };

    ORDER.forEach(function (f) {
      var bad = !!miss[f];
      var badge = document.querySelector('[data-need="' + f + '"]');
      badge.className = "need " + (bad ? "no" : "yes");
      badge.textContent = f in counts
        ? (bad ? counts[f] + " / " + mins[f] + "개" : "✓ " + counts[f] + "개")
        : (bad ? "필수" : "✓");

      var show = S.touched[f] || S.tried;
      var box = document.querySelector('[data-f="' + f + '"]');
      box.classList.toggle("bad", bad && show);
      var msg = document.querySelector('[data-msg="' + f + '"]');
      msg.textContent = "";
      if (bad && show) msg.appendChild(el("span", "err", "⚠ " + miss[f][0]));
      else if (warn[f] && show && !S.locked) msg.appendChild(el("span", "tip", "💡 " + warn[f][0]));
    });

    $("descCount").textContent = d.desc.length + "자" + (d.desc.length < Rules.LIMIT.desc.short ? " (" + Rules.LIMIT.desc.short + "자 이상이면 좋아요)" : "");

    // 아래 막대 — 무엇이 남았나
    var ul = $("checkList");
    ul.textContent = "";
    ORDER.forEach(function (f) {
      var good = !miss[f];
      var txt = LABEL[f] + (f in counts ? " " + counts[f] + (good ? "" : "/" + mins[f]) : "");
      var li = el("li", good ? "ok" : "no", (good ? "✓ " : "✗ ") + txt);
      li.addEventListener("click", function () { jumpTo(f); });
      ul.appendChild(li);
    });

    var left = ORDER.filter(function (f) { return miss[f]; }).length;
    var btn = $("btnSubmit");
    btn.setAttribute("aria-disabled", left ? "true" : "false");
    btn.classList.toggle("wait", !!left);
    btn.textContent = left ? "채울 곳 " + left + "군데 남았어요" : (S.loaded ? "고쳐서 다시 내기 ▶" : "제출하기 ▶");
    return chk;
  }

  function jumpTo(f) {
    var box = document.querySelector('[data-f="' + f + '"]');
    if (!box) return;
    box.scrollIntoView({ behavior: "smooth", block: "center" });
    var inp = box.querySelector("input, textarea");
    if (inp && !inp.disabled) setTimeout(function () { inp.focus({ preventScroll: true }); }, 350);
  }

  /* ---------------- 상태 띠 (불러온 설계) ---------------- */

  function paintStatus() {
    var band = $("statusBand");
    var L = S.loaded;
    band.textContent = "";
    if (!L) { band.hidden = true; return; }
    band.hidden = false;
    band.className = "statusBand st-" + ({ "반려": "rej", "승인": "ok", "재제출": "re" }[L.status] || "sub");
    var head = {
      "반려": "↩ 선생님이 돌려보냈어요 — 고쳐서 다시 내세요",
      "승인": "✅ 선생님이 승인했어요 — 이제 만들기를 시작하세요! (더 고칠 수 없어요)",
      "재제출": "📨 다시 냈어요 — 선생님이 확인하는 중이에요",
      "제출": "📨 냈어요 — 선생님이 확인하는 중이에요"
    }[L.status] || "📨 냈어요";
    band.appendChild(el("b", null, head));
    if (L.reason && (L.status === "반려" || L.status === "재제출")) {
      var r = el("div", "reason");
      r.appendChild(el("span", "rl", L.status === "반려" ? "고칠 점 : " : "지난번 고칠 점 : "));
      r.appendChild(el("span", null, L.reason));
      band.appendChild(r);
    }
    band.appendChild(el("small", null, L.sid + " " + L.name + (L.last ? " · 마지막 제출 " + fmtTime(L.last) : "")));
  }

  function setLocked(on) {
    S.locked = on;
    var ins = $("editor").querySelectorAll("input, textarea, .picker button, #keywordList button, #partList button, #btnKeyword, #btnPart");
    for (var i = 0; i < ins.length; i++) ins[i].disabled = on;
    document.body.classList.toggle("locked", on);
    $("editor").querySelector(".submitBar").hidden = on;
    renderFuncs();
  }

  /* ---------------- 불러오기 ---------------- */

  function doLoad(ev) {
    ev.preventDefault();
    var msg = $("loadMsg");
    msg.textContent = "";
    var id = Rules.checkId($("lSid").value, $("lName").value, $("lPin").value);
    if (!id.ok) { msg.textContent = id.msg; $({ sid: "lSid", name: "lName", pin: "lPin" }[id.f]).focus(); return; }
    if (!Api.ready()) { msg.textContent = Api.message({ code: "not_ready" }); return; }
    var btn = $("btnLoad");
    btn.disabled = true; btn.textContent = "불러오는 중…";
    Api.call({ action: "load", sid: id.sid, name: id.name, pin: id.pin }).then(function (res) {
      btn.disabled = false; btn.textContent = "불러오기";
      if (!res.ok) { msg.textContent = Api.message(res); return; }
      var r = res.record;
      resetAll();
      S.loaded = { sid: id.sid, name: id.name, pin: id.pin, status: r.status, reason: r.reason, last: r.last };
      fillForm(r);
      S.dirty = false;
      $("lPin").value = "";
      $("loadForm").hidden = true;
      paintStatus();
      setLocked(r.status === "승인");
      show("editor");
      if (res.pinReset) toast("비밀번호가 초기화되어 있었어요. 방금 넣은 번호가 새 비밀번호예요.");
    });
  }

  /* ---------------- 제출 창 ---------------- */

  var dlg = {
    open: function (title) {
      $("dlgTitle").textContent = title;
      $("dlgBody").textContent = ""; $("dlgMsg").textContent = ""; $("dlgBtns").textContent = "";
      $("dlg").hidden = false;
    },
    close: function () { $("dlg").hidden = true; },
    btn: function (label, cls, fn) {
      var b = el("button", "big " + (cls || ""), label);
      b.type = "button";
      b.addEventListener("click", fn);
      $("dlgBtns").appendChild(b);
      return b;
    },
    busy: function (on, label) {
      var bs = $("dlgBtns").querySelectorAll("button");
      for (var i = 0; i < bs.length; i++) bs[i].disabled = on;
      if (on) $("dlgMsg").textContent = label || "보내는 중…";
    }
  };

  function startSubmit() {
    S.tried = true;
    var chk = refresh();
    if (!chk.ok) {
      jumpTo(chk.missing[0].f);
      toast("아직 채울 곳이 있어요 — " + chk.missing[0].msg);
      return;
    }
    if (!Api.ready()) { toast(Api.message({ code: "not_ready" })); return; }
    askId();
  }

  // 1단계 — 누가 내는지
  function askId() {
    dlg.open(S.loaded ? "고쳐서 다시 내기" : "제출하기");
    var L = S.loaded;
    var body = $("dlgBody");
    body.appendChild(el("p", "hint", L
      ? "불러올 때 넣은 학번·이름으로 다시 냅니다."
      : "학번·이름과 비밀번호(숫자 4자리)를 넣으세요. 처음 내면 지금 정한 숫자가 비밀번호가 돼요 — 나중에 고치려면 꼭 기억하세요."));
    var row = el("div", "idRow");
    function field(label, id, attrs) {
      var lab = el("label", null, label + " ");
      var inp = el("input"); inp.id = id;
      Object.keys(attrs).forEach(function (k) { inp.setAttribute(k, attrs[k]); });
      lab.appendChild(inp); row.appendChild(lab);
      return inp;
    }
    var sid = field("학번", "dSid", { inputmode: "numeric", maxlength: "5", placeholder: "10305", autocomplete: "off" });
    var name = field("이름", "dName", { maxlength: "15", placeholder: "홍길동", autocomplete: "off" });
    var pin = field("비밀번호", "dPin", { type: "password", inputmode: "numeric", maxlength: "4", placeholder: "4자리", autocomplete: "new-password" });
    body.appendChild(row);
    if (L) { sid.value = L.sid; name.value = L.name; pin.value = L.pin; sid.readOnly = name.readOnly = true; }

    function go() {
      var id = Rules.checkId(sid.value, name.value, pin.value);
      if (!id.ok) { $("dlgMsg").textContent = id.msg; ({ sid: sid, name: name, pin: pin })[id.f].focus(); return; }
      send(id, false);
    }
    [sid, name, pin].forEach(function (i) { i.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); }); });
    dlg.btn(S.loaded ? "다시 내기 ▶" : "제출하기 ▶", "primary", go);
    dlg.btn("취소", "", dlg.close);
    (L ? pin : sid).focus();
  }

  // 2단계 — 보내기 (이미 낸 것이 있으면 덮어쓸지 묻는다)
  function send(id, overwrite) {
    dlg.busy(true);
    var data = Rules.normalize(readForm());
    Api.call({ action: "submit", sid: id.sid, name: id.name, pin: id.pin, data: data, overwrite: overwrite }).then(function (res) {
      dlg.busy(false);
      if (res.ok) return done(id, res);
      if (res.code === "exists") return askOverwrite(id, res);
      $("dlgMsg").textContent = Api.message(res);
    });
  }

  function askOverwrite(id, res) {
    var mine = S.loaded && S.loaded.sid === id.sid;
    dlg.open(mine ? "고친 내용으로 다시 낼까요?" : "이미 낸 설계가 있어요");
    var body = $("dlgBody");
    body.appendChild(el("p", "big2", mine
      ? "고친 내용으로 바꿔 냅니다. 예전 내용은 사라져요."
      : id.sid + " " + id.name + " 학번으로 " + fmtTime(res.last) + "에 낸 설계가 있어요" +
        (res.count > 1 ? " (" + res.count + "번 냄)" : "") + "."));
    if (!mine) body.appendChild(el("p", "warnTxt", "⚠ 지금 쓴 내용으로 덮어쓸까요? 예전 내용은 사라지고 되돌릴 수 없어요."));
    if (res.status === "반려" && res.reason) {
      var r = el("p", "reasonBox");
      r.appendChild(el("b", null, "선생님이 고치라고 한 것 : "));
      r.appendChild(el("span", null, res.reason));
      body.appendChild(r);
    }
    dlg.btn(mine ? "다시 내기 ▶" : "덮어쓰기", "primary", function () { send(id, true); });
    dlg.btn("취소", "", dlg.close);
  }

  // 3단계 — 끝
  function done(id, res) {
    try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) {}
    S.dirty = false;
    S.loaded = { sid: id.sid, name: id.name, pin: id.pin, status: res.status, reason: S.loaded ? S.loaded.reason : "", last: res.at };
    paintStatus(); refresh();
    dlg.open(res.created ? "제출했어요 🎉" : "다시 냈어요 🎉");
    var body = $("dlgBody");
    body.appendChild(el("p", "big2", id.sid + " " + id.name + " · " + fmtTime(res.at)));
    body.appendChild(el("p", null, "선생님이 확인하면 처음 화면의 «📂 내 설계 불러오기» 로 결과를 볼 수 있어요."));
    body.appendChild(el("p", "warnTxt", "🔑 학번·이름·비밀번호(숫자 4자리)를 꼭 기억하세요."));
    if (res.pinReset) body.appendChild(el("p", "hint", "비밀번호가 초기화되어 있었어요 — 방금 넣은 번호가 새 비밀번호예요."));
    // 여럿이 쓰는 태블릿 — «처음으로» 를 먼저 두어 다음 사람에게 내 설계가 남지 않게
    dlg.btn("처음으로 (화면 비우기)", "primary", function () { dlg.close(); resetAll(); show("start"); });
    dlg.btn("내 설계 더 보기", "", dlg.close);
  }

  /* ---------------- 시작 ---------------- */

  function wire() {
    // 대상자 예시
    TARGET_EX.forEach(function (t) {
      var b = el("button", "chip ex", t);
      b.type = "button";
      b.addEventListener("click", function () {
        if (S.locked) return;
        $("fTarget").value = t; changed("target"); $("fTarget").focus();
      });
      $("targetEx").appendChild(b);
    });

    renderPicker(); renderKeywords(); renderParts(); renderFuncs();

    [["fTitle", "title"], ["fTarget", "target"], ["fDesc", "desc"]].forEach(function (p) {
      $(p[0]).addEventListener("input", function () { changed(p[1]); });
    });

    $("fKeyword").addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === ",") {
        e.preventDefault();
        if (addKeywords($("fKeyword").value)) $("fKeyword").value = "";
      }
    });
    $("fKeyword").addEventListener("input", function () {   // 휴대폰 자판은 «,» 키를 따로 주지 않는다
      var v = $("fKeyword").value;
      if (/[,，]/.test(v) && addKeywords(v)) $("fKeyword").value = "";
    });
    $("btnKeyword").addEventListener("click", function () {
      if (addKeywords($("fKeyword").value)) $("fKeyword").value = "";
      $("fKeyword").focus();
    });
    $("btnPart").addEventListener("click", addCustomPart);
    $("fPart").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); addCustomPart(); } });
    $("btnFunc").addEventListener("click", addFunc);
    $("btnSubmit").addEventListener("click", startSubmit);

    $("btnNew").addEventListener("click", function () { $("loadForm").hidden = true; show("editor"); });
    $("btnOpen").addEventListener("click", function () {
      var f = $("loadForm");
      f.hidden = !f.hidden;
      if (!f.hidden) $("lSid").focus();
    });
    $("loadForm").addEventListener("submit", doLoad);

    $("btnBack").addEventListener("click", function () {
      if (S.loaded) {
        // 불러온 설계는 서버에 있으니 화면에서 지운다(다음 사람이 보지 않게)
        if (S.dirty && !S.locked && !window.confirm("고친 내용은 아직 내지 않았어요. 처음으로 가면 사라져요. 갈까요?")) return;
        resetAll();
      }
      show("start");
    });

    window.addEventListener("beforeunload", function (e) {
      if (S.dirty && !S.locked && hasContent()) { e.preventDefault(); e.returnValue = ""; }
    });

    $("notReady").hidden = Api.ready();

    // 새로 고침 뒤 — 쓰던 글 되살리기
    var dr = loadDraft();
    if (dr) {
      fillForm(dr);
      if (hasContent()) { show("editor"); toast("쓰던 내용을 되살렸어요"); return; }
    }
    refresh();
    show("start");
  }

  wire();
})();
