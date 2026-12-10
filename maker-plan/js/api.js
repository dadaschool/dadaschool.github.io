/* =========================================================
   api.js — 앱스 스크립트(구글 시트) 부르기
   ---------------------------------------------------------
   · 본문을 JSON 글자로, Content-Type 은 text/plain 으로 보낸다.
     application/json 으로 보내면 브라우저가 «미리 묻기(preflight)» 를 하는데
     앱스 스크립트는 그것에 답하지 못해 요청이 막힌다.
   · 앱스 스크립트는 한 번에 처리할 수 있는 요청 수가 정해져 있다(약 30).
     반 전체가 같은 순간에 누르면 몇 명은 «바빠요» 를 받는다 → 잠깐 쉬었다가
     두 번 더 저절로 다시 보낸다. 그래도 안 되면 화면이 «다시 눌러 주세요» 를 보인다.
   ========================================================= */
var Api = (function () {
  "use strict";

  function url() { return String(window.MAKER_API || "").trim(); }
  function ready() { return !!url(); }

  function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  // 한 번 보내기 — 실패는 모두 {ok:false, code} 로 바꿔 돌려준다(화면이 try/catch 를 몰라도 되게)
  function once(body) {
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 30000) : null;
    return fetch(url(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body),
      redirect: "follow",
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        try { return JSON.parse(t); }
        catch (e) { return { ok: false, code: "server", msg: "응답을 읽을 수 없어요 (" + r.status + ")" }; }
      });
    }).catch(function () {
      return { ok: false, code: "network" };
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      return res;
    });
  }

  // 일시적인 실패(연결·바쁨·서버)만 다시 보낸다 — «비밀번호 틀림» 같은 답은 다시 보내지 않는다
  var RETRY = { network: 1, busy: 1, server: 1 };
  function call(body) {
    if (!ready()) return Promise.resolve({ ok: false, code: "not_ready" });
    var delays = [1500, 3500];
    function go(i) {
      return once(body).then(function (res) {
        if (res && !res.ok && RETRY[res.code] && i < delays.length) {
          return wait(delays[i] + Math.floor(Date.now() % 700)).then(function () { return go(i + 1); });
        }
        return res;
      });
    }
    return go(0);
  }

  // 답의 code → 사람이 읽을 말
  var MSG = {
    not_ready: "아직 저장할 곳이 연결되지 않았어요. 선생님께 말씀하세요.",
    network: "인터넷 연결이 끊겼어요. 연결을 확인하고 다시 눌러 주세요. 쓴 내용은 그대로 있어요.",
    busy: "지금 친구들이 한꺼번에 내고 있어요. 잠깐 뒤에 다시 눌러 주세요.",
    server: "저장하는 곳에서 문제가 생겼어요. 잠깐 뒤에 다시 눌러 주세요.",
    bad_request: "요청이 잘못되었어요. 화면을 새로 고친 뒤 다시 해 보세요.",
    not_found: "그 학번으로 낸 설계가 없어요. 학번을 확인하세요.",
    name_mismatch: "이 학번은 다른 이름으로 제출되어 있어요. 학번과 이름을 다시 확인하고, 그래도 안 되면 선생님께 말씀하세요.",
    bad_pin: "비밀번호가 달라요. 처음 낼 때 정한 숫자 4자리를 넣으세요. 잊었으면 선생님께 초기화를 부탁하세요.",
    too_many: "비밀번호를 여러 번 틀려 10분 동안 잠겼어요. 선생님께 초기화를 부탁하세요.",
    locked: "선생님이 승인한 설계라 더 고칠 수 없어요.",
    incomplete: "아직 채우지 않은 칸이 있어요.",
    bad_code: "교사 코드가 맞지 않아요.",
    no_teacher_code: "아직 교사 코드를 정하지 않았어요. 구글 시트의 메뉴 «🛠 작품 설계서 → 교사 코드 정하기» 로 먼저 정하세요.",
    need_reason: "반려할 때는 무엇을 고칠지 적어 주세요.",
    reason_long: "반려 사유가 너무 길어요(200자까지).",
    not_approved: "승인한 설계가 아니에요."
  };
  function message(res) {
    if (!res) return MSG.server;
    if (res.code === "bad_id" && res.msg) return res.msg;
    if (res.code === "bad_pin" && res.left) return MSG.bad_pin + " (남은 횟수 " + res.left + "번)";
    return MSG[res.code] || (res.msg ? "문제가 생겼어요: " + res.msg : MSG.server);
  }

  return { ready: ready, call: call, message: message };
})();
