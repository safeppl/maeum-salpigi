(function () {
  const API_URL = "https://script.google.com/macros/s/AKfycby3FN9AR9b-2Q8Kzj0vmMtEIFqGLE0Vlq8LJA19VaavcNEfk2hpd2vXBKuMvw5_Us7SyA/exec";
  const DEMO = !API_URL;

  const qs = new URLSearchParams(location.search);
  const token = qs.get("t") || "";
  const app = document.getElementById("app");
  const e = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const SCALE = ["전혀 그렇지 않다", "그렇지 않다", "그렇다", "매우 그렇다"];
  const S = { screen: "loading", data: null, saving: {}, round: {}, photos: {} }; // photos[code]: 아직 저장 안 한 활동사진(base64)

  async function api(payload) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 30000);
    try {
      const res = await fetch(API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload), signal: ctl.signal });
      return await res.json();
    } finally { clearTimeout(timer); }
  }

  function noTokenScreen() {
    return '<div class="sec-intro"><p class="eyebrow">일경험 코치 화면</p><h2>개인 링크로 들어와 주세요</h2>' +
      '<p class="muted">담당자에게 받은 코치 링크로 다시 들어와 주세요.</p></div>';
  }
  function errorScreen() {
    return '<div class="sec-intro"><p class="eyebrow">일경험 코치 화면</p><h2>불러오지 못했어요</h2>' +
      '<button class="btn btn-primary btn-block" onclick="location.reload()">다시 시도하기</button></div>';
  }

  function adaptRow(p, factor, scores) {
    const cur = scores ? scores[factor] : null;
    return '<div class="adapt-row"><span class="adapt-label">' + e(factor) + '</span><div class="adapt-opts">' +
      SCALE.map((label, i) => '<label title="' + e(label) + '"><input type="radio" name="adapt-' + e(p.code) + '-' + e(factor) + '" value="' + i + '" ' + (cur === i ? "checked" : "") + '>' + i + '</label>').join("") +
      '</div></div>';
  }

  // 계획서의 활동 요일 문자열("월:3,수:3" 또는 옛 형식 "월,수") → { 월: 3, 수: 3 } (시간 없으면 null)
  const DAYS7 = ["월", "화", "수", "목", "금", "토", "일"];
  function parseDays(str) {
    const o = {}; String(str || "").split(",").forEach(t => { const m = t.trim().match(/^(.)(?::([\d.]+))?$/); if (m && DAYS7.indexOf(m[1]) >= 0) o[m[1]] = m[2] ? Number(m[2]) : null; });
    return o;
  }
  function fmtDays(str) { const o = parseDays(str); return DAYS7.filter(d => d in o).map(d => d + (o[d] ? " " + o[d] + "h" : "")).join(" · "); }

  // 계획 대비 실제: 최근 4주를 요일별로 "실제 시간 / 계획 시간"으로 보여줘요(반려된 기록은 빼요).
  function planVsActual(plan, history) {
    const planned = plan ? parseDays(plan.weekdays) : {};
    const ymd = d => d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
    const today = new Date(), todayStr = ymd(today);
    const mon = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
    const actual = {}; (history || []).filter(h => h.state !== "반려").forEach(h => { actual[h.date] = (actual[h.date] || 0) + (Number(h.hours) || 0); });
    const hasPlan = Object.keys(planned).some(d => planned[d]);
    let rows = "";
    for (let w = 0; w < 4; w++) {
      const start = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() - 7 * w);
      let tp = 0, ta = 0, cells = "";
      for (let i = 0; i < 7; i++) {
        const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), ds = ymd(day), name = DAYS7[i];
        const inPlan = plan && ds >= plan.startDate && ds <= plan.endDate, p = inPlan && planned[name] ? planned[name] : 0, a = Math.round((actual[ds] || 0) * 100) / 100;
        tp += p; ta += a;
        let txt = "", col = "var(--muted)";
        if (p && (ds < todayStr || (ds === todayStr && a > 0))) { txt = (a >= p ? "✓ " : a > 0 ? "△ " : "✗ ") + a + "/" + p; col = a >= p ? "var(--accent)" : a > 0 ? "var(--dawn)" : "#C0392B"; }
        else if (p) txt = (ds === todayStr ? "오늘 " : "예정 ") + p;
        else if (a > 0) { txt = "+" + a; col = "var(--accent)"; }
        cells += '<td style="text-align:center;color:' + col + '">' + txt + '</td>';
      }
      rows += '<tr style="border-top:1px solid var(--line)"><td style="white-space:nowrap">' + ymd(start).slice(5) + ' 주</td>' + cells + '<td style="text-align:center"><b>' + Math.round(ta * 100) / 100 + '</b>' + (tp ? "/" + tp : "") + 'h' + (tp && ta > tp ? ' <span style="color:#C0392B;font-size:11px">초과 ' + Math.round((ta - tp) * 100) / 100 + '</span>' : "") + '</td></tr>';
    }
    return '<details class="plan-block" open><summary>계획 대비 실제 (최근 4주' + (hasPlan ? "" : " · 계획서에 요일별 시간이 없어요") + ')</summary>' +
      '<div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%;font-size:12.5px"><tr style="color:var(--muted)"><th style="text-align:left">주</th>' + DAYS7.map(d => '<th>' + d + '</th>').join("") + '<th>합계</th></tr>' + rows + '</table></div>' +
      '<div class="coach-meta">칸 = 실제 시간/계획 시간 · ✓ 계획 채움 · △ 일부 · ✗ 안 함 · +는 계획 밖 활동 · 합계의 빨간 "초과"는 계획 시간을 넘긴 시간(보상금 제외) · 인증 대기 기록도 포함</div></details>';
  }

  function planBlock(p) {
    const plan = p.plan;
    if (!plan) return '<div class="plan-block"><p class="adapt-title">활동 계획서</p><p class="list-note">아직 제출 전이에요.</p></div>';
    const details = '<p class="list-note"><b>목표</b> ' + e(plan.goal) + '</p>' +
      '<p class="list-note"><b>기간</b> ' + e(plan.startDate) + ' ~ ' + e(plan.endDate) + '</p>' +
      '<p class="list-note"><b>장소</b> ' + e(plan.location) + '</p>' +
      '<p class="list-note"><b>주요 활동</b> ' + e(plan.content) + '</p>' +
      '<p class="list-note"><b>주당 희망 시간</b> ' + e(plan.weeklyHours) + '시간</p>' +
      (plan.weekdays ? '<p class="list-note"><b>활동 요일</b> ' + e(fmtDays(plan.weekdays)) + '</p>' : "");
    if (plan.status !== "대기") {
      const chip = plan.status === "승인" ? "ok" : "watch";
      return '<div class="plan-block"><p class="adapt-title">활동 계획서 <span class="chip ' + chip + '">' + e(plan.status) + '</span></p>' + details +
        (plan.comment ? '<p class="list-note"><b>코치 코멘트</b> ' + e(plan.comment) + '</p>' : "") + '</div>';
    }
    return '<div class="plan-block"><p class="adapt-title">활동 계획서 <span class="chip info">검토 대기</span></p>' + details +
      '<textarea placeholder="반려할 경우 사유를 적어주세요 (승인 시 생략 가능)" data-plan-comment="' + e(p.code) + '"></textarea>' +
      '<div class="plan-actions">' +
      '<button class="btn btn-primary btn-sm plan-approve" data-code="' + e(p.code) + '">승인</button>' +
      '<button class="btn btn-ghost btn-sm plan-reject" data-code="' + e(p.code) + '">반려</button>' +
      '</div><div class="save-msg" id="plan-msg-' + e(p.code) + '"></div></div>';
  }

  // 코칭 멘트: 회차를 고르고 실제 코칭한 날짜를 적어요. 이미 쓴 회차를 고르면 내용이 채워져 있고, 저장하면 덮어써요.
  function commentForm(p) {
    const cs = p.comments || [], maxR = cs.reduce((m, c) => Math.max(m, c.round || 0), 0);
    const r = S.round[p.code] || (cs.length ? cs[0].round || 1 : 1);
    const ex = cs.find(c => c.round === r);
    const today = new Date(), td = today.getFullYear() + "-" + ("0" + (today.getMonth() + 1)).slice(-2) + "-" + ("0" + today.getDate()).slice(-2);
    const opts = []; for (let n = 1; n <= Math.max(6, maxR + 1, r); n++) opts.push('<option value="' + n + '"' + (n === r ? " selected" : "") + '>' + n + '회차' + (cs.some(c => c.round === n) ? " ✓ 작성함" : "") + '</option>');
    return '<div class="adapt-block"><p class="adapt-title">코칭 멘트 · 일경험 적응도 관찰 (0=전혀 그렇지 않다 ~ 3=매우 그렇다)</p>' +
      '<div class="form-row" style="margin:0 0 8px"><select id="round-' + e(p.code) + '" data-roundpick="' + e(p.code) + '" style="flex:none;min-width:150px">' + opts.join("") + '</select>' +
      '<label class="coach-meta">코칭 날짜 <input type="date" id="cdate-' + e(p.code) + '" value="' + e(ex ? ex.date : td) + '"></label></div>' +
      S.data.factors.map(f => adaptRow(p, f, ex ? ex.scores : null)).join("") + '</div>' +
      '<textarea placeholder="이 회차 코칭 멘트를 남겨주세요." data-code="' + e(p.code) + '">' + e(ex ? ex.comment : "") + '</textarea>' +
      '<div class="adapt-block"><p class="adapt-title">활동 사진 증빙 <span class="muted">(선택 · 한 번에 최대 6장)</span></p>' +
      (ex && ex.photos && ex.photos.length ? '<div class="coach-meta">이 회차에 이미 올린 사진 ' + ex.photos.length + '장 — 저장하면 새 사진이 덧붙여져요.</div>' : "") +
      '<input type="file" accept="image/*" multiple data-photo="' + e(p.code) + '"><div class="phv" id="phv-' + e(p.code) + '">' + photoPreview(p.code) + '</div></div>';
  }
  // 사진 미리보기: 저장 전까지는 화면에만 있어요(✕로 뺄 수 있어요). 다시 그려져도 남아 있게 S.photos에 둬요.
  function photoPreview(code) {
    return (S.photos[code] || []).map((b, i) => '<span class="ph"><img src="data:image/jpeg;base64,' + b + '" alt=""><button type="button" data-phdel="' + e(code) + '|' + i + '" title="빼기">✕</button></span>').join("");
  }
  function resizePhoto(file, maxSize) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("read_fail"));
      reader.onload = ev => {
        const img = new Image();
        img.onerror = () => reject(new Error("decode_fail"));
        img.onload = () => {
          const k = Math.min(1, maxSize / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
          const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
          cv.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(cv.toDataURL("image/jpeg", 0.7).split(",")[1]);
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }
  async function addPhotos(code, files) {
    const list = S.photos[code] = S.photos[code] || [];
    const box = document.getElementById("msg-" + code);
    for (const f of Array.from(files)) {
      if (list.length >= 6) { if (box) box.textContent = "사진은 한 번에 6장까지 올릴 수 있어요."; break; }
      try { list.push(await resizePhoto(f, 1280)); } catch (err) { if (box) box.textContent = "사진 한 장을 읽지 못했어요."; }
    }
    const pv = document.getElementById("phv-" + code); if (pv) pv.innerHTML = photoPreview(code);
  }

  function participantCard(p) {
    return '<div class="coach-card" id="p-' + e(p.code) + '">' +
      '<div class="coach-top"><b>' + e(p.code) + ' · ' + e(p.name) + '</b><span class="chip ' + (p.met ? "ok" : "watch") + '">' + p.thisWeekHours + 'h / ' + (p.weeklyMinHours || 6) + 'h' + (p.met ? " 충족" : "") + '</span></div>' +
      '<div class="coach-meta">단계: ' + e(p.stage) + (p.pendingCount ? ' · 인증 대기 ' + p.pendingCount + '건' : '') + '</div>' +
      planBlock(p) + planVsActual(p.plan, p.history) + attendBlock(p) +
      commentForm(p) +
      '<button class="btn btn-ghost btn-sm coach-save" data-code="' + e(p.code) + '">저장</button>' +
      '<div class="save-msg" id="msg-' + e(p.code) + '"></div>' +
      '</div>';
  }

  // ───── 집체코칭 출석: 참여자별로 서명한 회차를 보고 [확인]하면 그 회차 출석이 인정돼요 ─────
  const attRows = () => ((S.att && S.att.rows) || []).filter(r => r.code && r.name);
  function attGroups() {
    const map = {};
    attRows().forEach(r => { const k = r.biz + "|" + r.date + "|" + r.round; (map[k] = map[k] || { biz: r.biz, date: r.date, round: r.round, rows: [] }).rows.push(r); });
    return Object.keys(map).map(k => map[k]).sort((x, y) => (y.date + y.round).localeCompare(x.date + x.round));
  }
  function attendBlock(p) {
    if (!S.att) return '<div class="adapt-block"><p class="adapt-title">집체코칭 출석</p><div class="coach-meta">불러오는 중…</div></div>';
    if (S.att.failed) return '<div class="adapt-block"><p class="adapt-title">집체코칭 출석</p><div class="coach-meta">불러오지 못했어요. 새로고침해 주세요.</div></div>';
    const mine = attRows().filter(r => r.code === p.code).sort((x, y) => x.round - y.round);
    const ok = mine.filter(r => r.confirmed).length;
    return '<div class="adapt-block"><p class="adapt-title">집체코칭 출석 — <b>' + ok + '회 확인</b>' + (mine.length > ok ? ' · 확인 대기 ' + (mine.length - ok) + '회' : '') + '</p>' +
      (mine.length ? mine.map(r => '<div class="coach-meta" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span><b>' + r.round + '회차</b>' + (r.round === 1 ? " (오리엔테이션)" : "") + ' · ' + e(r.date) + ' · ' + e(r.at) + ' 서명</span>' +
        '<span class="chip ' + (r.confirmed ? "ok" : "info") + '">' + (r.confirmed ? "확인됨" : "확인 대기") + '</span>' +
        '<button class="btn ' + (r.confirmed ? "btn-ghost" : "btn-primary") + ' btn-sm" data-attok="' + r.rowIndex + '">' + (r.confirmed ? "확인 취소" : "출석 확인") + '</button></div>').join("")
        : '<div class="coach-meta">아직 서명한 회차가 없어요.</div>') + '</div>';
  }
  // 확인이 끝난 회차는 날짜·사업별로 모아 참석명부 PDF를 받을 수 있어요.
  function pdfSection() {
    const gs = attGroups().filter(g => g.rows.some(r => r.confirmed));
    if (!gs.length) return "";
    return '<details class="plan-block" style="margin-bottom:12px"><summary>참석명부 PDF 받기 (' + gs.length + '건)</summary>' +
      '<div class="coach-meta">출석 확인을 누르면 명부 PDF가 드라이브 4. 연도별 사업/참석명부 폴더에 자동으로 저장돼요. 아래 버튼은 내 컴퓨터로 내려받을 때만 써요.</div>' +
      gs.map((g, gi) => '<div class="coach-meta" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' + e(g.date) + ' · ' + e(g.biz) + ' · ' + g.round + '회차 — 확인 ' + g.rows.filter(r => r.confirmed).length + '명 ' +
        '<button class="btn btn-primary btn-sm" data-pdf="' + e(g.biz) + '|' + e(g.date) + '|' + g.round + '">명부 PDF 다운로드</button></div>').join("") + '</details>';
  }
  async function loadAtt() { try { const r = await api({ action: "coachAttendList", token }); S.att = r.ok ? r : { rows: [], failed: true }; } catch (err) { S.att = { rows: [], failed: true }; } }
  function downloadPdf(name, b64) {
    const bin = atob(b64), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  app.addEventListener("click", async ev => {
    const ok = ev.target.closest("button[data-attok]"), pd = ev.target.closest("button[data-pdf]");
    if (!ok && !pd) return;
    const btn = ok || pd, label = btn.textContent; btn.disabled = true; btn.textContent = pd ? "만드는 중(10~20초)…" : "처리 중…";
    try {
      if (ok) {
        const r = attRows().find(x => x.rowIndex === Number(ok.dataset.attok));
        const res = await api({ action: "coachAttendConfirm", token, items: [{ rowIndex: r.rowIndex, name: r.name, date: r.date, round: r.round, confirmed: !r.confirmed }] });
        if (!res.ok) alert(res.error === "changed" ? "그 사이 기록이 바뀌었어요. 새로고침해 주세요." : "저장하지 못했어요: " + res.error);
        // 확인이 바뀌면 그 회차 명부 PDF를 드라이브 사업 폴더에 자동으로 다시 저장해요(기다리지 않음, 확인된 사람이 없으면 서버가 건너뜀).
        else api({ action: "coachAttendPdf", token, biz: r.biz, date: r.date, round: Number(r.round) }).catch(() => {});
      } else {
        const [biz, date, round] = pd.dataset.pdf.split("|");
        const res = await api({ action: "coachAttendPdf", token, biz, date, round: Number(round) });
        if (!res.ok) alert("명부를 만들지 못했어요: " + res.error);
        else if (res.data) downloadPdf(res.name, res.data);
      }
    } catch (err) { alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
    await loadAtt(); render();
  });

  function dashboard() {
    const d = S.data;
    // 사업 → 참여자 순서로 고르면 그 사람의 보고서 칸만 보여요(여러 사업·여러 참여자를 맡은 코치용).
    const ps = d.participants, bizs = Array.from(new Set(ps.map(p => p.biz || "미분류")));
    if (!S.biz || bizs.indexOf(S.biz) < 0) S.biz = bizs[0];
    const inBiz = ps.filter(p => (p.biz || "미분류") === S.biz);
    if (!S.code || !inBiz.some(p => p.code === S.code)) S.code = inBiz.length ? inBiz[0].code : null;
    const sel = ps.length
      ? '<div style="margin:0 0 10px;display:flex;flex-wrap:wrap;gap:8px"><select id="bizPick" style="font:inherit;padding:7px 9px;border:1px solid var(--line);border-radius:8px;min-width:150px">' + bizs.map(b => '<option value="' + e(b) + '"' + (b === S.biz ? " selected" : "") + '>' + e(b) + ' (' + ps.filter(p => (p.biz || "미분류") === b).length + '명)</option>').join("") + '</select>' +
        '<select id="partPick" style="font:inherit;padding:7px 9px;border:1px solid var(--line);border-radius:8px;min-width:200px">' + inBiz.map(p => '<option value="' + e(p.code) + '"' + (p.code === S.code ? " selected" : "") + '>' + e(p.name) + ' · ' + e(p.stage) + (p.pendingCount ? ' · 인증 대기 ' + p.pendingCount : "") + '</option>').join("") + '</select></div>'
      : "";
    const cur = ps.find(p => p.code === S.code);
    const cards = cur ? sel + participantCard(cur) : (ps.length ? sel : '<p class="empty">담당하고 있는 참여자가 없어요.</p>');
    return '<div class="brand"><b>일경험 코치 화면</b><span>' + e(d.coachName) + ' 코치님</span></div>' +
      pdfSection() +
      cards;
  }

  function render() {
    let body;
    if (S.screen === "loading") body = '<div class="sec-intro"><p class="eyebrow">일경험 코치 화면</p><h2>불러오는 중…</h2></div>';
    else if (S.screen === "no-token") body = noTokenScreen();
    else if (S.screen === "error") body = errorScreen();
    else body = dashboard();
    app.innerHTML = body;
    bind();
  }

  app.addEventListener("change", ev => {
    if (ev.target.dataset && ev.target.dataset.photo) { addPhotos(ev.target.dataset.photo, ev.target.files); ev.target.value = ""; return; }
    if (ev.target.id === "bizPick") { S.biz = ev.target.value; S.code = null; render(); }
    else if (ev.target.id === "partPick") { S.code = ev.target.value; render(); }
    else if (ev.target.dataset && ev.target.dataset.roundpick) { S.round[ev.target.dataset.roundpick] = Number(ev.target.value); S.photos[ev.target.dataset.roundpick] = []; render(); } // 회차를 바꾸면 아직 저장 안 한 사진은 비워요
  });

  app.addEventListener("click", ev => { // 미리보기의 ✕ — 나중에 다시 그려지는 칸이라 위임으로 받아요
    const b = ev.target.closest("button[data-phdel]"); if (!b) return;
    const [c, i] = b.dataset.phdel.split("|"); (S.photos[c] || []).splice(Number(i), 1);
    const pv = document.getElementById("phv-" + c); if (pv) pv.innerHTML = photoPreview(c);
  });
  function bind() {
    document.querySelectorAll(".coach-save").forEach(btn => btn.addEventListener("click", () => saveComment(btn.dataset.code)));
    document.querySelectorAll(".plan-approve").forEach(btn => btn.addEventListener("click", () => reviewPlan(btn.dataset.code, "승인")));
    document.querySelectorAll(".plan-reject").forEach(btn => btn.addEventListener("click", () => reviewPlan(btn.dataset.code, "반려")));
  }

  async function reviewPlan(code, decision) {
    const msg = document.getElementById("plan-msg-" + code);
    const ta = document.querySelector('textarea[data-plan-comment="' + code + '"]');
    const comment = ta ? ta.value.trim() : "";
    if (decision === "반려" && !comment) { msg.textContent = "반려 사유를 적어주세요."; return; }
    msg.textContent = "처리하는 중…";
    try {
      if (!DEMO) {
        const r = await api({ action: "coachReviewPlan", token, code, decision, comment });
        if (!r.ok) throw new Error(r.error || "fail");
      }
      await load();
    } catch (err) {
      msg.textContent = "처리하지 못했어요. 다시 시도해 주세요.";
    }
  }

  async function saveComment(code) {
    const ta = document.querySelector('textarea[data-code="' + code + '"]');
    const msg = document.getElementById("msg-" + code);
    const comment = ta.value.trim();
    const scores = {};
    for (const f of S.data.factors) {
      const picked = document.querySelector('input[name="adapt-' + code + '-' + f + '"]:checked');
      if (!picked) { msg.textContent = "적응도 4개 항목을 모두 골라주세요."; return; }
      scores[f] = Number(picked.value);
    }
    const round = Number(document.getElementById("round-" + code).value), date = document.getElementById("cdate-" + code).value;
    if (!date) { msg.textContent = "코칭 날짜를 입력해 주세요."; return; }
    msg.textContent = "저장하는 중…";
    try {
      if (!DEMO) {
        const r = await api({ action: "coachComment", token, code, round, date, comment, scores, photos: S.photos[code] || [] });
        if (!r.ok) { if (r.error === "too_many_photos" || r.error === "photo_failed") { msg.textContent = r.error === "too_many_photos" ? "이 회차 사진이 너무 많아요(최대 12장)." : "사진을 저장하지 못했어요. 다시 시도해 주세요."; return; } throw new Error(r.error || "fail"); }
        S.round[code] = round; S.photos[code] = [];
        await load(); // 저장한 내용이 목록에 반영되게 다시 불러와요
      }
      const m2 = document.getElementById("msg-" + code); if (m2) m2.textContent = "저장했어요.";
    } catch (err) {
      msg.textContent = "저장하지 못했어요. 다시 시도해 주세요.";
    }
  }

  async function load() {
    try {
      if (DEMO) {
        S.data = { coachName: "체험", weekStart: "2026-01-01", factors: ["관심", "통제", "호기심", "자신감"], participants: [] };
      } else {
        const r = await api({ action: "coachStatus", token });
        if (!r.ok) throw new Error(r.error || "fail");
        S.data = r;
      }
      S.screen = "ready"; render();
      if (!DEMO) loadAtt().then(render);
    } catch (err) {
      S.screen = "error"; render();
    }
  }

  if (!token) { S.screen = "no-token"; render(); }
  else { render(); load(); }
})();
