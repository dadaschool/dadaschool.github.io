/* =========================================================
   pyclub 실행·채점 엔진 — 학생 화면(index.html)과 교사 화면(teacher.html)이 함께 쓴다.
   pycoding/runner.js 를 바탕으로 했다. 해시 규칙·출력 비교·input() 안내 문구 처리는 pycoding 과 «똑같아야» 한다
   (두 시스템이 같은 문제 은행을 쓰므로, 한 글자라도 다르면 pycoding 문제가 동아리 화면에서 틀린 답이 된다).

   pycoding 과 다른 점
     · 줄 단위 시간 재기(sys.settrace)를 쓰지 않는다 — 코드가 몇 배 느려져 알고리즘 시간 비교가 흐려진다.
       대신 테스트마다 시간을 재고, 제한을 넘으면 Web Worker 를 통째로 끊고 다시 띄운다.
     · 테스트마다 실행 시간(ms)을 돌려준다 → «실제 크기라면» 예상 시간 계산에 쓴다
     · 문제 형식 4가지: io(입력→출력) · func(함수 반환값) · choice(객관식 번호) · short(단답)
       choice · short 는 파이썬을 돌리지 않고 답을 정규화해 해시를 비교한다.
   ========================================================= */
(function (global) {
  "use strict";

  const PYODIDE_VERSION = "0.26.4";
  const INDEX_URL = "https://cdn.jsdelivr.net/pyodide/v" + PYODIDE_VERSION + "/full/";
  const DEFAULT_TIME_SEC = 2;      // 테스트 하나당 시간 제한(초) — 문제마다 timeLimit 으로 바꿀 수 있다
  const GRACE_MS = 1500;           // Worker 쪽 시간 재기 오차·메시지 지연 여유

  /* ---------- Worker 안에서 도는 파이썬 실행기 (server/tools/build.py 도 이 코드를 CPython 으로 실행한다) ---------- */
  const HARNESS = String.raw`
import sys, io, builtins, time, traceback

class _PycOutputLimit(BaseException):
    pass

_PYC_BLOCK = ("js", "pyodide", "pyodide_js", "micropip", "_pyodide")
_pyc_real_import = builtins.__import__

def _pyc_guard_import(name, globals=None, locals=None, fromlist=(), level=0):
    if name.split(".")[0] in _PYC_BLOCK:
        raise ImportError("'" + name + "' 모듈은 이 연습장에서 쓸 수 없어요")
    return _pyc_real_import(name, globals, locals, fromlist, level)

class _PycOut(io.StringIO):
    def write(self, s):
        if self.tell() + len(s) > 2000000:
            raise _PycOutputLimit()
        return super().write(s)

def _pyc_run_one(code, stdin, call, max_sec=0):
    out = _PycOut()
    src = io.StringIO(stdin)

    def _input(prompt=""):
        line = src.readline()
        if line == "":
            raise EOFError("입력이 더 없어요")
        return line.rstrip("\n").rstrip("\r")

    bi = dict(builtins.__dict__)
    bi["input"] = _input
    bi["__import__"] = _pyc_guard_import
    g = {"__name__": "__main__", "__builtins__": bi}
    res = {"stdout": "", "ret": None, "kind": None, "msg": None, "line": None, "ms": 0}
    old = (sys.stdout, sys.stderr, sys.stdin, sys.getrecursionlimit())
    sys.stdout = out
    sys.stderr = out
    sys.stdin = src
    start = time.perf_counter()
    try:
        try:
            compiled = compile(code, "<내 코드>", "exec")
        except SyntaxError as e:
            res["kind"] = type(e).__name__
            res["msg"] = str(e.msg)
            res["line"] = e.lineno
            return res
        start = time.perf_counter()
        try:
            exec(compiled, g)
        except SystemExit:
            pass
        if call:
            r = eval(compile(call, "<채점>", "eval"), g)
            res["ret"] = repr(r)
    except _PycOutputLimit:
        res["kind"] = "OutputLimit"
    except RecursionError as e:
        res["kind"] = "RecursionError"
        res["msg"] = str(e)
    except MemoryError as e:
        res["kind"] = "MemoryError"
    except BaseException as e:
        res["kind"] = type(e).__name__
        res["msg"] = str(e)
        for fr in traceback.extract_tb(e.__traceback__):
            if fr.filename == "<내 코드>":
                res["line"] = fr.lineno
    finally:
        res["ms"] = int((time.perf_counter() - start) * 1000)
        sys.stdout, sys.stderr, sys.stdin = old[0], old[1], old[2]
        sys.setrecursionlimit(old[3])
        res["stdout"] = out.getvalue()
    if max_sec and res["kind"] is None and res["ms"] > max_sec * 1000:
        res["kind"] = "Timeout"
    return res
`;

  // Worker: 테스트를 하나씩 돌리고 끝날 때마다 결과를 보낸다 → 바깥에서 테스트별로 시간을 잴 수 있다
  const WORKER_SRC = `
let py = null;
self.onmessage = async (ev) => {
  const m = ev.data;
  try {
    if (m.type === "init") {
      importScripts(m.indexURL + "pyodide.js");
      py = await loadPyodide({ indexURL: m.indexURL });
      py.runPython(m.harness);
      self.postMessage({ type: "ready" });
      return;
    }
    if (m.type === "run") {
      const fn = py.globals.get("_pyc_run_one");
      for (let i = 0; i < m.cases.length; i++) {
        self.postMessage({ type: "start", id: m.id, i });
        const c = m.cases[i];
        let out;
        try {
          const r = fn(m.code, c.stdin || "", c.call || "", m.maxSec);
          out = r.toJs({ dict_converter: Object.fromEntries });
          r.destroy();
        } catch (e) {
          out = { stdout: "", ret: null, kind: "Crash", msg: String(e && e.message || e).slice(0, 300), line: null, ms: 0 };
        }
        self.postMessage({ type: "case", id: m.id, i, result: out });
        if (out.kind === "Crash") break;
      }
      fn.destroy();
      self.postMessage({ type: "done", id: m.id });
    }
  } catch (e) {
    self.postMessage({ type: m.type === "init" ? "initError" : "runError", id: m.id, error: String(e && e.message || e) });
  }
};`;

  /* ---------- 실행기 ---------- */
  class Runner {
    constructor(onStatus) {
      this.onStatus = onStatus || function () {};
      this.worker = null;
      this.readyPromise = null;
      this.seq = 0;
      this.job = null;
      this.busy = Promise.resolve();
    }

    ready() {
      if (this.readyPromise) return this.readyPromise;
      this.onStatus("loading");
      this.readyPromise = new Promise((resolve, reject) => {
        const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" }));
        const w = new Worker(url);
        this.worker = w;
        w.onmessage = (ev) => this._onMessage(ev.data, resolve, reject);
        w.onerror = (e) => {
          this.onStatus("error", e.message);
          this.readyPromise = null;
          reject(new Error("파이썬 실행기를 시작하지 못했습니다: " + e.message));
        };
        w.postMessage({ type: "init", indexURL: INDEX_URL, harness: HARNESS });
      });
      return this.readyPromise;
    }

    _onMessage(m, resolve, reject) {
      if (m.type === "ready") { this.onStatus("ready"); resolve(); return; }
      if (m.type === "initError") {
        this.onStatus("error", m.error);
        this.readyPromise = null;
        reject(new Error("파이썬을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침하세요. (" + m.error + ")"));
        return;
      }
      const j = this.job;
      if (!j || m.id !== j.id) return;
      if (m.type === "start") j.startCase(m.i);
      else if (m.type === "case") j.caseDone(m.i, m.result);
      else if (m.type === "done") j.finish();
      else if (m.type === "runError") j.fail(new Error(m.error));
    }

    restart() {
      if (this.worker) this.worker.terminate();
      this.worker = null;
      this.readyPromise = null;
      return this.ready();
    }

    /* cases: [{stdin, call}] → [{stdout, ret, kind, msg, line, ms}] (cases 와 같은 길이) */
    run(code, cases, maxSec) {
      const job = this.busy.then(() => this._runAll(code, cases, maxSec || DEFAULT_TIME_SEC));
      this.busy = job.catch(() => {});
      return job;
    }

    // 시간 초과로 Worker 를 끊으면, 다시 띄워 남은 테스트를 이어서 돌린다
    async _runAll(code, cases, maxSec) {
      const results = new Array(cases.length).fill(null);
      let from = 0;
      while (from < cases.length) {
        await this.ready();
        const part = await this._runPart(code, cases.slice(from), maxSec);
        for (let i = 0; i < part.results.length; i++) if (part.results[i]) results[from + i] = part.results[i];
        if (part.killedAt == null) {
          // 비정상 종료(Crash)로 멈췄으면 남은 테스트는 같은 결과로 채운다
          const crash = part.results.find((r) => r && r.kind === "Crash");
          for (let i = from; i < cases.length; i++) if (!results[i]) results[i] = crash || { stdout: "", ret: null, kind: "Crash", msg: null, line: null, ms: 0 };
          if (crash) await this.restart().catch(() => {});
          break;
        }
        results[from + part.killedAt] = { stdout: "", ret: null, kind: "Timeout", msg: null, line: null, ms: Math.round(maxSec * 1000) };
        from += part.killedAt + 1;
        // 한 테스트가 시간 초과면 남은 테스트는 돌리지 않는다 (테스트마다 실행기를 다시 띄우면 수십 초가 걸린다)
        for (let i = from; i < cases.length; i++) results[i] = { stdout: "", ret: null, kind: "Skipped", msg: null, line: null, ms: 0 };
        this.restart().catch(() => {});   // 다음 실행을 위해 미리 다시 띄워 둔다 (기다리지 않음)
        break;
      }
      return results;
    }

    _runPart(code, cases, maxSec) {
      const id = ++this.seq;
      return new Promise((resolve, reject) => {
        const results = new Array(cases.length).fill(null);
        let timer = null;
        const limitMs = maxSec * 1000 + GRACE_MS;
        const job = {
          id,
          startCase: (i) => {
            clearTimeout(timer);
            timer = setTimeout(() => {          // 이 테스트가 제한 시간을 넘김 → 끊는다
              this.job = null;
              if (this.worker) this.worker.terminate();
              this.worker = null; this.readyPromise = null;
              resolve({ results, killedAt: i });
            }, limitMs);
          },
          caseDone: (i, r) => { clearTimeout(timer); results[i] = r; },
          finish: () => { clearTimeout(timer); this.job = null; resolve({ results, killedAt: null }); },
          fail: (e) => { clearTimeout(timer); this.job = null; reject(e); },
        };
        this.job = job;
        this.worker.postMessage({ type: "run", id, code, cases, maxSec });
      });
    }
  }

  /* =========================================================
     C++ 실행기 (2026-12-20 추가) — Runner 와 겉모습이 같다: ready() · run(code, cases, maxSec) · restart()
     → grade · checkExamples 를 그대로 쓴다.
     · 컴파일: YoWASP Clang/LLD(WebAssembly, jsDelivr) 를 module Worker 에서 돌려 wasm32-wasip1 프로그램을 만든다.
       처음 한 번 약 20MB(압축) 를 받는다. 같은 코드는 컴파일 결과를 다시 쓴다.
     · 실행: 따로 둔 Worker 에서 작은 WASI(preview1) 로 돌린다. 테스트마다 새 인스턴스(새 메모리).
       시간 초과면 실행 Worker 만 끊고 다시 띄운다(가볍다). 남은 테스트는 Skipped (파이썬과 같다).
     · stderr 는 채점에 넣지 않는다(대회 채점기와 같게). «실행» 화면에는 보여 준다. main 이 0 이 아닌 값으로 끝나면 오류.
     · 들어 있는 libc++ 는 예외 없이 빌드되어 -fno-exceptions 가 필요하다(try·throw 는 컴파일 오류).
     · libc++ 에 없는 <bits/stdc++.h> 는 표준 헤더 모음으로 만들어 넣는다.
     ========================================================= */
  const CLANG_VERSION = "22.0.0-git20695-13";
  const CLANG_URL = "https://cdn.jsdelivr.net/npm/@yowasp/clang@" + CLANG_VERSION + "/gen/bundle.js";
  const CPP_FLAGS = [
    "-std=gnu++17", "-O2", "-fno-exceptions", "-DONLINE_JUDGE",
    "-flto",                               // 큰 전역 배열(int a[10000000])도 빨리: 일반 .o 는 0 을 다 써서 수십 초 걸린다
    "-Wl,-z,stack-size=67108864",          // 64MB — 큰 지역 배열·깊은 재귀
    "-Wl,--max-memory=536870912",          // 512MB
    "-lc-printscan-long-double",           // printf("%Lf") — 없으면 abort
  ];
  const STDCPP_H = "// pyclub: libc++ 에 없는 bits/stdc++.h 대신 넣는 표준 헤더 모음\n#pragma once\n" + [
    "cassert", "cctype", "cerrno", "cfloat", "climits", "cmath", "cstdio", "cstdlib", "cstring", "ctime", "cstdint", "cinttypes",
    "algorithm", "array", "bitset", "chrono", "complex", "deque", "functional", "iomanip", "iostream", "istream", "ostream",
    "iterator", "limits", "list", "map", "memory", "numeric", "queue", "random", "set", "sstream", "stack", "string",
    "string_view", "tuple", "type_traits", "unordered_map", "unordered_set", "utility", "vector", "optional", "variant",
  ].map((h) => "#include <" + h + ">").join("\n") + "\n";
  const CPP_STARTER = "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n\n    \n    return 0;\n}\n";

  const COMPILE_WORKER_SRC = `
let runClang = null;
self.onmessage = async (ev) => {
  const m = ev.data;
  if (m.type === "init") {
    try {
      runClang = (await import(m.url)).runClang;
      let last = 0;
      await runClang(null, {}, { fetchProgress: (s) => {
        const now = Date.now();
        if (now - last > 250 || s.doneLength >= s.totalLength) { last = now; self.postMessage({ type: "progress", done: s.doneLength, total: s.totalLength }); }
      } });
      self.postMessage({ type: "ready" });
    } catch (e) { self.postMessage({ type: "initError", error: String(e && e.message || e) }); }
    return;
  }
  if (m.type === "compile") {
    const dec = new TextDecoder();
    let err = "";
    const t0 = performance.now();
    try {
      const out = await runClang(["clang++", ...m.flags, "-I", "inc", "main.cpp", "-o", "a.wasm"],
        { "main.cpp": m.code, inc: { bits: { "stdc++.h": m.stdcpp } } },
        { stderr: (b) => { if (b) err += dec.decode(b, { stream: true }); } });
      const wasm = out["a.wasm"];
      self.postMessage({ type: "compiled", id: m.id, wasm: wasm instanceof Uint8Array ? wasm : new TextEncoder().encode(wasm), warn: err, ms: Math.round(performance.now() - t0) });
    } catch (e) {
      self.postMessage({ type: "compiled", id: m.id, error: err || String(e && e.message || e), ms: Math.round(performance.now() - t0) });
    }
  }
};`;

  // 실행 Worker: 작은 WASI preview1. 테스트마다 새 인스턴스.
  const RUN_WORKER_SRC = `
const OUT_LIMIT = 2000000;
let cached = { key: null, mod: null };
class Exit { constructor(c) { this.code = c; } }
class OutLimit {}
function classify(e) {
  const s = String(e && e.message || e);
  if (e instanceof Exit) return null;
  if (e instanceof OutLimit) return ["OutputLimit", null];
  if (/Cannot allocate|Out of memory|out of memory/i.test(s)) return ["MemoryLimit", s];
  if (/call stack|too much recursion|stack overflow/i.test(s)) return ["StackOverflow", s];
  if (/out of bounds/i.test(s)) return ["OutOfBounds", s];
  if (/divi\\w* by zero|remainder by zero|integer overflow/i.test(s)) return ["DivZero", s];
  if (/unreachable/i.test(s)) return ["Abort", s];
  return ["CppCrash", s.slice(0, 300)];
}
function runOne(mod, stdinText, maxSec) {
  const input = new TextEncoder().encode(stdinText);
  let inPos = 0, mem = null, outLen = 0, errLen = 0;
  const out = [], err = [];
  const dv = () => new DataView(mem.buffer);
  const u8 = () => new Uint8Array(mem.buffer);
  const iovs = (ptr, len) => { const v = dv(), a = []; for (let k = 0; k < len; k++) a.push([v.getUint32(ptr + 8 * k, true), v.getUint32(ptr + 8 * k + 4, true)]); return a; };
  const zero2 = (a, b) => { const v = dv(); v.setUint32(a, 0, true); v.setUint32(b, 0, true); return 0; };
  const wasi = {
    args_sizes_get: zero2, environ_sizes_get: zero2,
    args_get: () => 0, environ_get: () => 0,
    fd_write(fd, ptr, len, nw) {
      if (fd !== 1 && fd !== 2) return 8;
      const m8 = u8(); let n = 0;
      for (const [p, l] of iovs(ptr, len)) {
        if (fd === 1) { outLen += l; if (outLen > OUT_LIMIT) throw new OutLimit(); out.push(m8.slice(p, p + l)); }
        else { if (errLen < 65536) err.push(m8.slice(p, p + Math.min(l, 65536 - errLen))); errLen += l; }
        n += l;
      }
      dv().setUint32(nw, n, true); return 0;
    },
    fd_read(fd, ptr, len, nr) {
      if (fd !== 0) return 8;
      const m8 = u8(); let n = 0;
      for (const [p, l] of iovs(ptr, len)) {
        const k = Math.min(l, input.length - inPos);
        m8.set(input.subarray(inPos, inPos + k), p); inPos += k; n += k;
        if (k < l) break;
      }
      dv().setUint32(nr, n, true); return 0;
    },
    fd_fdstat_get(fd, ptr) {
      if (fd > 2) return 8;
      const v = dv(); v.setUint8(ptr, 2); v.setUint16(ptr + 2, 0, true);
      v.setBigUint64(ptr + 8, 0xffffffffffffffffn, true); v.setBigUint64(ptr + 16, 0xffffffffffffffffn, true); return 0;
    },
    fd_prestat_get: () => 8, fd_prestat_dir_name: () => 8,
    fd_seek: (fd) => (fd <= 2 ? 70 : 8), fd_close: () => 0,
    proc_exit(code) { throw new Exit(code); },
    clock_time_get(id, prec, ptr) { dv().setBigUint64(ptr, id === 0 ? BigInt(Date.now()) * 1000000n : BigInt(Math.round(performance.now() * 1e6)), true); return 0; },
    clock_res_get(id, ptr) { dv().setBigUint64(ptr, 1000n, true); return 0; },
    random_get(ptr, len) { const m8 = u8(); for (let o = 0; o < len; o += 65536) crypto.getRandomValues(m8.subarray(ptr + o, ptr + Math.min(len, o + 65536))); return 0; },
    sched_yield: () => 0,
  };
  const imports = {};
  for (const im of WebAssembly.Module.imports(mod)) {
    if (im.kind !== "function") continue;
    (imports[im.module] = imports[im.module] || {})[im.name] = (im.module === "wasi_snapshot_preview1" && wasi[im.name]) || (() => 52);
  }
  let kind = null, msg = null, code = 0, t0 = performance.now();
  try {
    const inst = new WebAssembly.Instance(mod, imports);
    mem = inst.exports.memory;
    t0 = performance.now();
    inst.exports._start();
  } catch (e) {
    if (e instanceof Exit) code = e.code;
    else [kind, msg] = classify(e);
  }
  const ms = Math.round(performance.now() - t0);
  const join = (parts) => { const all = new Uint8Array(parts.reduce((a, b) => a + b.length, 0)); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; } return new TextDecoder().decode(all); };
  const stderr = join(err);
  if (!kind && code !== 0) { kind = "ExitCode"; msg = "main 이 " + code + " 을(를) 돌려주며 끝났어요"; }
  if (kind === "Abort" && stderr.trim()) msg = stderr.trim().split("\\n").slice(-3).join("\\n");
  if (!kind && maxSec && ms > maxSec * 1000) kind = "Timeout";
  return { stdout: kind === "OutputLimit" ? "" : join(out), stderr, ret: null, kind, msg, line: null, ms };
}
self.onmessage = (ev) => {
  const m = ev.data;
  if (m.type !== "run") return;
  try {
    if (cached.key !== m.key) cached = { key: m.key, mod: new WebAssembly.Module(m.wasm) };
  } catch (e) { self.postMessage({ type: "runError", id: m.id, error: String(e && e.message || e) }); return; }
  for (let i = 0; i < m.cases.length; i++) {
    self.postMessage({ type: "start", id: m.id, i });
    self.postMessage({ type: "case", id: m.id, i, result: runOne(cached.mod, m.cases[i].stdin || "", m.maxSec) });
  }
  self.postMessage({ type: "done", id: m.id });
};`;

  // clang 오류 글 → {msg, line, detail}
  function parseCompileError(text) {
    const t = String(text || "").replace(/\x1b\[[0-9;]*m/g, "");
    const m = t.match(/^main\.cpp:(\d+):(\d+): (?:fatal )?error: (.*)$/m);
    if (m) return { msg: m[3], line: Number(m[1]), detail: t.slice(0, 4000) };
    const l = t.match(/^(?:wasm-ld: )?error: (.*)$/m);
    return { msg: l ? l[1] : t.trim().split("\n")[0] || "컴파일하지 못했습니다.", line: null, detail: t.slice(0, 4000) };
  }

  /* C++ 로 풀 때 주의할 문제 (2026-12-20, 정답 코드를 CPython 으로 모든 테스트에 돌려 출력에서 찾음 — 중간 계산의 넘침은 찾지 못함) */
  const CPP_CAUTION = {
    bignum: ["al-2-13", "al-2-30", "koi-1-30"],
    ll: ["al-1-24", "al-1-30", "al-2-06", "al-4-15", "al-5-16", "al-5-26", "al-5-28", "al-5-29", "ds-3-08", "ds-4-20", "ds-4-27",
      "ds-5-12", "ds-5-13", "ds-5-20", "ds-5-25", "ds-5-30", "koi-2-20", "koi-2-29", "koi-4-29", "ss-4-22", "ss-4-24", "ss-5-22"],
    float: ["ss-4-11", "ss-4-12", "ss-4-14", "ss-4-30"],
  };
  function cppCaution(id) {
    if (CPP_CAUTION.bignum.includes(id)) return "답이 long long(약 9.2×10¹⁸)보다 훨씬 커집니다. C++ 로는 큰 수 계산(자릿수를 배열·문자열에 담아 곱하기·더하기)을 직접 만들어야 합니다.";
    if (CPP_CAUTION.ll.includes(id)) return "답(또는 계산 중간 값)이 int 범위(약 21억)를 넘습니다 → long long 을 쓰세요.";
    if (CPP_CAUTION.float.includes(id)) return "소수를 출력하는 문제입니다. double 로 계산하고 문제에서 정한 자릿수로 출력하세요 (예: 넷째 자리까지면 printf(\"%.4f\\n\", x)).";
    return "";
  }

  class CppRunner {
    constructor(onStatus) {
      this.onStatus = onStatus || function () {};
      this.cw = null; this.cReady = null; this.cSeq = 0; this.cJobs = new Map();
      this.rw = null; this.seq = 0; this.job = null;
      this.busy = Promise.resolve();
      this.cache = new Map();      // 코드 → {wasm, key} | {error}
      this.keySeq = 0;
      this.lastCompileMs = 0;
    }

    ready() {
      if (this.cReady) return this.cReady;
      this.onStatus("loading");
      this.cReady = new Promise((resolve, reject) => {
        const url = URL.createObjectURL(new Blob([COMPILE_WORKER_SRC], { type: "text/javascript" }));
        const w = new Worker(url, { type: "module" });
        this.cw = w;
        const failed = (msg) => {
          this.onStatus("error", msg);
          this.cReady = null; this.cw = null; w.terminate();
          reject(new Error("C++ 컴파일러를 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침하세요. (" + msg + ")"));
        };
        w.onerror = (e) => failed(e.message || "Worker 오류");
        w.onmessage = (ev) => {
          const m = ev.data;
          if (m.type === "progress") this.onStatus("loading", m);
          else if (m.type === "ready") { this.onStatus("ready"); resolve(); }
          else if (m.type === "initError") failed(m.error);
          else if (m.type === "compiled") { const j = this.cJobs.get(m.id); if (j) { this.cJobs.delete(m.id); j(m); } }
        };
        w.postMessage({ type: "init", url: CLANG_URL });
      });
      return this.cReady;
    }

    async compile(code) {
      if (this.cache.has(code)) return this.cache.get(code);
      await this.ready();
      const id = ++this.cSeq;
      const m = await new Promise((resolve) => {
        this.cJobs.set(id, resolve);
        this.cw.postMessage({ type: "compile", id, code, flags: CPP_FLAGS, stdcpp: STDCPP_H });
      });
      this.lastCompileMs = m.ms;
      const r = m.error != null ? { error: parseCompileError(m.error) } : { wasm: m.wasm, key: ++this.keySeq };
      if (this.cache.size >= 6) this.cache.delete(this.cache.keys().next().value);
      this.cache.set(code, r);
      return r;
    }

    _runWorker() {
      if (this.rw) return this.rw;
      const url = URL.createObjectURL(new Blob([RUN_WORKER_SRC], { type: "text/javascript" }));
      const w = new Worker(url);
      w.onmessage = (ev) => {
        const m = ev.data, j = this.job;
        if (!j || m.id !== j.id) return;
        if (m.type === "start") j.startCase(m.i);
        else if (m.type === "case") j.caseDone(m.i, m.result);
        else if (m.type === "done") j.finish();
        else if (m.type === "runError") j.fail(new Error(m.error));
      };
      this.rw = w;
      return w;
    }

    restart() {
      if (this.rw) this.rw.terminate();
      this.rw = null;
      return Promise.resolve();
    }

    run(code, cases, maxSec) {
      const job = this.busy.then(() => this._runAll(code, cases, maxSec || DEFAULT_TIME_SEC));
      this.busy = job.catch(() => {});
      return job;
    }

    async _runAll(code, cases, maxSec) {
      if (cases.some((c) => c.call)) throw new Error("함수형 문제는 파이썬으로만 풀 수 있습니다.");
      const c = await this.compile(code);
      if (c.error) return cases.map(() => ({ stdout: "", stderr: "", ret: null, kind: "CompileError", msg: c.error.msg, line: c.error.line, detail: c.error.detail, ms: 0 }));
      const part = await this._runPart(c, cases, maxSec);
      const results = part.results;
      if (part.killedAt != null) {
        results[part.killedAt] = { stdout: "", stderr: "", ret: null, kind: "Timeout", msg: null, line: null, ms: Math.round(maxSec * 1000) };
        for (let i = part.killedAt + 1; i < cases.length; i++) results[i] = { stdout: "", stderr: "", ret: null, kind: "Skipped", msg: null, line: null, ms: 0 };
      }
      for (let i = 0; i < cases.length; i++) if (!results[i]) results[i] = { stdout: "", stderr: "", ret: null, kind: "CppCrash", msg: null, line: null, ms: 0 };
      return results;
    }

    _runPart(c, cases, maxSec) {
      const id = ++this.seq;
      const w = this._runWorker();
      return new Promise((resolve, reject) => {
        const results = new Array(cases.length).fill(null);
        let timer = null;
        const limitMs = maxSec * 1000 + GRACE_MS;
        this.job = {
          id,
          startCase: (i) => {
            clearTimeout(timer);
            timer = setTimeout(() => { this.job = null; this.restart(); resolve({ results, killedAt: i }); }, limitMs);
          },
          caseDone: (i, r) => { clearTimeout(timer); results[i] = r; },
          finish: () => { clearTimeout(timer); this.job = null; resolve({ results, killedAt: null }); },
          fail: (e) => { clearTimeout(timer); this.job = null; reject(e); },
        };
        // 같은 프로그램이면 Worker 가 컴파일한 모듈을 다시 쓴다 (wasm 을 매번 보내도 600KB 남짓)
        w.postMessage({ type: "run", id, key: c.key, wasm: c.wasm, cases: cases.map((x) => ({ stdin: x.stdin || "" })), maxSec });
      });
    }
  }

  /* ---------- 비교·해시 (pycoding 과 똑같이) ---------- */
  function normalize(text) {
    return String(text == null ? "" : text)
      .replace(/\r\n?/g, "\n")
      .split("\n").map((l) => l.replace(/[ \t]+$/, "")).join("\n")
      .replace(/\n+$/, "");
  }

  // 단답·객관식 답: 앞뒤 공백 없애고, 안쪽 공백은 한 칸으로, 쉼표 뒤 공백 통일, 전각 숫자는 반각으로
  function normalizeShort(text) {
    return String(text == null ? "" : text)
      .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
      .replace(/[①②③④⑤]/g, (c) => String("①②③④⑤".indexOf(c) + 1))
      .trim().replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ");
  }

  function answerText(problem, r) {
    if (r.kind) return null;
    return problem.type === "func" ? normalize(r.ret) : normalize(r.stdout);
  }

  async function sha256(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  function hashAnswer(problemId, index, answer) {
    return sha256("pycoding|" + problemId + "|" + index + "|" + answer);
  }

  const isPaper = (p) => p.type === "choice" || p.type === "short";

  function casesOf(problem, list) {
    return list.map((t) => (problem.type === "func" ? { stdin: "", call: t.call || "" } : { stdin: t.input || "", call: "" }));
  }

  function timeOf(problem) {
    const t = Number(problem.timeLimit);
    return t > 0 ? t : DEFAULT_TIME_SEC;
  }

  /* 1교시(필기) 채점 — 파이썬 없이 */
  async function gradePaper(problem, answer) {
    const a = normalizeShort(answer);
    const t = (problem.tests || [])[0];
    const ok = !!a && !!t && (await hashAnswer(problem.id, 0, a)) === t.hash;
    return { passed: ok ? 1 : 0, total: 1, results: [{ ok, kind: null, ms: 0 }], answer: a };
  }

  /* 코드 채점: tests 의 해시와 비교. → {passed, total, results:[{ok, kind, msg, line, ms}], maxMs} */
  async function grade(runner, problem, code) {
    const tests = problem.tests || [];
    const raw = await runner.run(code, casesOf(problem, tests), timeOf(problem));
    const results = [];
    let passed = 0, maxMs = 0, maxMsIndex = -1;
    for (let i = 0; i < tests.length; i++) {
      const r = raw[i];
      const ans = answerText(problem, r);
      const ok = ans != null && (await hashAnswer(problem.id, i, ans)) === tests[i].hash;
      if (ok) passed++;
      if (!r.kind && r.ms >= maxMs) { maxMs = r.ms; maxMsIndex = i; }
      results.push({ ok, kind: r.kind, msg: r.msg, line: r.line, ms: r.ms, detail: r.detail });
    }
    return { passed, total: tests.length, results, maxMs, maxMsIndex };
  }

  /* 예시(정답 공개) 돌려 보기 → [{ok, expected, actual, kind, msg, line, ms}] */
  async function checkExamples(runner, problem, code) {
    const ex = problem.examples || [];
    if (!ex.length) return [];
    const raw = await runner.run(code, casesOf(problem, ex), timeOf(problem));
    return ex.map((e, i) => {
      const r = raw[i];
      const actual = problem.type === "func" ? (r.ret == null ? "" : r.ret) : r.stdout;
      return {
        ok: !r.kind && normalize(actual) === normalize(e.output),
        expected: e.output, actual, kind: r.kind, msg: r.msg, line: r.line, ms: r.ms, input: e.input, call: e.call, detail: r.detail, stderr: r.stderr,
      };
    });
  }

  /* 교사용: 해시가 없는 문제(손으로 쓴 JSON)는 정답 코드·정답으로 예시 출력과 테스트 해시를 만든다 */
  async function buildFromReference(runner, problem) {
    if (isPaper(problem)) {
      const ans = normalizeShort(problem.answer != null ? problem.answer : problem.refCode);
      if (!ans) throw new Error(problem.id + ": 정답(answer)이 없습니다.");
      return Object.assign({}, problem, { refCode: ans, tests: [{ hash: await hashAnswer(problem.id, 0, ans) }] });
    }
    const ref = problem.refCode || "";
    if (!ref.trim()) throw new Error(problem.id + ": 정답 코드가 없습니다.");
    const exIn = problem.examples || [];
    const tIn = problem.tests || [];
    const raw = await runner.run(ref, casesOf(problem, exIn.concat(tIn)), timeOf(problem) * 3);
    const bad = raw.findIndex((r) => r.kind);
    if (bad >= 0) {
      const r = raw[bad];
      const where = bad < exIn.length ? "예시 " + (bad + 1) : "테스트 " + (bad - exIn.length + 1);
      throw new Error(problem.id + ": 정답 코드가 " + where + "에서 오류를 냈습니다 — " + explain(r).title + (r.msg ? " (" + r.msg + ")" : ""));
    }
    const examples = exIn.map((e, i) => {
      const r = raw[i];
      const o = problem.type === "func" ? r.ret : normalize(r.stdout);
      return problem.type === "func" ? { call: e.call, output: o } : { input: e.input || "", output: o };
    });
    const tests = [];
    for (let i = 0; i < tIn.length; i++) {
      const r = raw[exIn.length + i];
      const h = await hashAnswer(problem.id, i, answerText(problem, r));
      tests.push(problem.type === "func" ? { call: tIn[i].call, hash: h } : { input: tIn[i].input || "", hash: h });
    }
    return Object.assign({}, problem, { examples, tests });
  }

  /* ---------- 실제 크기라면 (내 코드) ----------
     scale = {nHere, nFull, ...}. 가장 오래 걸린 테스트 시간으로, 복잡도 가정마다 실제 크기 시간을 어림한다. */
  function estimateMine(scale, ms) {
    if (!scale || !(scale.nHere > 0) || !(scale.nFull > scale.nHere) || !(ms >= 0)) return null;
    const r = scale.nFull / scale.nHere;
    const t = Math.max(ms, 1) / 1000;
    const lg = Math.log2(scale.nFull) / Math.max(1, Math.log2(scale.nHere));
    return [
      { label: "O(N)", sec: t * r },
      { label: "O(N log N)", sec: t * r * lg },
      { label: "O(N²)", sec: t * r * r },
    ];
  }

  function fmtSec(sec) {
    if (sec < 0.01) return "0.01초 미만";
    if (sec < 10) return sec.toFixed(2).replace(/\.?0+$/, "") + "초";
    if (sec < 120) return Math.round(sec) + "초";
    if (sec < 7200) return "약 " + Math.round(sec / 60) + "분";
    if (sec < 172800) return "약 " + Math.round(sec / 3600) + "시간";
    return "약 " + Math.round(sec / 86400).toLocaleString("ko-KR") + "일";
  }

  /* ---------- 오류 안내 ---------- */
  const HINTS = {
    Timeout: ["시간 초과", "제한 시간 안에 끝나지 않았어요. 무한 반복이 없는지, 더 빠른 알고리즘(복잡도)이 있는지 생각해 보세요."],
    Skipped: ["채점 안 함", "앞의 테스트가 시간 초과라 남은 테스트는 돌리지 않았어요."],
    Crash: ["실행기 멈춤", "파이썬 실행기가 멈췄어요. 재귀가 너무 깊거나 메모리를 너무 많이 썼을 수 있어요."],
    OutputLimit: ["출력이 너무 많아요", "출력이 너무 많아서 멈췄어요."],
    MemoryError: ["메모리 부족", "메모리를 너무 많이 썼어요. 큰 리스트를 여러 개 만들지 않는지 확인하세요."],
    SyntaxError: ["문법 오류", "괄호·따옴표 짝, 콜론(:), 철자를 확인하세요."],
    IndentationError: ["들여쓰기 오류", "줄 앞 공백(들여쓰기)이 맞지 않아요."],
    TabError: ["들여쓰기 오류", "탭과 공백이 섞여 있어요. 공백 4칸으로 통일하세요."],
    NameError: ["이름 오류", "만들지 않은 변수나 함수 이름을 썼어요. 철자와 대소문자를 확인하세요."],
    TypeError: ["자료형 오류", "자료형이 맞지 않는 연산이에요. input() 으로 받은 값은 문자열입니다."],
    ValueError: ["값 오류", "바꿀 수 없는 값을 바꾸려 했거나, 한 줄의 입력 개수가 맞지 않아요."],
    ZeroDivisionError: ["0으로 나누기", "0으로 나눌 수 없어요."],
    EOFError: ["입력 부족", "입력을 준 것보다 더 많이 읽으려 했어요."],
    IndexError: ["범위 오류", "리스트·문자열의 없는 위치를 썼어요. 경계(0, N-1)를 확인하세요."],
    KeyError: ["키 오류", "딕셔너리에 없는 키를 찾았어요."],
    AttributeError: ["속성 오류", "그 값에는 없는 기능(. 뒤의 이름)을 썼어요."],
    RecursionError: ["재귀 깊이 초과", "재귀가 너무 깊어요. 종료 조건을 확인하거나 sys.setrecursionlimit 또는 반복문으로 바꿔 보세요."],
    ImportError: ["불러오기 오류", "이 연습장에서는 쓸 수 없는 모듈이에요."],
    ModuleNotFoundError: ["불러오기 오류", "없는 모듈이에요."],
    // C++
    CompileError: ["컴파일 오류", "컴파일러 메시지(영어)를 읽고 그 줄을 확인하세요."],
    OutOfBounds: ["메모리 범위 밖 접근", "배열·vector 의 없는 칸을 썼거나(인덱스 -1, N 등), 지역 배열이 너무 커요. 경계를 확인하고, 큰 배열은 main 밖(전역)에 두세요."],
    StackOverflow: ["재귀가 너무 깊어요", "브라우저에서는 재귀 깊이가 대회 채점기보다 얕아요(대략 수만 단계). 종료 조건을 확인하고, 깊이가 큰 DFS 는 스택(반복문)으로 바꿔 보세요."],
    DivZero: ["0으로 나누기", "0으로 나누거나 나머지를 구했어요(정수). 나누는 값이 0이 될 수 있는지 확인하세요."],
    Abort: ["프로그램이 멈춤 (abort)", "assert 실패, vector::at 의 범위 밖, 메모리 부족(너무 큰 배열·vector) 등으로 멈췄어요."],
    MemoryLimit: ["메모리 부족", "메모리(512MB)를 넘었어요. 배열 크기를 확인하세요."],
    ExitCode: ["main 이 0 이 아닌 값으로 끝남", "대회 채점기는 main 이 0 이 아니면 «런타임 에러» 로 봅니다. 마지막에 return 0; 을 쓰세요."],
    CppCrash: ["실행기 멈춤", "C++ 실행기가 멈췄어요. 다시 해 보고, 계속되면 선생님께 알려 주세요."],
  };

  // 흔한 컴파일 오류 → 한국어 힌트 (clang 메시지는 영어)
  const CPP_HINTS = [
    [/expected ';'/, "세미콜론(;)이 빠졌어요. 오류 줄이나 바로 윗줄 끝을 보세요."],
    [/use of undeclared identifier '(cin|cout|cerr|endl|vector|string|sort|min|max|swap|pair|map|set|queue|stack|deque|priority_queue|getline|reverse|abs)'/, "using namespace std; 를 썼는지, 필요한 #include(또는 #include <bits/stdc++.h>)가 있는지 확인하세요."],
    [/use of undeclared identifier|undeclared identifier/, "선언하지 않은 이름이에요. 철자·대소문자와, 쓰기 전에 선언했는지(위치) 확인하세요."],
    [/cannot use '(try|throw)' with exceptions disabled|exceptions disabled/, "이 채점기는 예외(try · throw · catch)를 쓸 수 없어요. 조건문으로 바꿔 주세요."],
    [/expected '\}'|extraneous closing brace|expected '\)'|expected ']'/, "괄호 { } ( ) [ ] 의 짝이 맞지 않아요."],
    [/file not found/, "없는 헤더 파일이에요. 철자를 확인하세요(<bits/stdc++.h> 는 쓸 수 있어요)."],
    [/no matching function|no matching constructor|no matching member/, "함수에 넘긴 값의 개수나 자료형이 맞지 않아요."],
    [/redefinition of|conflicting types/, "같은 이름을 두 번 정의했어요."],
    [/no member named/, "그 자료형에는 없는 기능(. 뒤 이름)을 썼어요."],
    [/cannot initialize|incompatible|no viable conversion|invalid operands/, "자료형이 맞지 않아요."],
    [/'main' must return 'int'/, "main 은 int main() 으로 써야 해요."],
    [/undefined symbol: main|undefined symbol: _?main/, "main 함수가 없어요."],
    [/undefined symbol/, "선언만 하고 몸체를 만들지 않은 함수가 있어요."],
    [/expected expression|expected unqualified-id|expected/, "문법이 맞지 않아요. 오류 줄 앞뒤를 확인하세요."],
  ];
  function cppCompileHint(msg) {
    for (const [re, h] of CPP_HINTS) if (re.test(msg || "")) return h;
    return HINTS.CompileError[1];
  }

  function explain(r) {
    const h = HINTS[r.kind] || ["실행 오류 (" + r.kind + ")", "오류 메시지를 읽고 코드를 확인하세요."];
    const hint = r.kind === "CompileError" ? cppCompileHint(r.msg) : h[1];
    return { title: h[0], hint, line: r.line || null, msg: r.msg || "" };
  }

  /* ---------- 문제 묶음·주제 ---------- */
  const BANKS = {
    pyclub: {
      name: "동아리",
      topics: [
        { key: "ds", name: "자료구조" }, { key: "al", name: "알고리즘" }, { key: "ss", name: "정렬·탐색" },
        { key: "koi", name: "정올대비" }, { key: "w1", name: "1교시준비" },
      ],
      levels: { 1: "기초", 2: "기본", 3: "중급", 4: "심화", 5: "고급" },
    },
    pycoding: {
      name: "pycoding",
      topics: [
        { key: "out", name: "출력" }, { key: "in", name: "입력" }, { key: "calc", name: "연산" },
        { key: "if", name: "조건" }, { key: "loop", name: "반복" }, { key: "func", name: "함수" },
      ],
      levels: { 1: "따라하기", 2: "적용", 3: "응용", 4: "도전" },
    },
  };
  const bankOf = (topic) => (BANKS.pyclub.topics.some((t) => t.key === topic) ? "pyclub" : "pycoding");
  const topicName = (topic) => {
    for (const b of Object.values(BANKS)) { const t = b.topics.find((x) => x.key === topic); if (t) return t.name; }
    return topic;
  };

  global.PyClub = {
    Runner, CppRunner, CPP_STARTER, CPP_CAUTION, cppCaution, CPP_FLAGS, CLANG_URL, STDCPP_H, grade, gradePaper, checkExamples, buildFromReference, normalize, normalizeShort, explain, hashAnswer,
    estimateMine, fmtSec, isPaper, timeOf, BANKS, bankOf, topicName, PYODIDE_VERSION, INDEX_URL, HARNESS, DEFAULT_TIME_SEC,
  };
})(typeof window !== "undefined" ? window : globalThis);
