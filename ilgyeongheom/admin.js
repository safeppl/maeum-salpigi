(function () {
  const API_URL = "https://script.google.com/macros/s/AKfycby3FN9AR9b-2Q8Kzj0vmMtEIFqGLE0Vlq8LJA19VaavcNEfk2hpd2vXBKuMvw5_Us7SyA/exec";
  const DEMO = !API_URL;

  const qs = new URLSearchParams(location.search);
  const token = qs.get("t") || "";
  const app = document.getElementById("app");
  const e = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const won = n => new Intl.NumberFormat("ko-KR").format(Math.round(n || 0)) + "원";

  const S = { screen: "loading", data: null, q: "", filter: "진행중", biz: "", code: null, view: "dash", coachSel: "", open: { roster: false, coach: false } };
  const STAGES = ["신청", "코칭", "계획서작성", "일경험 진행", "서비스 종료", "만족도조사", "사후검사", "완료"];

  async function api(payload) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 30000);
    try {
      const res = await fetch(API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload), signal: ctl.signal });
      return await res.json();
    } finally { clearTimeout(timer); }
  }

  function noTokenScreen() {
    return '<div class="sec-intro"><p class="eyebrow">일경험 관리자 대시보드</p><h2>개인 링크로 들어와 주세요</h2>' +
      '<p class="muted">스프레드시트 메뉴 [일경험 관리 → 관리자 대시보드 링크 보기]에서 받은 링크로 들어와 주세요.</p></div>';
  }
  function errorScreen() {
    return '<div class="sec-intro"><p class="eyebrow">일경험 관리자 대시보드</p><h2>불러오지 못했어요</h2>' +
      '<p class="muted">' + e(S.err || "잠시 뒤 다시 열어 주세요.") + '</p>' +
      '<button class="btn btn-primary btn-block" onclick="location.reload()">다시 시도하기</button></div>';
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

  function planChip(status) {
    if (!status) return '<span class="chip muted">계획서 미제출</span>';
    const cls = status === "승인" ? "ok" : status === "반려" ? "watch" : "info";
    return '<span class="chip ' + cls + '">계획서 ' + e(status) + '</span>';
  }

  function participantRow(p) {
    return '<div class="coach-card">' +
      '<div class="coach-top"><b>' + e(p.code) + ' · ' + e(p.name) + '</b>' +
      '<span class="chip ' + (p.met ? "ok" : "watch") + '">' + p.thisWeekHours + 'h / ' + p.weeklyMinHours + 'h' + (p.met ? " 충족" : "") + '</span></div>' +
      '<div class="coach-meta">사업: ' + e(p.biz || "미분류") + ' · 코치: ' + e(p.coach || "—") + ' · 단계: ' + e(p.stage) + (p.pendingCount ? ' · 인증 대기 ' + p.pendingCount + '건' : '') + '</div>' +
      '<div class="coach-meta">누적 활동 <b>' + p.cumulativeHours + '시간</b> · 누적 금액 <b>' + won(p.accruedAmount) + '</b> · 누적 지급액 <b>' + won(p.paidAmount) + '</b> · 미지급액 <b style="color:' + (p.unpaidAmount ? "var(--dawn)" : "inherit") + '">' + won(p.unpaidAmount) + '</b> · 지급가능 잔액 <b style="color:' + (p.remainCap != null && p.remainCap < 0 ? "#C0392B" : "inherit") + '">' + (p.remainCap == null ? "한도 미설정" : won(p.remainCap)) + '</b></div>' +
      (p.capHours ? '<div class="coach-meta">1인당 한도 <b>' + p.capHours + '시간(' + won(p.capAmount) + ')</b> 중 인정 ' + Math.round(p.accruedAmount / (p.rate || 12000) * 100) / 100 + '시간 · 시급 ' + won(p.rate) + '</div>' : "") +
      (p.minOverride ? '<div class="banner" style="margin:2px 0"><b>개별 기준 ' + p.minOverride + '시간 적용 중</b> — 사업 기준보다 낮은 시간을 채운 주도 보상 대상이에요.' + (p.minReason ? ' (사유: ' + e(p.minReason) + ')' : "") + '</div>' : "") +
      (p.periodWeeks ? '<div class="coach-meta">완주 현황: 주 기준시간(' + p.weeklyMinHours + '시간) 채운 주 <b>' + p.metWeeks + '주</b> / 사업 기간 ' + p.periodWeeks + '주' + (p.weeklyPayCap ? ' · 주 지급 상한 ' + p.weeklyPayCap + '시간' : "") + '</div>' : "") +
      (p.limitedHours ? '<div class="banner warn" style="margin:2px 0"><b>주 지급 상한 ' + p.weeklyPayCap + '시간 초과 ' + p.limitedHours + '시간</b> — 한도를 기간 전체에 고르게 지급하려고 한 주에 인정하는 시간을 넘긴 부분은 제외돼요.</div>' : "") +
      (p.outsideHours ? '<div class="banner warn" style="margin:2px 0"><b>사업 기간 밖 활동 ' + p.outsideHours + '시간</b> — 지급 기간(' + e(p.periodStart || "") + ' ~ ' + e(p.periodEnd || "") + ') 밖이라 보상금에서 제외돼요.</div>' : "") +
      (p.cappedHours ? '<div class="banner warn" style="margin:2px 0"><b>1인당 한도 도달</b> — 한도를 넘긴 ' + p.cappedHours + '시간은 보상금에서 제외돼요.</div>' : "") +
      (p.overHours ? '<div class="banner warn" style="margin:2px 0"><b>계획 초과 ' + p.overHours + '시간</b> — 주 계획(' + p.weeklyPlanHours + '시간)을 넘긴 시간은 보상금에서 제외돼요. (' + p.overWeeks.map(w => w.week + ' 주 ' + w.hours + 'h').join(", ") + ')</div>' : "") +
      '<div class="coach-meta">연락처: ' + e(p.phone || "—") + ' · 상태: ' + e(p.status) + '</div>' +
      '<div class="form-row" style="margin:0"><span class="coach-meta">단계</span><select id="stage-' + e(p.code) + '" style="flex:none;min-width:150px">' + STAGES.map(x => '<option value="' + x + '"' + (x === p.stage ? " selected" : "") + '>' + x + '</option>').join("") + '</select><button class="btn btn-ghost btn-sm" data-onestage="' + e(p.code) + '" data-name="' + e(p.name) + '">변경</button></div>' +
      '<div class="form-row" style="margin:0"><span class="coach-meta">상태</span><select id="pst-' + e(p.code) + '" style="flex:none;min-width:150px">' + ["진행중", "중단", "완료"].map(x => '<option value="' + x + '"' + (x === p.status ? " selected" : "") + '>' + x + '</option>').join("") + '</select><button class="btn btn-ghost btn-sm" data-onepst="' + e(p.code) + '" data-name="' + e(p.name) + '">변경</button></div>' +
      '<div class="form-row" style="margin:0"><span class="coach-meta">개별 주 기준시간</span><input id="mh-' + e(p.code) + '" type="number" min="0" step="0.5" value="' + (p.minOverride || "") + '" placeholder="사업 기준(' + e(p.weeklyMinHours) + ')" style="flex:none;width:130px"><input id="mr-' + e(p.code) + '" value="' + e(p.minReason || "") + '" placeholder="사유(필수) 예: 건강 사정으로 주당 활동 제한" style="flex:1;min-width:200px"><button class="btn btn-ghost btn-sm" data-setmin="' + e(p.code) + '">저장</button></div>' +
      '<div class="form-row" style="margin:0"><span class="coach-meta">담당 코치</span><select id="coach-' + e(p.code) + '" style="flex:none;min-width:150px"><option value="__none">(미지정)</option>' +
        ((S.data.coaches || []).map(c => '<option value="' + e(c.name) + '"' + (c.name === p.coach ? " selected" : "") + '>' + e(c.name) + '</option>').join("")) + '</select><button class="btn btn-ghost btn-sm" data-onecoach="' + e(p.code) + '">지정</button></div>' +
      planChip(p.planStatus) + planBlock(p) + commentsBlock(p) + planVsActual(p.plan, p.history) + pendingBlock(p) + historyBlock(p) + ledgerBlock(p) + payBlock(p) +
      '<div><button class="btn btn-ghost btn-sm" data-sendlink="' + e(p.code) + '" data-who="part">참여자 링크 문자 보내기</button> <button class="btn btn-ghost btn-sm" data-copy="' + e(p.link) + '">🔗 링크 복사</button> <button class="btn btn-ghost btn-sm" data-delpart="' + e(p.code) + '" data-name="' + e(p.name) + '">🗑 이 참여자 삭제</button></div>' +
      '</div>';
  }

  // 2026-11-23: 관리자가 이 화면에서 바로 계획서 승인/반려와 출퇴근 기록 인증을 할 수 있어요
  function planBlock(p) {
    const pl = p.plan;
    if (!pl) return "";
    let h = '<details class="plan-block"' + (pl.status === "대기" ? " open" : "") + '><summary>계획서 보기</summary>' +
      '<div class="coach-meta">목표: ' + e(pl.goal) + '</div>' +
      '<div class="coach-meta">기간: ' + e(pl.startDate) + ' ~ ' + e(pl.endDate) + ' · 주 ' + e(pl.weeklyHours) + '시간' + (pl.weekdays ? ' (' + e(fmtDays(pl.weekdays)) + ')' : "") + ' · 장소: ' + e(pl.location) + '</div>' +
      '<div class="coach-meta">활동 내용: ' + e(pl.content) + '</div>' +
      (pl.comment ? '<div class="coach-meta">코멘트: ' + e(pl.comment) + '</div>' : '');
    if (pl.status === "대기" || pl.status === "반려") {
      h += '<textarea id="cm-' + e(p.code) + '" placeholder="코멘트(반려할 때는 사유를 꼭 적어 주세요)"></textarea>' +
        '<div style="display:flex;gap:6px;margin-top:6px">' +
        '<button class="btn btn-primary btn-sm" data-plan="승인" data-code="' + e(p.code) + '">계획서 승인</button>' +
        '<button class="btn btn-ghost btn-sm" data-plan="반려" data-code="' + e(p.code) + '">반려</button></div>';
    }
    return h + '</details>';
  }
  // 지급 기록: 실제로 지급한 금액을 입력하면 합계가 누적 지급액이 되고, 1인당 한도 금액에서 뺀 값이 지급가능 잔액이에요.
  function ledgerBlock(p) {
    const ps = p.payments || [], today = new Date(), td = today.getFullYear() + "-" + ("0" + (today.getMonth() + 1)).slice(-2) + "-" + ("0" + today.getDate()).slice(-2);
    const warn = p.remainCap != null && p.remainCap < 0 ? '<div class="banner warn" style="margin:4px 0"><b>1인당 한도 초과 지급</b> — 한도 ' + won(p.capAmount) + '보다 ' + won(-p.remainCap) + ' 더 지급됐어요.</div>' : (ps.length && p.paidAmount > p.accruedAmount ? '<div class="coach-meta" style="color:var(--dawn)">※ 지금까지 발생한 금액(' + won(p.accruedAmount) + ')보다 더 지급한 상태예요(선지급).</div>' : "");
    return '<details class="plan-block" open><summary>지급 기록 (지급 ' + won(p.paidAmount) + ' · 지급가능 잔액 ' + (p.remainCap == null ? "한도 미설정" : won(p.remainCap)) + ')</summary>' + warn +
      (ps.length ? ps.map(x => '<div class="coach-meta" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:6px;margin-top:6px"><b>' + e(x.date) + '</b> ' + won(x.amount) + (x.memo ? ' · ' + e(x.memo) : "") + ' <button class="btn btn-ghost btn-sm" data-delpay="' + x.rowIndex + '" data-code="' + e(p.code) + '" data-date="' + e(x.date) + '" data-amount="' + x.amount + '">삭제</button></div>').join("") : '<div class="coach-meta">입력한 지급 기록이 없어요. (없으면 월별 지급내역의 지급완료 금액을 지급액으로 봐요)</div>') +
      '<div class="form-row" style="margin-top:8px"><input id="pd-' + e(p.code) + '" type="date" value="' + td + '" style="flex:none;min-width:150px"><input id="pa-' + e(p.code) + '" type="number" min="1" placeholder="지급액(원)" style="flex:none;width:140px"><input id="pm-' + e(p.code) + '" placeholder="메모(예: 11/30 중간 지급)" style="flex:1;min-width:160px"><button class="btn btn-primary btn-sm" data-addpay="' + e(p.code) + '">지급 기록 추가</button></div>' +
      '<div class="coach-meta">입력한 지급액의 합계가 누적 지급액이 되고, <b>지급가능 잔액 = 1인당 한도 금액 − 누적 지급액</b>이에요. (아래 월별 지급내역의 "지급완료"는 그 달을 다시 계산하지 않게 막는 표시예요)</div></details>';
  }
  // 지급내역(월별): 지급완료 ↔ 예정 표시. 시트 [지급내역]의 지급상태를 그대로 바꿔요.
  function payBlock(p) {
    const ps = p.pays || [];
    if (!ps.length) return '<div class="coach-meta">지급내역: 아직 없어요. (출퇴근을 인증하면 자동으로 만들어져요. 급하면 대시보드 [보상금 다시 계산하기])</div>';
    return '<details class="plan-block"><summary>지급내역 ' + ps.length + '건 (지급완료 ' + ps.filter(x => x.status === "지급완료").length + ' · 예정 ' + ps.filter(x => x.status !== "지급완료").length + ')</summary>' +
      ps.map(x => '<div class="coach-meta" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:6px;margin-top:6px"><b>' + e(x.month) + '</b> ' + e(x.hours) + '시간 · ' + won(x.amount) + ' · 지급일 ' + e(x.date || "—") +
        ' <span class="chip ' + (x.status === "지급완료" ? "ok" : "info") + '">' + e(x.status) + '</span>' +
        '<button class="btn ' + (x.status === "지급완료" ? "btn-ghost" : "btn-primary") + ' btn-sm" data-setpay="' + x.rowIndex + '" data-code="' + e(p.code) + '" data-month="' + e(x.month) + '" data-to="' + (x.status === "지급완료" ? "예정" : "지급완료") + '">' + (x.status === "지급완료" ? "예정으로 되돌리기" : "지급완료 처리") + '</button></div>').join("") + '</details>';
  }
  const STATE_CHIP = { "인증": "ok", "반려": "watch", "대기": "info" };
  function histLine(h, name) {
    return '<div class="coach-meta" style="border-top:1px solid var(--line);padding-top:6px;margin-top:6px"><b>' + e(h.date) + '</b> ' + (name ? e(name) + ' ' : "") + e(h.type) + ' · ' + e(h.timeIn) + '~' + e(h.timeOut) + ' (' + e(h.hours) + '시간) ' +
      '<span class="chip ' + STATE_CHIP[h.state] + '">' + h.state + (h.at ? " " + e(h.at) : "") + '</span>' +
      (h.place ? ' · ' + e(h.place) : "") + (h.job ? '<br>직무: ' + e(h.job) : "") + (h.reason ? '<br>반려 사유: ' + e(h.reason) : "") + '</div>';
  }
  // 코치가 회차별로 남긴 코칭 멘트(시트 [주간 코치보고])를 참여자 화면에서 바로 봐요.
  function commentsBlock(p) {
    const cs = p.comments || [];
    return '<details class="plan-block"' + (cs.length ? " open" : "") + '><summary>코칭 멘트 ' + cs.length + '건</summary>' +
      (cs.length ? cs.map(c => '<div class="coach-meta" style="border-top:1px solid var(--line);padding-top:6px;margin-top:6px"><b>' + (c.round ? c.round + '회차 · ' : "") + e(c.date) + '</b> · 적응도 ' + e(c.avg) +
        ' (' + Object.keys(c.scores || {}).map(f => e(f) + ' ' + (c.scores[f] == null ? "-" : c.scores[f])).join(" · ") + ')<br><span style="white-space:pre-wrap">' + e(c.comment) + '</span>' +
        (c.photos && c.photos.length ? '<br>📷 활동사진 ' + c.photos.length + '장: ' + c.photos.map((u, i) => '<a href="' + e(u) + '" target="_blank">' + (i + 1) + '</a>').join(" · ") : "") + '</div>').join("") : '<div class="coach-meta">아직 코치가 남긴 멘트가 없어요.</div>') +
      '</details>';
  }
  function historyBlock(p) {
    const hs = p.history || [];
    if (!hs.length) return "";
    return '<details class="plan-block"><summary>출퇴근 기록 전체 ' + hs.length + '건 (인증 ' + hs.filter(h => h.state === "인증").length + ' · 반려 ' + hs.filter(h => h.state === "반려").length + ' · 대기 ' + hs.filter(h => h.state === "대기").length + ')</summary>' + hs.map(h => histLine(h)).join("") + '</details>';
  }
  function pendingBlock(p) {
    if (!p.pending || !p.pending.length) return "";
    return '<details class="plan-block" open><summary>출퇴근 기록 인증 대기 ' + p.pending.length + '건</summary>' +
      p.pending.map(c => '<div class="coach-meta" style="border-top:1px solid var(--line);padding-top:6px;margin-top:6px">' +
        '<b>' + e(c.date) + '</b> ' + e(c.type) + ' · ' + e(c.timeIn) + '~' + e(c.timeOut) + ' (' + e(c.hours) + '시간)' +
        (c.place ? ' · ' + e(c.place) : '') + (c.mood ? ' · 기분: ' + e(c.mood) : '') +
        (c.job ? '<br>직무: ' + e(c.job) : '') + (c.note ? '<br>소감: ' + e(c.note) : '') +
        (c.photo ? '<br><a href="' + e(c.photo) + '" target="_blank" rel="noopener">사진 보기</a>' : '') +
        '<br><button class="btn btn-primary btn-sm" style="margin-top:4px" data-checkin="' + c.rowIndex + '" data-code="' + e(p.code) + '" data-date="' + e(c.date) + '">인증</button>' +
        ' <button class="btn btn-ghost btn-sm" style="margin-top:4px" data-reject="' + c.rowIndex + '" data-code="' + e(p.code) + '" data-date="' + e(c.date) + '">반려</button></div>').join("") +
      '</details>';
  }
  const ERR_ = { missing_comment: "반려할 때는 사유를 적어 주세요.", no_plan: "계획서를 찾지 못했어요.", changed: "그 사이 기록이 바뀌었어요. 새로고침해 주세요.", forbidden: "관리자 토큰이 맞지 않아요." };
  app.addEventListener("click", async ev => {
    const b = ev.target.closest("button[data-plan], button[data-checkin], button[data-reject]");
    if (!b) return;
    const code = b.dataset.code;
    let payload;
    if (b.dataset.plan) {
      const cm = document.getElementById("cm-" + code);
      if (b.dataset.plan === "승인" && !confirm(code + " 계획서를 승인할까요? 승인하면 단계가 '일경험 진행'으로 넘어가요.")) return;
      payload = { action: "adminReviewPlan", token, code: code, decision: b.dataset.plan, comment: cm ? cm.value : "" };
    } else if (b.dataset.reject) {
      // 반려 사유는 참여자 앱에 그대로 보여요
      const reason = prompt(code + " " + b.dataset.date + " 기록을 반려할게요. 참여자가 다시 작성할 수 있게 사유를 적어 주세요.");
      if (reason === null) return;
      payload = { action: "adminRejectCheckin", token, code: code, rowIndex: Number(b.dataset.reject), date: b.dataset.date, reason: reason };
    } else {
      payload = { action: "adminApproveCheckin", token, code: code, rowIndex: Number(b.dataset.checkin), date: b.dataset.date };
    }
    b.disabled = true; const label = b.textContent; b.textContent = "처리 중…";
    try {
      const r = await api(payload);
      if (!r.ok) { alert(ERR_[r.error] || ("처리하지 못했어요: " + r.error)); b.disabled = false; b.textContent = label; return; }
      await load(); // 최신 상태로 다시 그려요
    } catch (err) { alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); b.disabled = false; b.textContent = label; }
  });

  // 2026-11-27: 마음살피기 관리자 화면처럼 좌측 사이드바(검색·사업·상태·목록) + 우측 본문. 시트 [일경험 관리] 메뉴 기능도 대시보드에 모았어요.
  const $ = id => document.getElementById(id);
  function matches(p) {
    const q = S.q.trim();
    const inF = S.filter === "전체" || p.status === S.filter;
    const inB = !S.biz || p.biz === S.biz;
    const inY = !S.year || (p.start || "").slice(0, 4) === S.year;
    return inF && inB && inY && (!q || String(p.name).indexOf(q) >= 0 || String(p.code).indexOf(q) >= 0);
  }
  function renderSide() {
    if (!S.data) return;
    const d = S.data, ps = d.participants;
    const bizs = Array.from(new Set((d.bizList && d.bizList.length ? d.bizList : ["도봉구", "용인시", "미래내일일경험", "갭이어"]).concat(ps.map(p => p.biz).filter(Boolean))));
    $("bizFilter").innerHTML = ['<option value="">전체 사업</option>'].concat(bizs.map(b => '<option value="' + e(b) + '"' + (b === S.biz ? " selected" : "") + '>' + e(b) + '</option>')).join("");
    const years = Array.from(new Set(ps.map(p => (p.start || "").slice(0, 4)).filter(Boolean))).sort().reverse();
    if (S.year && years.indexOf(S.year) < 0) S.year = "";
    $("yearFilter").innerHTML = ['<option value="">전체 연도</option>'].concat(years.map(y => '<option value="' + y + '"' + (y === S.year ? " selected" : "") + '>' + y + '년</option>')).join("");
    const cnt = st => st === "전체" ? ps.length : ps.filter(p => p.status === st).length;
    $("filters").innerHTML = ["진행중", "전체", "중단", "완료"].map(f => '<button data-f="' + f + '" class="' + (f === S.filter ? "on" : "") + '">' + f + " " + cnt(f) + '</button>').join("");
    $("nav").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === S.view && !S.code));
    const isCoach = S.view === "coach" && !S.code;
    ["bizFilter", "yearFilter", "filters"].forEach(id => { $(id).style.display = isCoach ? "none" : ""; });
    $("search").placeholder = isCoach ? "코치 이름 검색" : "이름·참여번호 검색";
    if (isCoach) {
      const q = S.q.trim();
      $("list").innerHTML = (d.coaches || []).filter(c => !q || String(c.name).indexOf(q) >= 0).map(c =>
        '<div class="p-item' + (c.name === S.coachSel ? " on" : "") + '" data-coach="' + e(c.name) + '"><b>' + e(c.name) + '</b><span class="p-meta">담당 ' + (c.count || 0) + '명' + (c.phone ? " · " + e(c.phone) : "") + '</span></div>').join("") ||
        '<div class="empty" style="padding:12px">해당하는 코치가 없어요.</div>';
      return;
    }
    $("list").innerHTML = ps.filter(matches).map(p =>
      '<div class="p-item' + (p.code === S.code ? " on" : "") + '" data-code="' + e(p.code) + '"><b>' + e(p.code) + '</b> ' + e(p.name) +
      (p.pendingCount || p.planStatus === "대기" ? ' <span class="p-warn">●</span>' : "") +
      '<span class="p-meta">' + e(p.biz || "미분류") + " · " + e(p.stage) + " · " + p.thisWeekHours + "/" + p.weeklyMinHours + "h" + (p.coach ? " · 코치 " + e(p.coach) : "") + '</span></div>').join("") ||
      '<div class="empty" style="padding:12px">해당하는 참여자가 없어요.</div>';
  }
  // 사이드바 검색·사업·연도·상태를 바꾸면 사이드바 목록과 대시보드의 참여자 현황 표가 같이 바뀌어요.
  const refilter = () => { if (S.code) renderSide(); else render(); };
  $("search").addEventListener("input", ev => { S.q = ev.target.value; refilter(); });
  $("bizFilter").addEventListener("change", ev => { S.biz = ev.target.value; refilter(); });
  $("yearFilter").addEventListener("change", ev => { S.year = ev.target.value; refilter(); });
  $("filters").addEventListener("click", ev => { const b = ev.target.closest("button[data-f]"); if (b) { S.filter = b.dataset.f; refilter(); } });
  $("nav").addEventListener("click", ev => { const b = ev.target.closest("button[data-v]"); if (!b) return; S.view = b.dataset.v; S.code = null; S.coachSel = ""; render(); $("main").scrollTop = 0; });
  $("list").addEventListener("click", ev => {
    const it = ev.target.closest(".p-item"); if (!it) return;
    if (it.dataset.coach !== undefined) { S.coachSel = S.coachSel === it.dataset.coach ? "" : it.dataset.coach; render(); $("main").scrollTop = 0; return; }
    S.code = it.dataset.code; render(); $("main").scrollTop = 0;
  });

  // 2026-12-07: 사이드바에서 사업을 고르면 대시보드 모든 칸이 그 사업만, '전체 사업'이면 칸 안에서 사업별로 묶어 보여줘요.
  const inBiz = b => !S.biz || (b || "미분류") === S.biz;
  const byBiz = (x, y) => String(x.biz || "미분류").localeCompare(String(y.biz || "미분류"));
  const bizHead = (b, extra) => '<tr><td colspan="99" style="padding:8px 6px 4px;font-weight:700;color:var(--accent);border-top:2px solid var(--line)">■ ' + e(b || "미분류") + (extra || "") + '</td></tr>';
  function rosterTable(rows) {
    if (!rows.length) return '<p class="empty">해당하는 참여자가 없어요. (사이드바 상태·사업 필터를 확인해 주세요)</p>';
    const coachOpts = '<option value="">코치 선택</option><option value="__none">(지정 해제)</option>' + ((S.data.coaches || []).map(c => '<option value="' + e(c.name) + '">' + e(c.name) + '</option>').join(""));
    return '<div class="bulkbar"><span class="coach-meta"><b>체크한 사람 →</b></span><div class="form-row"><span class="coach-meta">코치</span><select id="bulkCoach" style="flex:none;min-width:150px">' + coachOpts + '</select><button class="btn btn-primary btn-sm" data-bulkcoach="1">일괄 지정</button></div>' +
      '<div class="form-row"><span class="coach-meta">상태</span><select id="bulkPst" style="flex:none;min-width:150px">' + ["진행중", "중단", "완료"].map(x => '<option value="' + x + '">' + x + '</option>').join("") + '</select><button class="btn btn-primary btn-sm" data-bulkpst="1">일괄 변경</button></div>' +
      '<div class="form-row"><span class="coach-meta">단계</span><select id="bulkStage" style="flex:none;min-width:150px">' + STAGES.map(x => '<option value="' + x + '">' + x + '</option>').join("") + '</select><button class="btn btn-primary btn-sm" data-bulkstage="1">일괄 변경</button></div></div>' +
      '<div style="overflow:auto;max-height:480px"><table class="roster" style="border-collapse:collapse;width:100%;font-size:13px"><tr style="text-align:left;color:var(--muted)"><th><input type="checkbox" id="rosterAll" title="전체 선택"></th><th>참여번호</th><th>이름</th><th>사업</th><th>단계</th><th>코치</th><th>상태</th><th>이번 주</th><th>계획서</th><th>동의서</th><th>누적시간</th><th>계획초과</th><th>누적금액</th><th>누적지급</th><th>미지급</th><th>지급가능잔액</th><th></th></tr>' +
      rows.map((p, i) => (!S.biz && (i === 0 || (rows[i - 1].biz || "") !== (p.biz || "")) ? bizHead(p.biz, ' <span class="muted">' + rows.filter(x => (x.biz || "") === (p.biz || "")).length + '명</span>') : "") + '<tr style="border-top:1px solid var(--line)"><td><input type="checkbox" name="roster" class="rosterChk" data-code="' + e(p.code) + '"></td><td>' + e(p.code) + '</td><td><a href="#" data-open="' + e(p.code) + '"><b>' + e(p.name) + '</b></a></td><td>' + e(p.biz || "미분류") + '</td><td><select name="stage" class="stageSel" data-code="' + e(p.code) + '" data-name="' + e(p.name) + '" style="font:inherit;font-size:12.5px;padding:3px 4px;border:1px solid var(--line);border-radius:6px;background:var(--surface)">' + STAGES.map(x => '<option value="' + x + '"' + (x === p.stage ? " selected" : "") + '>' + x + '</option>').join("") + '</select></td><td>' + e(p.coach || "—") + '</td>' +
        '<td>' + e(p.status) + '</td><td>' + p.thisWeekHours + '/' + p.weeklyMinHours + 'h' + (p.met ? " ✓" : "") + (p.minOverride ? ' <small style="color:var(--accent)">개별</small>' : "") + '</td><td>' + e(p.planStatus || "미제출") + '</td><td>' + (p.consentAt ? '✓ ' + e(p.consentAt.slice(5)) : '<span style="color:#C0392B">미제출</span>') + '</td><td>' + p.cumulativeHours + 'h</td><td' + (p.overHours ? ' style="color:#C0392B;font-weight:700"' : "") + '>' + (p.overHours ? p.overHours + 'h' : "—") + '</td><td>' + won(p.accruedAmount) + '</td><td>' + won(p.paidAmount) + '</td><td' + (p.unpaidAmount ? ' style="color:var(--dawn);font-weight:700"' : "") + '>' + won(p.unpaidAmount) + '</td><td' + (p.remainCap != null && p.remainCap < 0 ? ' style="color:#C0392B;font-weight:700"' : "") + '>' + (p.remainCap == null ? "—" : won(p.remainCap)) + '</td><td style="white-space:nowrap"><button class="btn btn-ghost btn-sm" data-copy="' + e(p.link) + '">🔗 링크 복사</button> <button class="btn btn-ghost btn-sm" data-delpart="' + e(p.code) + '" data-name="' + e(p.name) + '">🗑 삭제</button></td></tr>').join("") +
      (function () { const t = k => rows.reduce((s, p) => s + (Number(p[k]) || 0), 0);
        return '<tr style="border-top:2px solid var(--line);font-weight:700"><td></td><td colspan="9">합계 (' + rows.length + '명)</td><td>' + Math.round(t("cumulativeHours") * 100) / 100 + 'h</td><td>' + (Math.round(t("overHours") * 100) / 100 || "—") + '</td><td>' + won(t("accruedAmount")) + '</td><td>' + won(t("paidAmount")) + '</td><td>' + won(t("unpaidAmount")) + '</td><td>' + won(rows.reduce((s, p) => s + (p.remainCap != null ? p.remainCap : 0), 0)) + '</td><td></td></tr>'; })() + '</table></div>';
  }
  function noteHtml() {
    const n = S.note; if (!n) return "";
    return '<div class="banner" style="margin-bottom:12px"><div>' + e(n.msg) + '</div>' + (n.link ? '<div style="margin-top:6px;word-break:break-all">' + e(n.link) + '</div><div style="margin-top:6px"><button class="btn btn-primary btn-sm" data-copy="' + e(n.link) + '">🔗 링크 복사</button> ' : '<div style="margin-top:6px">') + '<button class="btn btn-ghost btn-sm" data-notex="1">닫기</button></div></div>';
  }
  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (err) {}
    const ta = document.createElement("textarea"); ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (err) {} ta.remove(); return ok;
  }
  // 처리 내역: 참여자 이름 드롭다운으로 골라서 봐요(인증 완료 / 반려 각각).
  function doneBody(kind) {
    const who = S[kind + "Who"] || "", list = (S.doneLists && S.doneLists[kind]) || [];
    if (!who) return '<div class="coach-meta">참여자를 고르면 내역이 나와요.</div>';
    const mine = list.filter(x => x.name === who);
    return mine.length ? mine.map(x => histLine(x.h, "")).join("") : '<div class="coach-meta">해당 내역이 없어요.</div>';
  }
  function doneColumn(kind, title, list) {
    const names = Array.from(new Set(list.map(x => x.name)));
    return '<b>' + title + ' (' + list.length + '건)</b>' +
      '<select name="donePick" class="donePick" data-kind="' + kind + '" style="display:block;margin:6px 0;font:inherit;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--surface);min-width:180px"><option value="">참여자 선택</option>' +
      names.map(n => '<option value="' + e(n) + '"' + (n === S[kind + "Who"] ? " selected" : "") + '>' + e(n) + ' (' + list.filter(x => x.name === n).length + '건)</option>').join("") + '</select>' +
      '<div id="done-' + kind + '">' + doneBody(kind) + '</div>';
  }
  app.addEventListener("change", ev => {
    const sel = ev.target.closest("select.donePick"); if (!sel) return;
    S[sel.dataset.kind + "Who"] = sel.value; const box = $("done-" + sel.dataset.kind); if (box) box.innerHTML = doneBody(sel.dataset.kind);
  });
  // 대시보드 맨 위 바로가기: 누르면 그 구역으로 부드럽게 내려가요(스크롤해도 따라다니게 고정).
  function jumpBar(nTodo) {
    const nAtt = ((S.att && S.att.rows) || []).filter(r => r.code && r.name && !r.confirmed).length;
    const items = [["sec-todo", "지금 처리할 일", nTodo], ["sec-attend", "집체코칭 출석", nAtt ? nAtt + " 대기" : ""],
      ["sec-bizset", "사업별 보상 설정", ""], ["sec-pay", "보상금 계산", ""], ["sec-sms", "문자 발송 설정", ""]];
    return '<div id="jumpbar">' + items.map(x => '<button class="jump" data-jump="' + x[0] + '">' + x[1] + (x[2] !== "" ? ' <small>' + x[2] + '</small>' : "") + '</button>').join("") + '</div>';
  }
  app.addEventListener("click", ev => {
    const j = ev.target.closest("button[data-jump]"); if (!j) return;
    const t = $(j.dataset.jump); if (!t) return;
    if (t.tagName === "DETAILS") { t.open = true; S.open[t.dataset.k] = true; } // 접혀 있는 구역은 펼쳐서 이동
    t.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  // 접었다 펼친 상태를 기억해요(필터를 바꿔 화면이 다시 그려져도 그대로).
  app.addEventListener("toggle", ev => { const d = ev.target; if (d.dataset && d.dataset.k) S.open[d.dataset.k] = d.open; }, true);

  // 이번 달 보상금 계산 결과: 참여자별로 보여줘요.
  function payResult() {
    if (!S.payRows) return "";
    const rows = S.payRows.filter(r => inBiz(r.biz)).sort(byBiz), sum = (rs, k) => rs.reduce((s, r) => s + (Number(r[k]) || 0), 0), hh = v => Math.round(v * 100) / 100 + "h";
    const groups = {}; rows.forEach(r => (groups[r.code] = groups[r.code] || []).push(r)); // 참여자별로 묶어 월별 줄 + 참여자 합계
    const td = '<td style="padding:3px 6px">';
    const isPaid = r => String(r.result).indexOf("지급완료") >= 0, split = rs => '<td colspan="5" style="padding:3px 6px">지급완료 ' + won(sum(rs.filter(isPaid), "amount")) + ' · 지급예정 ' + won(sum(rs.filter(r => !isPaid(r)), "amount")) + '</td>';
    const monthRow = r => '<tr style="border-top:1px solid var(--line)">' + td + '</td>' + td + e(r.month) + '</td>' + td + r.hours + 'h</td>' + td + won(r.amount) + '</td>' + td + (r.over ? r.over + "h" : "—") + '</td>' + td + (r.capped ? r.capped + "h" : "—") + '</td>' + td + (r.limited ? r.limited + "h" : "—") + '</td>' + td + (r.outside ? r.outside + "h" : "—") + '</td>' + td + e(r.result) + (r.minOverride ? ' <small>(개별 기준 ' + r.minOverride + 'h)</small>' : "") + '</td></tr>';
    const block = rs => '<tr style="border-top:2px solid var(--line);background:var(--accent-soft);font-weight:700">' + td + e(rs[0].name) + ' <span class="muted">' + e(rs[0].code) + ' · ' + e(rs[0].biz) + '</span></td>' + td + '총계 (' + rs.length + '개월)</td>' + td + hh(sum(rs, "hours")) + '</td>' + td + won(sum(rs, "amount")) + '</td>' + split(rs) + '</tr>' + rs.map(monthRow).join("");
    return '<div class="act-msg" style="color:var(--ink)">' + e(S.payMsg || "") + '</div>' +
      '<div style="overflow:auto;max-height:480px"><table class="roster" style="border-collapse:collapse;width:100%;font-size:13px"><tr style="text-align:left;color:var(--muted)"><th>참여자</th><th>지급월</th><th>대상시간</th><th>금액</th><th>계획초과</th><th>한도제외</th><th>주상한제외</th><th>기간밖제외</th><th>결과</th></tr>' +
      Object.keys(groups).map((c, i, ks) => { const b = groups[c][0].biz, bRows = rows.filter(r => r.biz === b);
        return (!S.biz && (i === 0 || groups[ks[i - 1]][0].biz !== b) ? bizHead(b, ' · ' + hh(sum(bRows, "hours")) + ' · ' + won(sum(bRows, "amount")) + ' (지급완료 ' + won(sum(bRows.filter(isPaid), "amount")) + ' · 지급예정 ' + won(sum(bRows.filter(r => !isPaid(r)), "amount")) + ')') : "") + block(groups[c]); }).join("") +
      '<tr style="border-top:3px double var(--line);font-weight:700">' + td + '전체 합계 (' + Object.keys(groups).length + '명)</td>' + td + rows.length + '건</td>' + td + hh(sum(rows, "hours")) + '</td>' + td + won(sum(rows, "amount")) + '</td>' + split(rows) + '</tr></table></div>';
  }
  // 사업별 보상 설정: 시급·1인당 한도 시간·참여자 수·기간을 넣으면 한도 금액·총예산·주 기준시간이 자동으로 채워져요(직접 고쳐도 돼요).
  // 비워 두면 기본값(시급 12,000원·주 6시간)이고 한도·예산은 제한 없음이에요.
  function bizSetCard() {
    const d = S.data, set = d.bizSettings || {}, df = d.defaults || { rate: 12000, minHours: 6 };
    const bizs = Array.from(new Set((d.bizList || []).concat(Object.keys(set), d.participants.map(p => p.biz).filter(Boolean)))).filter(b => b !== "미분류" && inBiz(b));
    const fld = (b, k, label, v, ph, auto) => '<label class="bz-f"><span>' + label + (auto ? ' <small style="color:var(--accent)">자동</small>' : "") + '</span><input name="bz-' + k + '" data-bz="' + e(b) + '" data-f="' + k + '" type="' + (k === "start" || k === "end" ? "date" : "number") + '" min="0" step="any" value="' + (v || "") + '" placeholder="' + ph + '"' + (auto ? ' title="자동 계산(직접 고쳐도 돼요)" style="background:var(--accent-soft)"' : "") + '></label>';
    return '<div class="coach-card" id="sec-bizset" style="margin-top:10px"><b>사업별 보상 설정</b>' +
      '<div class="coach-meta">사업 이름을 눌러 펼친 뒤 값을 정해요. <b>시급 · 1인당 한도 시간 · 참여자 수 · 사업 기간(시작일~종료일)</b>을 넣으면 <span style="background:var(--accent-soft);padding:0 4px;border-radius:4px">초록 칸</span>이 자동으로 채워지고(직접 고쳐도 돼요) <b>시작일~종료일 밖의 활동은 보상금에서 제외</b>돼요. 비워 두면 기본값(시급 ' + won(df.rate) + ', 주 ' + df.minHours + '시간)이고 한도·예산은 제한이 없어요. 저장하면 이 사업 참여자들의 보상금이 새 설정으로 자동 계산돼요.</div>' +
      bizs.map(b => { const s = set[b] || {}, ps = d.participants.filter(p => p.biz === b), used = ps.reduce((x, p) => x + (p.accruedAmount || 0), 0), paid = ps.reduce((x, p) => x + (p.paidAmount || 0), 0);
        const summary = '<b>' + e(b) + '</b> <span class="muted">· 현재 ' + ps.length + '명' + (s.headcount ? ' / 정원 ' + s.headcount + '명' : "") + (s.start && s.end ? ' · ' + e(s.start) + ' ~ ' + e(s.end) : "") + (s.budget ? ' · 총예산 ' + won(s.budget) + ' 중 ' + Math.round(used / s.budget * 100) + '% 사용' : "") + '</span>';
        return '<details class="bz-d" data-k="bz:' + e(b) + '"' + (S.open["bz:" + b] ? " open" : "") + '><summary>' + summary + '</summary>' +
          '<div class="bz-grid">' + fld(b, "rate", "시급(원)", s.rate, String(df.rate)) + fld(b, "capHours", "1인당 한도 시간", s.capHours, "제한없음") + fld(b, "headcount", "참여자 수(명)", s.headcount, "명") + fld(b, "start", "사업 시작일", s.start, "") + fld(b, "end", "사업 종료일", s.end, "") +
          fld(b, "weeks", "기간(주)", s.weeks, "자동", true) + fld(b, "capAmount", "1인당 한도 금액(원)", s.capAmount, "자동", true) + fld(b, "budget", "총예산(원)", s.budget, "자동", true) + fld(b, "minHours", "주 기준시간", s.minHours, String(df.minHours), true) + fld(b, "payCap", "주 지급 상한(시간)", s.payCap, "제한없음", true) + '</div>' +
          '<div class="coach-meta" data-bzhint="' + e(b) + '" style="color:var(--accent)"></div>' +
          '<div class="coach-meta">발생 ' + won(used) + ' · 지급 ' + won(paid) + (s.budget ? ' · 잔여 ' + won(Math.max(0, s.budget - used)) + (used > s.budget ? ' <b style="color:#C0392B">⚠ 총예산 초과</b>' : "") : " · 총예산 미설정") + (s.headcount && ps.length > s.headcount ? ' · <b style="color:#C0392B">⚠ 정원(' + s.headcount + '명)보다 현재 인원이 많아요</b>' : "") + '</div>' +
          '<div class="coach-meta"><b>주 지급 상한</b>은 한도 시간을 사업 기간 전체에 고르게 나눠(한도 시간 ÷ 기간(주)) 한 주에 인정하는 최대 시간이에요. 한 달에 한도를 다 써서 남은 기간이 비는 일을 막아요. 비우면 제한 없음.</div>' +
          '<div><button class="btn btn-primary btn-sm" data-savebz="' + e(b) + '">저장</button></div></details>'; }).join("") + '</div>';
  }
  // 입력한 값으로 같은 줄의 자동 칸을 다시 계산해요.
  function recalcBizRow(biz) {
    const q = k => document.querySelector('input[data-bz="' + biz + '"][data-f="' + k + '"]'), num = k => Number(q(k) && q(k).value) || 0;
    const df = (S.data && S.data.defaults) || { rate: 12000 }, rate = num("rate") || df.rate, hrs = num("capHours"), hc = num("headcount");
    let wk = num("weeks");
    const sd = q("start") && q("start").value, ed = q("end") && q("end").value;
    if (sd && ed && ed >= sd) { wk = Math.ceil(((new Date(ed) - new Date(sd)) / 864e5 + 1) / 7); q("weeks").value = wk; }
    if (hrs > 0) {
      const amt = Math.round(rate * hrs); q("capAmount").value = amt;
      if (hc > 0) q("budget").value = amt * hc;
      // 주 기준시간·주 지급 상한은 비어 있을 때만 채워요. 직접 정한 값은 그대로 두고, 자동값과 다르면 아래에 안내만 해요.
      const hint = document.querySelector('[data-bzhint="' + biz + '"]');
      if (wk > 0) {
        const mn = Math.min(40, Math.floor(hrs / wk)), pc = Math.round(hrs / wk * 10) / 10;
        if (!q("minHours").value && mn >= 1) q("minHours").value = mn;
        if (!q("payCap").value) q("payCap").value = pc;
        const diff = (mn >= 1 && num("minHours") !== mn) || num("payCap") !== pc;
        if (hint) hint.innerHTML = diff ? 'ⓘ 지금 기간·한도로 자동 계산하면 <b>주 기준시간 ' + mn + ', 주 지급 상한 ' + pc + '</b>이에요. (입력한 값으로 저장돼요)' : "";
      } else if (hint) hint.innerHTML = "";
    }
  }
  app.addEventListener("input", ev => { const el = ev.target; if (el.dataset && el.dataset.bz && ["rate", "capHours", "headcount", "weeks", "start", "end"].indexOf(el.dataset.f) >= 0) recalcBizRow(el.dataset.bz); });
  function dashboard() {
    const d = S.data;
    if (S.code) {
      const p = d.participants.find(x => x.code === S.code);
      if (p) return noteHtml() + '<div class="brand"><b>' + e(p.name) + ' 님</b><span>' + e(d.weekStart) + ' 주 시작 기준</span></div>' + participantRow(p);
    }
    const active = d.participants.filter(p => p.status === "진행중");
    const shown = d.participants.filter(matches);
    const done = [].concat.apply([], d.participants.filter(p => inBiz(p.biz)).map(p => (p.history || []).filter(h => h.state !== "대기").map(h => ({ h: h, name: p.name })))).sort((a, b) => (b.h.at || b.h.date).localeCompare(a.h.at || a.h.date));
    const okList = done.filter(x => x.h.state === "인증"), rejList = done.filter(x => x.h.state === "반려");
    S.doneLists = { ok: okList, rej: rejList };
    const todo = active.filter(p => inBiz(p.biz) && (p.pendingCount || p.planStatus === "대기"));
    const todoRows = todo.length ? todo.map(p => '<div class="coach-meta"><a href="#" data-open="' + e(p.code) + '"><b>' + e(p.code) + ' ' + e(p.name) + '</b></a> — ' +
      (p.planStatus === "대기" ? "계획서 승인 대기 " : "") + (p.pendingCount ? "출퇴근 인증 대기 " + p.pendingCount + "건" : "") + '</div>').join("") : '<p class="empty">지금 처리할 일이 없어요.</p>';
    const coaches = d.coaches || [];
    const coachOpts = ['<option value="">담당 코치(나중에 정해도 돼요)</option>'].concat(coaches.map(c => '<option value="' + e(c.name) + '">' + e(c.name) + '</option>')).join("");
    const head = noteHtml() + (d.bizError ? '<div class="banner warn" style="margin-bottom:12px"><b>사업 정보를 불러오지 못해 "미분류"로 보여요.</b> ' + e(d.bizError) + '</div>' : "");
    const coachShown = coaches.filter(c => !S.coachSel || c.name === S.coachSel);
    if (S.view === "part") return head + '<div class="brand"><b>참여자 관리</b><span>' + shown.length + '명 · 사이드바 필터 기준</span></div>' + ('<div class="coach-card"><b>참여자 추가</b><div class="coach-meta">마음살피기 참여번호를 그대로 넣어 주세요. 마음살피기 승인으로 이미 올라온 분은 목록에서 [링크 문자 보내기]를 쓰면 돼요.</div>' +
      '<div class="form-row"><input id="np-code" placeholder="참여번호(예: YI26-003)"><input id="np-name" placeholder="이름"><input id="np-phone" placeholder="연락처(01012345678)"><select id="np-coach">' + coachOpts + '</select></div>' +
      '<div class="form-row"><label><input type="checkbox" id="np-send" checked> 추가하면서 링크 문자 보내기</label><button class="btn btn-primary btn-sm" data-addp="1">참여자 추가</button></div></div>') + ('<h2 class="sec-h" id="sec-roster">참여자 현황 (' + shown.length + '명 · 사이드바 필터 기준)</h2>' + rosterTable(S.biz ? shown : shown.slice().sort(byBiz))) + '<div class="act-msg" id="act-msg"></div>';
    if (S.view === "coach") return head + '<div class="brand"><b>코치 관리</b><span>' + coaches.length + '명</span></div>' + ('<div class="coach-card" id="sec-coach"><b>코치 (' + coachShown.length + '명' + (S.coachSel ? ' · ' + e(S.coachSel) + ' 코치만 보는 중 — 왼쪽 [코치 관리]를 누르면 전체' : '') + ')</b>' +
      (coachShown.length ? coachShown.map(c => '<div class="coach-meta" style="border-top:1px solid var(--line);padding-top:8px;margin-top:8px"><b>' + e(c.name) + '</b> · ' + e(c.phone || "—") + ' <span class="muted">(담당 ' + (c.count || 0) + '명)</span> <button class="btn btn-ghost btn-sm" data-sendlink="' + e(c.name) + '" data-who="coach">코치 링크 문자 보내기</button> <button class="btn btn-ghost btn-sm" data-copy="' + e(c.link) + '">🔗 링크 복사</button> <button class="btn btn-ghost btn-sm" data-delcoach="' + e(c.name) + '">🗑 삭제</button>' +
        '<div style="margin-top:4px">' + (d.participants.filter(p => p.coach === c.name).map(p => '<a href="#" data-open="' + e(p.code) + '">' + e(p.name) + '</a>').join(" · ") || '<span class="muted">담당 참여자 없음</span>') + '</div></div>').join("") : '<p class="empty">등록된 코치가 없어요.</p>') +
      '<div class="form-row"><input id="nc-name" placeholder="코치 이름"><input id="nc-phone" placeholder="연락처"><label><input type="checkbox" id="nc-send" checked> 문자 보내기</label><button class="btn btn-primary btn-sm" data-addc="1">코치 추가</button></div></div>') + '<div class="act-msg" id="act-msg"></div>';
    return noteHtml() + (d.bizError ? '<div class="banner warn" style="margin-bottom:12px"><b>사업 정보를 불러오지 못해 "미분류"로 보여요.</b> ' + e(d.bizError) + '</div>' : "") +
      '<div class="brand"><b>일경험 관리자 대시보드</b><span>' + e(d.weekStart) + ' 주 시작 기준 · 진행중 ' + active.length + '명</span></div>' +
      jumpBar(todo.length) +
      '<h2 class="sec-h" id="sec-todo">지금 처리할 일 (' + todo.length + '명)</h2><div class="coach-card">' + todoRows + '</div>' +
      '<details class="plan-block" style="margin-top:8px"><summary>처리된 인증·반려 내역 보기 (인증 ' + okList.length + ' · 반려 ' + rejList.length + ')</summary>' +
        '<div class="split2"><div>' + doneColumn("ok", "✓ 인증 완료", okList) + '</div><div>' + doneColumn("rej", "↩ 반려", rejList) + '</div></div></details>' +
      '<h2 class="sec-h" id="sec-attend">집체코칭 출석</h2>' + attendSection() +
      bizSetCard() +
      '<div class="coach-card" id="sec-pay" style="margin-top:10px"><b>보상금 계산 (참여자별)</b><div class="coach-meta">출퇴근을 <b>인증할 때, 계획서가 바뀔 때, 사업 설정을 저장할 때마다 자동으로</b> 참여자별 지급 예정 줄이 맞춰져요. 이 버튼은 모든 달을 직접 다시 계산해 볼 때 써요. 이미 지급완료인 줄은 건드리지 않아요.</div>' +
      '<div><button class="btn btn-primary btn-sm" data-calc="1">보상금 다시 계산하기 (모든 달)</button></div>' + payResult() + '</div>' +
      '<div class="coach-card" id="sec-sms" style="margin-top:10px"><b>문자 발송 설정 (솔라피)</b><div class="coach-meta" id="sms-status">' + e(S.smsText || "확인 중…") + '</div>' +
      '<div class="form-row"><input id="sms-key" placeholder="API Key"><input id="sms-secret" type="password" placeholder="API Secret"><input id="sms-sender" placeholder="발신번호(0222471091)"><button class="btn btn-primary btn-sm" data-smssave="1">저장</button></div></div>' +
      '<div class="act-msg" id="act-msg"></div><div class="jump-pad"></div>';
  }
  // 잘못 등록한 참여자 삭제 — 기록이 있으면 건수를 보여 주고 한 번 더 확인해요. 지운 내용은 시트 [삭제기록] 탭에 남아요.
  async function deletePart(b) {
    const code = b.dataset.delpart, name = b.dataset.name;
    if (!confirm(code + " " + name + " 님을 일경험 참여자에서 삭제할까요?\n(마음살피기 신청 정보는 그대로예요)")) return;
    b.disabled = true;
    try {
      let r = await api({ action: "adminDeleteParticipant", token, code, name });
      if (!r.ok && r.error === "has_records") {
        const list = Object.keys(r.counts).map(k => k + " " + r.counts[k] + "건").join(", ");
        if (!confirm("이 분의 기록도 함께 지워져요: " + list + "\n정말 삭제할까요? (지운 내용은 시트 [삭제기록] 탭에 남아요)")) { b.disabled = false; return; }
        r = await api({ action: "adminDeleteParticipant", token, code, name, force: true });
      }
      if (!r.ok) { b.disabled = false; alert(r.error === "has_pay" ? "지급내역이 있는 참여자는 지울 수 없어요. 시트에서 직접 정리해 주세요." : "삭제하지 못했어요: " + (r.error || "")); return; }
      S.code = null; alert("삭제했어요."); await load();
    } catch (err) { b.disabled = false; alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
  }
  async function loadSmsStatus() {
    try { const r = await api({ action: "adminSmsStatus", token }); S.smsText = !r.ok ? "확인하지 못했어요" : r.ready ? "설정됨 (발신번호 " + r.sender + ")" : "아직 설정 안 됨"; const el = $("sms-status"); if (el) el.textContent = S.smsText; } catch (err) {}
  }
  const MENU_ERR = { missing_fields: "빈 칸이 있어요.", duplicate: "이미 등록된 분이에요.", not_found: "대상을 찾지 못했어요.", forbidden: "관리자 토큰이 맞지 않아요.", busy: "다른 작업 중이에요. 잠시 뒤 다시 눌러 주세요." };
  function linkResult(r) { return (r.sent ? "문자로 링크를 보냈어요." : "문자를 못 보냈어요 (" + (r.smsError || "") + ") — 아래 링크를 복사해서 직접 전달해 주세요."); }
  app.addEventListener("click", async ev => {
    const o = ev.target.closest("a[data-open]");
    if (o) { ev.preventDefault(); S.code = o.dataset.open; render(); $("main").scrollTop = 0; return; }
    if (ev.target.id === "rosterAll") { document.querySelectorAll(".rosterChk").forEach(c => { c.checked = ev.target.checked; }); return; }
    const dc = ev.target.closest("button[data-delcoach]");
    if (dc) {
      const name = dc.dataset.delcoach;
      if (!confirm("코치 '" + name + "'을(를) 목록에서 삭제할까요? 이 코치의 링크도 더 쓸 수 없게 돼요. (지운 내용은 시트 [삭제기록] 탭에 남아요)")) return;
      dc.disabled = true;
      try {
        let r = await api({ action: "adminDeleteCoach", token, name });
        if (!r.ok && r.error === "has_assigned") {
          if (!confirm("이 코치가 담당 중인 참여자가 " + r.count + "명 있어요: " + r.names.join(", ") + "\n삭제하면 이 분들의 담당 코치가 비워져요. 그래도 삭제할까요?")) { dc.disabled = false; return; }
          r = await api({ action: "adminDeleteCoach", token, name, force: true });
        }
        if (!r.ok) { dc.disabled = false; alert("삭제하지 못했어요: " + r.error); return; }
        alert("삭제했어요." + (r.cleared ? " (담당 참여자 " + r.cleared + "명의 코치를 비웠어요. 새로 지정해 주세요.)" : ""));
        S.open.coach = true; await load();
      } catch (err) { dc.disabled = false; alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
      return;
    }
    const ap = ev.target.closest("button[data-addpay], button[data-delpay]");
    if (ap) {
      let payload;
      if (ap.dataset.addpay) {
        const code = ap.dataset.addpay, amount = $("pa-" + code).value.trim(), date = $("pd-" + code).value, memo = $("pm-" + code).value.trim();
        if (!date || !(Number(amount) >= 1)) { alert("지급일과 지급액(1원 이상)을 입력해 주세요."); return; }
        if (!confirm(date + " 에 " + won(Number(amount)) + " 지급한 것으로 기록할까요?")) return;
        payload = { action: "adminAddPayment", token, code, date, amount: Number(amount), memo };
      } else {
        if (!confirm(ap.dataset.date + " " + won(Number(ap.dataset.amount)) + " 지급 기록을 삭제할까요?")) return;
        payload = { action: "adminDeletePayment", token, rowIndex: Number(ap.dataset.delpay), code: ap.dataset.code, date: ap.dataset.date, amount: Number(ap.dataset.amount) };
      }
      ap.disabled = true;
      try {
        const r = await api(payload);
        if (!r.ok) { ap.disabled = false; alert(r.error === "changed" ? "그 사이 시트가 바뀌었어요. 새로고침해 주세요." : r.error === "bad_amount" ? "지급액은 1원 이상 1억 원 이하로 적어 주세요." : "처리하지 못했어요: " + r.error); return; }
        await load();
      } catch (err) { ap.disabled = false; alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
      return;
    }
    const sm = ev.target.closest("button[data-setmin]");
    if (sm) {
      const code = sm.dataset.setmin, hours = $("mh-" + code).value.trim(), reason = $("mr-" + code).value.trim();
      if (hours && !reason) { alert("개별 기준을 정할 때는 사유를 적어 주세요."); return; }
      if (!confirm(hours ? "이 참여자의 주 기준시간을 " + hours + "시간으로 정할까요? 지급내역이 바로 다시 계산돼요." : "개별 기준을 지우고 사업 기준으로 돌아갈까요? 지급내역이 바로 다시 계산돼요.")) return;
      sm.disabled = true;
      try {
        const r = await api({ action: "adminSetMinHours", token, code, hours, reason });
        if (!r.ok) { sm.disabled = false; alert(r.error === "bad_number" ? "0.5~40시간 사이로 적어 주세요(비우면 사업 기준)." : r.error === "missing_reason" ? "사유를 적어 주세요." : "저장하지 못했어요: " + r.error); return; }
        await load();
      } catch (err) { sm.disabled = false; alert("저장하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
      return;
    }
    const sv = ev.target.closest("button[data-savebz]");
    if (sv) {
      const biz = sv.dataset.savebz, val = k => { const el = document.querySelector('input[data-bz="' + biz + '"][data-f="' + k + '"]'); return el ? el.value : ""; };
      sv.disabled = true;
      try {
        const r = await api({ action: "adminSaveBizSettings", token, biz, rate: val("rate"), capHours: val("capHours"), capAmount: val("capAmount"), budget: val("budget"), minHours: val("minHours"), headcount: val("headcount"), weeks: val("weeks"), start: val("start"), end: val("end"), payCap: val("payCap") });
        if (!r.ok) { sv.disabled = false; alert(r.error === "bad_number" ? "숫자를 확인해 주세요(0 이상, 너무 큰 값은 안 돼요)." : r.error === "bad_period" ? "사업 기간의 시작일·종료일을 확인해 주세요(종료일이 시작일보다 빠르면 안 돼요)." : "저장하지 못했어요: " + r.error); return; }
        alert(biz + " 설정을 저장했어요. 이 사업 참여자들의 보상금(지급내역)이 새 설정으로 자동 계산됐어요.");
        await load();
      } catch (err) { sv.disabled = false; alert("저장하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
      return;
    }
    const sp = ev.target.closest("button[data-setpay]");
    if (sp) {
      if (!confirm(sp.dataset.month + " 지급내역을 '" + sp.dataset.to + "'(으)로 바꿀까요?")) return;
      sp.disabled = true;
      try {
        const r = await api({ action: "adminSetPay", token, rowIndex: Number(sp.dataset.setpay), code: sp.dataset.code, month: sp.dataset.month, status: sp.dataset.to });
        if (!r.ok) { sp.disabled = false; alert(r.error === "changed" ? "그 사이 시트가 바뀌었어요. 새로고침해 주세요." : "처리하지 못했어요: " + r.error); return; }
        await load();
      } catch (err) { sp.disabled = false; alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
      return;
    }
    const ps = ev.target.closest("button[data-bulkpst], button[data-onepst]");
    if (ps) {
      let codes, status;
      if (ps.dataset.onepst) { codes = [ps.dataset.onepst]; status = $("pst-" + codes[0]).value; }
      else { codes = Array.from(document.querySelectorAll(".rosterChk:checked")).map(c => c.dataset.code); status = $("bulkPst").value; if (!codes.length) { alert("먼저 참여자를 체크해 주세요."); return; } }
      if (!confirm(codes.length + "명의 상태를 '" + status + "'(으)로 바꿀까요?" + (status !== "진행중" ? "\n(중단·완료는 보상금 계산 대상에서 빠지고, 사이드바 기본 목록에서도 사라져요)" : ""))) return;
      ps.disabled = true;
      try {
        const r = await api({ action: "adminSetPartStatus", token, codes, status });
        if (!r.ok) { ps.disabled = false; alert("처리하지 못했어요: " + r.error); return; }
        if (ps.dataset.onepst && status !== "진행중") S.code = null;
        await load();
      } catch (err) { ps.disabled = false; alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
      return;
    }
    const st = ev.target.closest("button[data-bulkstage], button[data-onestage]");
    if (st) {
      let codes, stage;
      if (st.dataset.onestage) { codes = [st.dataset.onestage]; stage = $("stage-" + codes[0]).value; }
      else { codes = Array.from(document.querySelectorAll(".rosterChk:checked")).map(c => c.dataset.code); stage = $("bulkStage").value; if (!codes.length) { alert("먼저 참여자를 체크해 주세요."); return; } }
      if (!confirm(codes.length + "명의 단계를 '" + stage + "'(으)로 바꿀까요?")) return;
      st.disabled = true;
      try {
        const r = await api({ action: "adminSetStage", token, codes, stage });
        if (!r.ok) { st.disabled = false; alert("처리하지 못했어요: " + r.error); return; }
        await load();
      } catch (err) { st.disabled = false; alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
      return;
    }
    const sc = ev.target.closest("button[data-bulkcoach], button[data-onecoach]");
    if (sc) {
      let codes, coach;
      if (sc.dataset.onecoach) { codes = [sc.dataset.onecoach]; coach = $("coach-" + codes[0]).value; }
      else { codes = Array.from(document.querySelectorAll(".rosterChk:checked")).map(c => c.dataset.code); coach = $("bulkCoach").value; if (!coach) { alert("지정할 코치를 골라 주세요."); return; } if (!codes.length) { alert("먼저 참여자를 체크해 주세요."); return; } }
      const label = coach === "__none" ? "담당 코치 지정을 해제" : "담당 코치를 '" + coach + "'(으)로 지정";
      if (!confirm(codes.length + "명의 " + label + "할까요?")) return;
      sc.disabled = true;
      try {
        const r = await api({ action: "adminSetCoach", token, codes, coach: coach === "__none" ? "" : coach });
        if (!r.ok) { sc.disabled = false; alert(r.error === "no_coach" ? "[코치] 탭에 없는 이름이에요." : "처리하지 못했어요: " + r.error); return; }
        await load();
      } catch (err) { sc.disabled = false; alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
      return;
    }
    const cp = ev.target.closest("button[data-copy]");
    if (cp) { const ok = await copyText(cp.dataset.copy); const t = cp.textContent; cp.textContent = ok ? "복사했어요 ✓" : "복사 실패"; setTimeout(() => { cp.textContent = t; }, 1500); return; }
    if (ev.target.closest("button[data-notex]")) { S.note = null; render(); return; }
    const dp = ev.target.closest("button[data-delpart]");
    if (dp) return deletePart(dp);
    const b = ev.target.closest("button[data-addp], button[data-addc], button[data-sendlink], button[data-calc], button[data-smssave]");
    if (!b) return;
    const v = id => ($(id) ? $(id).value.trim() : "");
    let payload, done;
    if (b.dataset.addp) {
      if (!v("np-code") || !v("np-name") || !v("np-phone")) { alert("참여번호·이름·연락처를 입력해 주세요."); return; }
      payload = { action: "adminAddParticipant", token, code: v("np-code"), name: v("np-name"), phone: v("np-phone"), coach: v("np-coach"), send: $("np-send").checked };
      done = r => "추가했어요. " + v("np-code") + " — " + linkResult(r);
    } else if (b.dataset.addc) {
      if (!v("nc-name") || !v("nc-phone")) { alert("코치 이름과 연락처를 입력해 주세요."); return; }
      payload = { action: "adminAddCoach", token, name: v("nc-name"), phone: v("nc-phone"), send: $("nc-send").checked };
      done = r => "추가했어요. " + linkResult(r);
    } else if (b.dataset.sendlink) {
      if (!confirm((b.dataset.who === "coach" ? "코치" : "참여자") + " " + b.dataset.sendlink + " 에게 링크 문자를 보낼까요?")) return;
      payload = { action: "adminSendLink", token, who: b.dataset.who, key: b.dataset.sendlink };
      done = linkResult;
    } else if (b.dataset.calc) {
      if (!confirm("모든 달의 보상금을 현재 설정으로 다시 계산할까요? (지급완료인 줄은 그대로 둬요)")) return;
      payload = { action: "adminCalcPay", token };
      done = r => "계산 완료 — 새로 만든 줄 " + r.made + "건, 수정 " + r.updated + "건, 지급완료라 건드리지 않은 줄 " + r.skipped + "건";
    } else {
      if (!v("sms-key") || !v("sms-secret") || !v("sms-sender")) { alert("세 칸 모두 입력해 주세요."); return; }
      payload = { action: "adminSmsSettings", token, key: v("sms-key"), secret: v("sms-secret"), sender: v("sms-sender") };
      done = () => "저장했어요.";
    }
    b.disabled = true; const label = b.textContent; b.textContent = "처리 중…";
    try {
      const r = await api(payload);
      b.disabled = false; b.textContent = label;
      if (!r.ok) { alert(MENU_ERR[r.error] || ("처리하지 못했어요: " + r.error)); return; }
      if (b.dataset.calc) { S.payRows = r.rows || []; S.payMsg = done(r); render(); const pc = $("sec-pay"); if (pc) pc.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
      if (r.link) S.note = { msg: done(r), link: r.link }; else alert(done(r));
      if (b.dataset.addp || b.dataset.addc) await load(); else if (r.link) render(); else if (b.dataset.smssave) loadSmsStatus();
    } catch (err) { b.disabled = false; b.textContent = label; alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
  });

  // ───── 2026-11-27 집체코칭 출석 확인 ─────
  // 참여자가 앱에서 날짜·회차를 고르고 서명하면 여기 올라와요. 참석을 확인(체크)하고 저장하면 명부 PDF가 사업 폴더에 저장돼요.
  function attendGroups() {
    const rows = ((S.att && S.att.rows) || []).filter(r => r.code && r.name), map = {};
    rows.forEach(r => { const k = r.biz + "|" + r.date + "|" + r.round; (map[k] = map[k] || { biz: r.biz, date: r.date, round: r.round, rows: [] }).rows.push(r); });
    return Object.keys(map).map(k => map[k]).filter(g => inBiz(g.biz)).sort((x, y) => byBiz(x, y) || (y.date + y.round).localeCompare(x.date + x.round));
  }
  function attendSection() {
    if (!S.att) return '<div class="coach-card"><b>집체코칭 출석 확인</b><div class="coach-meta">불러오는 중…</div></div>';
    if (S.att.failed) return '<div class="coach-card"><b>집체코칭 출석 확인</b><div class="coach-meta">불러오지 못했어요. (Apps Script가 최신 버전으로 배포됐는지 확인해 주세요.) <button class="btn btn-ghost btn-sm" data-attretry="1">다시 불러오기</button></div></div>';
    const gs = attendGroups();
    let h = '<div class="coach-card" style="border:2px solid var(--accent,#5b7)"><div class="coach-top"><b>집체코칭 출석 확인</b></div>' +
      '<div class="coach-meta">참여자가 일경험 앱에서 날짜·회차를 고르고 서명하면 아래에 나타나요. 참석한 분을 체크하고 저장하면 명부 PDF가 드라이브 4. 연도별 사업/참석명부/연도/사업 폴더에 저장돼요.</div>';
    if (!gs.length) h += '<p class="empty">아직 서명한 사람이 없어요.</p>';
    gs.forEach((g, gi) => {
      const conf = g.rows.filter(r => r.confirmed).length;
      if (!S.biz && (gi === 0 || gs[gi - 1].biz !== g.biz)) h += '<div style="margin:10px 0 4px;font-weight:700;color:var(--accent)">■ ' + e(g.biz) + '</div>';
      h += '<details class="plan-block"' + (gi === 0 ? " open" : "") + '><summary>' + e(g.date) + ' · ' + e(g.biz) + ' · ' + g.round + '회차' + (g.round === 1 ? " (오리엔테이션)" : "") +
        ' — 서명 ' + g.rows.length + '명 / 확인 ' + conf + '명</summary>' +
        '<div class="coach-meta"><button class="btn btn-ghost btn-sm" data-allchk="' + gi + '">전체 선택</button></div>' +
        g.rows.map(r => '<div class="coach-meta"><label><input type="checkbox" name="confirm" data-chk="' + gi + '" data-row="' + r.rowIndex + '"' + (r.confirmed ? " checked" : "") + '> <b>' + e(r.name) + '</b></label> ' +
          '<span class="muted">' + e(r.at) + ' 서명</span> <button class="btn btn-ghost btn-sm" data-aedit="' + r.rowIndex + '" data-name="' + e(r.name) + '" data-date="' + e(r.date) + '" data-round="' + r.round + '">날짜·회차 수정</button> <button class="btn btn-ghost btn-sm" data-adel="' + r.rowIndex + '" data-name="' + e(r.name) + '" data-date="' + e(r.date) + '" data-round="' + r.round + '">삭제</button></div>').join("") +
        (function () { const miss = ((S.att.people || []).filter(p => p.biz === g.biz && !g.rows.some(r => r.code === p.code))).map(p => p.name);
          return miss.length ? '<div class="coach-meta" style="color:#a60">이 회차에 서명하지 않은 ' + e(g.biz) + ' 참여자: <b>' + miss.map(e).join(", ") + '</b></div>' : ''; })() +
        '<button class="btn btn-primary btn-sm" style="margin-top:8px" data-asave="' + gi + '">참석 확인 · 명부 PDF 다운로드</button></details>';
    });
    return h + '</div>';
  }
  // PDF(base64)를 파일로 내려받아요.
  function downloadPdf(name, b64) {
    const bin = atob(b64), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  async function loadAtt() { try { const r = await api({ action: "adminAttendList", token }); S.att = r.ok ? r : { rows: [], failed: true }; } catch (err) { S.att = { rows: [], failed: true }; } }
  app.addEventListener("click", async ev => { if (ev.target.closest("button[data-attretry]")) { S.att = null; render(); await loadAtt(); render(); } });
  app.addEventListener("change", async ev => {
    const sel = ev.target.closest("select.stageSel"); if (!sel) return;
    if (!confirm(sel.dataset.name + " 님의 단계를 '" + sel.value + "'(으)로 바꿀까요?")) { await load(); return; }
    sel.disabled = true;
    try {
      const r = await api({ action: "adminSetStage", token, codes: [sel.dataset.code], stage: sel.value });
      if (!r.ok) alert("처리하지 못했어요: " + r.error);
    } catch (err) { alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
    await load();
  });
  const ATT_ERR = { bad_date: "날짜 형식을 확인해 주세요(예: 2026-11-30).", bad_round: "회차는 1~20 숫자로 입력해 주세요.", already: "그 사람은 이미 그 회차에 서명이 있어요.", changed: "그 사이 기록이 바뀌었어요. 새로고침해 주세요.", none_confirmed: "참석 확인된 사람이 없어요.", forbidden: "관리자 토큰이 맞지 않아요.", missing_field: "빈 칸이 있어요." };
  app.addEventListener("click", async ev => {
    const b = ev.target.closest("button[data-allchk], button[data-asave], button[data-adel], button[data-aedit]");
    if (!b) return;
    if (b.dataset.allchk != null) { document.querySelectorAll('input[data-chk="' + b.dataset.allchk + '"]').forEach(c => { c.checked = true; }); return; }
    let payload;
    const gs = attendGroups();
    if (b.dataset.aedit) {
      const nd = prompt(b.dataset.name + " 님의 집체코칭 날짜를 YYYY-MM-DD로 입력하세요.", b.dataset.date); if (nd == null) return;
      const nr = prompt("회차(숫자)를 입력하세요.", b.dataset.round); if (nr == null) return;
      payload = { action: "adminAttendUpdate", token, rowIndex: Number(b.dataset.aedit), name: b.dataset.name, date: b.dataset.date, round: Number(b.dataset.round), newDate: nd.trim(), newRound: Number(nr) };
    } else if (b.dataset.adel) {
      if (!confirm(b.dataset.name + " 님의 서명을 삭제할까요? (참여자가 다시 서명할 수 있게 돼요)")) return;
      payload = { action: "adminAttendDelete", token, rowIndex: Number(b.dataset.adel), name: b.dataset.name, date: b.dataset.date, round: Number(b.dataset.round) };
    } else {
      const g = gs[Number(b.dataset.asave)];
      const items = Array.from(document.querySelectorAll('input[data-chk="' + b.dataset.asave + '"]')).map(c => {
        const r = g.rows.find(x => x.rowIndex === Number(c.dataset.row));
        return { rowIndex: r.rowIndex, name: r.name, date: r.date, round: r.round, confirmed: c.checked };
      });
      if (!items.some(i => i.confirmed)) { alert("참석한 분을 한 명 이상 체크해 주세요."); return; }
      b.disabled = true; b.textContent = "저장 중(10~20초)…";
      try {
        const r1 = await api({ action: "adminAttendConfirm", token, items });
        if (!r1.ok) { alert(ATT_ERR[r1.error] || ("저장하지 못했어요: " + r1.error)); await loadAtt(); render(); return; }
        const r2 = await api({ action: "adminAttendPdf", token, biz: g.biz, date: g.date, round: g.round });
        if (!r2.ok) alert("참석 확인은 저장했지만 PDF는 만들지 못했어요: " + (ATT_ERR[r2.error] || r2.error));
        else { if (r2.data) downloadPdf(r2.name, r2.data); alert("저장했어요. 명부 PDF를 내려받았고, 드라이브 참석명부/연도/" + r2.folder + " 폴더에도 저장됐어요. (" + r2.count + "명)"); }
      } catch (err) { alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
      await loadAtt(); render(); return;
    }
    b.disabled = true;
    try {
      const r = await api(payload);
      if (!r.ok) { alert(ATT_ERR[r.error] || ("처리하지 못했어요: " + r.error)); b.disabled = false; return; }
      await loadAtt(); render();
    } catch (err) { alert("처리하지 못했어요. 잠시 뒤 다시 시도해 주세요."); b.disabled = false; }
  });

  function render() {
    let body;
    if (S.screen === "loading") body = '<div class="sec-intro"><p class="eyebrow">일경험 관리자 대시보드</p><h2>불러오는 중…</h2></div>';
    else if (S.screen === "no-token") body = noTokenScreen();
    else if (S.screen === "error") body = errorScreen();
    else body = dashboard();
    app.innerHTML = body;
    renderSide();
    if (S.screen === "ready" && !S.code && S.view === "dash" && !S.smsText) loadSmsStatus();
  }

  async function load() {
    try {
      if (DEMO) {
        S.data = { weekStart: "2026-01-01", participants: [] };
      } else {
        const r = await api({ action: "adminStatus", token });
        if (!r.ok) throw new Error(r.error || "fail");
        S.data = r;
      }
      S.screen = "ready"; render();
      loadAtt().then(render);
    } catch (err) {
      S.err = err.message === "forbidden"
        ? "관리자 토큰이 맞지 않아요. 시트 메뉴 [일경험 관리 → 관리자 대시보드 링크 보기]의 t= 뒤 값을 다시 넣어 주세요."
        : "불러오지 못했어요. 잠시 뒤 다시 시도해 주세요."; S.screen = "error"; render();
    }
  }

  if (!token) { S.screen = "no-token"; render(); }
  else { render(); load(); }
})();
