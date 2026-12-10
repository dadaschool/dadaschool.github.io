/* =========================================================
   rules.js — 작품 설계서의 «채워야 하는 것» 규칙 (한 곳)
   ---------------------------------------------------------
   🔴 이 파일 하나를 세 곳이 함께 쓴다.
     ① 학생 화면  : 제출 단추를 열지 말지, 무엇이 모자란지 알려 줄 때
     ② 교사 화면  : ⚠ 표시(기준은 넘었지만 내용이 약한 곳)를 셀 때
     ③ 앱스 스크립트 : 같은 내용을 «규칙» 파일로 붙여 넣어 서버에서도 다시 검사
        (화면을 우회해 이상한 값을 보내도 시트에 들어가지 않게)
   그래서 화면(DOM)·브라우저 저장소를 전혀 쓰지 않는다. 고칠 때는 이 파일만 고치고
   앱스 스크립트의 «규칙» 파일도 똑같이 바꾼다(tools/검사/verify_gas.cjs 가 같은지 본다).

   두 단계로 나눈다
     · missing(필수) : 못 채우면 제출할 수 없다 — 학생 화면의 제출 단추가 잠긴다
     · warn(주의)    : 제출은 되지만 교사 화면에 ⚠ 로 보인다 — 학생 화면에는 «도움말» 로
   ========================================================= */
var Rules = (function () {
  "use strict";

  // 숫자 기준 — 바꾸고 싶으면 여기만
  var LIMIT = {
    title:   { max: 40 },
    target:  { max: 40 },
    keyword: { min: 1, max: 5, each: 15 },
    part:    { min: 3, max: 12, each: 20 },
    func:    { min: 3, max: 8, each: 100, short: 10 },
    desc:    { max: 1000, short: 50 },
    reason:  { max: 200 }
  };

  // 앞뒤 공백을 지우고, 줄 안의 연속 공백을 하나로
  function clean(s) {
    return String(s == null ? "" : s).replace(/[\u0000-\u0009\u000b-\u001f]/g, " ")
      .replace(/[ \u00a0\u3000]+/g, " ").trim();
  }
  // 한 줄짜리 칸 — 줄바꿈도 공백으로
  function line(s) { return clean(String(s == null ? "" : s).replace(/[\r\n]+/g, " ")); }

  // 목록 칸(키워드·부품) — 쉼표는 시트에서 «나누는 기호» 라 글자 안에서는 뺀다
  function list(arr) {
    var out = [], seen = {};
    (Array.isArray(arr) ? arr : []).forEach(function (x) {
      var v = line(x).replace(/[,，]/g, " ").replace(/ +/g, " ").trim();
      var k = v.replace(/ /g, "").toLowerCase();
      if (!v || seen[k]) return;          // 빈 것·같은 것은 한 번만
      seen[k] = true; out.push(v);
    });
    return out;
  }

  // 기능 — 한 줄에 하나. 빈 줄은 버린다
  function funcs(arr) {
    var out = [];
    (Array.isArray(arr) ? arr : []).forEach(function (x) {
      var v = line(x);
      if (v) out.push(v);
    });
    return out;
  }

  // 받은 값을 깨끗하게 — 화면·서버가 같은 모양으로 다룬다
  function normalize(d) {
    d = d || {};
    return {
      title:    line(d.title),
      target:   line(d.target),
      keywords: list(d.keywords),
      parts:    list(d.parts),
      funcs:    funcs(d.funcs),
      desc:     String(d.desc == null ? "" : d.desc).replace(/\r\n?/g, "\n")
                  .split("\n").map(clean).join("\n").replace(/\n{3,}/g, "\n\n").trim()
    };
  }

  function len(s) { return String(s).length; }

  /* 검사 — d 는 normalize 를 거친 값
     돌려주는 것 : { ok, missing:[{f,msg}], warn:[{f,msg}] }
       f = 칸 이름(title·target·keywords·parts·funcs·desc) — 화면이 그 칸을 빨갛게 칠할 때 쓴다 */
  function check(d) {
    var missing = [], warn = [];
    function need(f, msg) { missing.push({ f: f, msg: msg }); }
    function tip(f, msg) { warn.push({ f: f, msg: msg }); }

    if (!d.title) need("title", "작품 제목을 쓰세요");
    else if (len(d.title) > LIMIT.title.max) need("title", "제목은 " + LIMIT.title.max + "자까지 쓸 수 있어요");

    if (!d.target) need("target", "누가 쓸 작품인지(대상자)를 쓰세요");
    else if (len(d.target) > LIMIT.target.max) need("target", "대상자는 " + LIMIT.target.max + "자까지 쓸 수 있어요");

    var k = d.keywords.length;
    if (k < LIMIT.keyword.min) need("keywords", "핵심 키워드를 " + LIMIT.keyword.min + "개 이상 넣으세요");
    else if (k > LIMIT.keyword.max) need("keywords", "핵심 키워드는 " + LIMIT.keyword.max + "개까지예요 (지금 " + k + "개)");
    if (d.keywords.some(function (x) { return len(x) > LIMIT.keyword.each; }))
      need("keywords", "키워드 하나는 " + LIMIT.keyword.each + "자까지예요");

    var p = d.parts.length;
    if (p < LIMIT.part.min) need("parts", "부품을 " + LIMIT.part.min + "개 이상 고르세요 (지금 " + p + "개)");
    else if (p > LIMIT.part.max) need("parts", "부품은 " + LIMIT.part.max + "개까지예요 (지금 " + p + "개)");
    if (d.parts.some(function (x) { return len(x) > LIMIT.part.each; }))
      need("parts", "부품 이름 하나는 " + LIMIT.part.each + "자까지예요");

    var n = d.funcs.length;
    if (n < LIMIT.func.min) need("funcs", "기능을 " + LIMIT.func.min + "개 이상 쓰세요 (지금 " + n + "개)");
    else if (n > LIMIT.func.max) need("funcs", "기능은 " + LIMIT.func.max + "개까지예요 (지금 " + n + "개)");
    if (d.funcs.some(function (x) { return len(x) > LIMIT.func.each; }))
      need("funcs", "기능 한 줄은 " + LIMIT.func.each + "자까지예요");

    if (!d.desc) need("desc", "작품 설명을 쓰세요");
    else if (len(d.desc) > LIMIT.desc.max) need("desc", "설명은 " + LIMIT.desc.max + "자까지예요 (지금 " + len(d.desc) + "자)");

    // ── 주의(제출은 된다) — «기준은 넘었지만 더 다듬으면 좋은 곳»
    if (d.desc && len(d.desc) < LIMIT.desc.short)
      tip("desc", "설명이 짧아요 (" + len(d.desc) + "자) — 어떻게 움직이는지 더 자세히");
    d.funcs.forEach(function (x, i) {
      if (len(x) < LIMIT.func.short) tip("funcs", "기능 " + (i + 1) + "번이 짧아요 — «언제 · 무엇을» 이 드러나게");
    });
    if (k === 1) tip("keywords", "핵심 키워드가 1개뿐이에요");

    return { ok: missing.length === 0, missing: missing, warn: warn };
  }

  /* 학번·이름·비밀번호 — 학번은 5자리(학년 1 + 반 2 + 번호 2) */
  function checkId(sid, name, pin) {
    sid = line(sid); name = line(name).replace(/ /g, ""); pin = line(pin);
    if (!/^[1-3](0[1-9]|1[0-9]|20)(0[1-9]|[1-4][0-9]|50)$/.test(sid))
      return { ok: false, f: "sid", msg: "학번은 5자리 숫자예요 (예: 1학년 3반 5번 → 10305)" };
    if (!/^[가-힣a-zA-Z]{2,15}$/.test(name))
      return { ok: false, f: "name", msg: "이름을 바르게 쓰세요 (한글·영문 2~15자)" };
    if (!/^[0-9]{4}$/.test(pin))
      return { ok: false, f: "pin", msg: "비밀번호는 숫자 4자리예요" };
    return { ok: true, sid: sid, name: name, pin: pin };
  }

  // 10305 → «1학년 3반»
  function classOf(sid) {
    sid = String(sid || "");
    if (!/^\d{5}$/.test(sid)) return "";
    return sid.charAt(0) + "학년 " + Number(sid.substr(1, 2)) + "반";
  }

  return { LIMIT: LIMIT, normalize: normalize, check: check, checkId: checkId, classOf: classOf, line: line };
})();
