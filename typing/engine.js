/* 타자연습 계산 엔진 — 학생 화면이 쓴다 (node 에서도 시험할 수 있게 window 가 없으면 module.exports).

   타수(타/분)  = 입력한 «키 수» ÷ 걸린 분
     · 한글은 두벌식 자판에서 누르는 키 수(자모) 기준: '한' = ㅎ+ㅏ+ㄴ = 3타
       겹모음(ㅘ·ㅙ·ㅚ·ㅝ·ㅞ·ㅟ·ㅢ)과 겹받침(ㄳ·ㄵ·ㄶ·ㄺ·ㄻ·ㄼ·ㄽ·ㄾ·ㄿ·ㅀ·ㅄ)은 2타,
       된소리(ㄲ·ㄸ·ㅃ·ㅆ·ㅉ)와 ㅒ·ㅖ 는 Shift 를 세지 않아 1타
     · 영어·숫자·기호·띄어쓰기는 한 글자 = 1타 (Shift 는 세지 않음)
     · 줄을 넘기는 Enter 와 파이썬 줄 앞 들여쓰기는 세지 않는다
   정확도(%)    = 맞은 글자 ÷ 비교한 글자 × 100   (줄을 넘길 때 남아 있는 글자로 계산 — 고쳐 친 것은 맞은 것으로)
   점수         = 타수 × 정확도 ÷ 100 (반올림) — 장문 순위에 쓴다 */
(function (root) {
  const V2 = new Set([9, 10, 11, 14, 15, 16, 19]);              // 겹모음 (중성 번호)
  const T2 = new Set([3, 5, 6, 9, 10, 11, 12, 13, 14, 15, 18]); // 겹받침 (종성 번호)
  const COMPAT2 = new Set("ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄㅘㅙㅚㅝㅞㅟㅢ");

  function charKeys(ch) {
    const c = ch.codePointAt(0);
    if (c >= 0xac00 && c <= 0xd7a3) {
      const i = c - 0xac00;
      const v = Math.floor((i % 588) / 28), t = i % 28;
      return 1 + (V2.has(v) ? 2 : 1) + (t === 0 ? 0 : T2.has(t) ? 2 : 1);
    }
    if (COMPAT2.has(ch)) return 2;
    if (ch === "\n" || ch === "\r") return 0;
    return 1;
  }

  function keysOf(s) {
    let n = 0;
    for (const ch of String(s)) n += charKeys(ch);
    return n;
  }

  // 파이썬 줄 앞 들여쓰기는 치지 않아도 된다 (화면에는 보여 줌)
  function lineBody(target) { return String(target).replace(/^[ \t]+/, ""); }
  function typedBody(typed) { return String(typed).replace(/^[ \t]+/, ""); }

  /* 한 줄 비교. partial=true 는 시간이 끝나 치다 만 줄: 친 데까지만 비교한다.
     돌려주는 값: keys(입력 키 수), correct(맞은 글자), total(비교한 글자) */
  function compareLine(typed, target, partial = false) {
    const a = [...typedBody(typed)], b = [...lineBody(target)];
    const total = partial ? a.length : Math.max(a.length, b.length);
    let correct = 0;
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] === b[i]) correct++;
    return { keys: keysOf(a.join("")), correct, total };
  }

  // 화면 표시용: 글자마다 상태 ok / bad / cur(지금 치는 글자, 한글 조합 중일 수 있어 판정 보류) / todo
  function marks(typed, target, composing = false) {
    const a = [...typedBody(typed)], b = [...lineBody(target)];
    const out = [];
    for (let i = 0; i < b.length; i++) {
      if (i >= a.length) out.push(i === a.length ? "next" : "todo");
      else if (composing && i === a.length - 1 && a[i] !== b[i]) out.push("cur");
      else out.push(a[i] === b[i] ? "ok" : "bad");
    }
    return { chars: b, marks: out, extra: Math.max(0, a.length - b.length) };
  }

  function stats(sum, ms) {
    const min = Math.max(ms, 1) / 60000;
    const cpm = Math.round(sum.keys / min);
    const acc = sum.total ? Math.round((sum.correct / sum.total) * 1000) / 10 : 0;
    return { cpm, acc, score: Math.round((cpm * acc) / 100) };
  }

  const api = { charKeys, keysOf, compareLine, marks, stats, lineBody };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TypingEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
