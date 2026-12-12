(function () {
  // 마음살피기와는 다른, 새 구글 시트에 연결된 웹 앱 주소예요. 시트를 만든 뒤 여기를 채워주세요.
  const API_URL = "https://script.google.com/macros/s/AKfycby3FN9AR9b-2Q8Kzj0vmMtEIFqGLE0Vlq8LJA19VaavcNEfk2hpd2vXBKuMvw5_Us7SyA/exec";
  const DEMO = !API_URL;
  const CONTACTS = [["사람을 세우는 사람들 더유스", "02-2247-1091", "tel:0222471091"], ["안전한사람들", "031-898-1091", "tel:0318981091"]];

  const qs = new URLSearchParams(location.search);
  const token = qs.get("t") || "";
  const app = document.getElementById("app");
  const won = n => new Intl.NumberFormat("ko-KR").format(Math.round(n || 0)) + "원";
  const e = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function todayStr() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  const MOODS = ["힘들었다", "즐거웠다", "할만했다", "유익했다"];
  const S = { screen: "loading", status: null,
    form: { date: todayStr(), type: "출근", timeIn: "", timeOut: "", location: "", task: "", mood: "", note: "" },
    photo: null, photoName: "", sending: false, err: "", open: {}, photos: {},
    planForm: { goal: "", startDate: "", endDate: "", location: "", content: "", weeklyHours: "" },
    planSending: false, planErr: "", view: "", gsending: false, gerr: "" };

  async function api(payload) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 30000);
    try {
      const res = await fetch(API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload), signal: ctl.signal });
      return await res.json();
    } finally { clearTimeout(timer); }
  }

  function contacts() {
    return '<div class="contacts">' + CONTACTS.map(c => '<a class="contact-line" href="' + c[2] + '"><span>' + c[0] + '</span><b>' + c[1] + '</b></a>').join("") + '<a class="privacy-note" href="../privacy.html#ilgyeongheom" target="_blank" rel="noopener">개인정보 처리방침</a></div>';
  }

  function noTokenScreen() {
    return '<div class="sec-intro"><p class="eyebrow">자기주도형 일경험</p><h2>개인 링크로 들어와 주세요</h2>' +
      '<p class="muted">코치나 담당자에게 받은 링크로 다시 들어와 주시면 내 출퇴근 현황과 보상금을 볼 수 있어요.</p></div>' + contacts();
  }
  function errorScreen() {
    return '<div class="sec-intro"><p class="eyebrow">자기주도형 일경험</p><h2>불러오지 못했어요</h2>' +
      '<p class="muted">' + e(S.err || "잠시 뒤 다시 열어 주세요.") + '</p>' +
      '<button class="btn btn-primary btn-block" onclick="location.reload()">다시 시도하기</button></div>' + contacts();
  }

  function kpis(st) {
    // 2026-12-02: '주 최소 N시간'은 사업별 보상 설정의 주기준시간(참여자별 조정이 있으면 그 값)을 그대로 보여줘요 — 보상금 계산 기준과 항상 같아요.
    const dMin = st.weeklyMinHours;
    const left = Math.max(0, dMin - st.thisWeekHours);
    // 한도 남은 시간 = 1인당 한도 − 지금까지 인정된 시간(쌓인 금액 ÷ 시급, 계획 초과·주 상한·기간 밖 제외 후)
    const capLeft = st.totalCapHours > 0 && st.hourlyRate > 0 ? Math.max(0, Math.round((st.totalCapHours - (st.accruedAmount || 0) / st.hourlyRate) * 100) / 100) : null;
    return '<div class="kpis">' +
      '<div class="kpi"><small>이번 주 (월~일)</small><b>' + st.thisWeekHours + 'h</b></div>' +
      '<div class="kpi' + (left > 0 ? ' alert' : '') + '"><small>이번 주 최소 ' + dMin + '시간</small><b>' + (left > 0 ? left + 'h 남음' : '충족') + '</b></div>' +
      (capLeft != null ? '<div class="kpi"><small>총 한도 ' + st.totalCapHours + '시간 중</small><b>' + capLeft + 'h 남음</b></div>' : '') +
      '<div class="kpi"><small>지금까지 예상 보상금</small><b style="font-size:18px">' + won(st.unpaidAmount != null ? st.unpaidAmount : st.monthEstimate) + '</b>' +
        (st.paidAmount > 0 ? '<small style="display:block;margin-top:2px">쌓인 ' + won(st.accruedAmount) + ' 중 ' + won(st.paidAmount) + ' 지급됨</small>' : '') + '</div>' +
      '</div>';
  }

  function checkinForm() {
    const f = S.form;
    return '<div class="panel"><h3>' + (S.editing ? '체크인 수정' : '오늘 체크인') + '</h3>' +
      (S.editing ? '<div class="banner"><b>' + e(S.editing.date) + ' 기록을 고치는 중이에요.</b> 이전 내용이 채워져 있어요. 바꿀 부분만 고쳐서 제출하세요. 제출하면 다시 인증 대기가 돼요.<br><button class="btn btn-ghost btn-sm" id="f-edit-cancel">수정 취소</button></div>' : '') +
      '<div class="form">' +
      '<div class="field"><label>날짜</label><input type="date" id="f-date" value="' + e(f.date) + '" max="' + todayStr() + '"' + (S.editing ? ' readonly' : '') + '></div>' +
      '<div class="field"><label>활동</label><div class="choices">' +
      ["출근", "교육"].map(t => '<label><input type="radio" name="f-type" value="' + t + '" ' + (f.type === t ? "checked" : "") + '>' + t + '</label>').join("") +
      '</div></div>' +
      '<div class="field"><label>활동 장소</label><input type="text" id="f-location" value="' + e(f.location) + '" placeholder="예: OO카페, OO센터"></div>' +
      '<div class="field"><label>출근 시각</label><input type="time" id="f-in" value="' + e(f.timeIn) + '"></div>' +
      '<div class="field"><label>퇴근 시각</label><input type="time" id="f-out" value="' + e(f.timeOut) + '"></div>' +
      '<div class="field"><label>오늘 한 일</label><textarea id="f-task" placeholder="오늘 맡은 일이 무엇이었는지 적어주세요">' + e(f.task) + '</textarea></div>' +
      '<div class="field"><label>사진 인증</label><span class="hint">' + (S.editing && S.editing.hasPhoto ? '이미 올린 사진이 있어요. 그대로 두려면 비워 두고, 바꾸려면 새로 올려 주세요.' : '오늘 활동 모습이나 결과물 사진을 한 장 올려주세요.') + '</span>' +
      '<input type="file" id="f-photo" accept="image/*">' +
      (S.photoName ? '<span class="hint">선택됨: ' + e(S.photoName) + '</span>' : '') + '</div>' +
      '<div class="field"><label>오늘의 기분</label><div class="choices">' +
      MOODS.map(m => '<label><input type="radio" name="f-mood" value="' + m + '" ' + (f.mood === m ? "checked" : "") + '>' + m + '</label>').join("") +
      '</div></div>' +
      '<div class="field"><label>오늘 소감</label><span class="hint">오늘 한 일에 대한 느낀점을 적어주세요.</span><textarea id="f-note">' + e(f.note) + '</textarea></div>' +
      (S.err ? '<p class="err">' + e(S.err) + '</p>' : '') +
      '<button class="btn btn-primary btn-block" id="f-submit" ' + (S.sending ? "disabled" : "") + '>' + (S.sending ? "보내는 중…" : "체크인 제출하기") + '</button>' +
      '</div></div>';
  }

  // 사진을 너무 크게 안 보내게 줄여서 base64로 바꿔요.
  function resizePhoto(file, maxSize) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("read_fail"));
      reader.onload = ev => {
        const img = new Image();
        img.onerror = () => reject(new Error("decode_fail"));
        img.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w; canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.7).split(",")[1]);
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // 날짜(YYYY-MM-DD)의 요일 한 글자 — 기록 목록에서 날짜 옆에 보여줘요
  function dow(d) { const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? "일월화수목금토"[new Date(+m[1], +m[2] - 1, +m[3]).getDay()] : ""; }
  // 2026-12-01: 체크인 기록을 월별로 접어서 보여줘요(가장 최근 달만 펼쳐 둬요). 펼침 상태는 화면을 다시 그려도 기억해요.
  function recentList(st) {
    if (!st.recent.length) return '<details class="panel fold"><summary><h3>내 체크인 기록</h3></summary><p class="empty">아직 체크인 기록이 없어요.</p></details>';
    const months = [], by = {};
    st.recent.forEach((r, i) => { const m = String(r.date).slice(0, 7); if (!by[m]) { by[m] = []; months.push(m); } by[m].push([r, i]); });
    const item = (r, i) => '<div class="list-item"><div class="list-top"><b>' + e(r.date) + '(' + dow(r.date) + ') · ' + e(r.type) + ' (' + e(r.hours) + '시간)</b>' +
      '<span class="chip ' + (r.verified ? "ok" : r.rejectReason ? "care" : "muted") + '">' + (r.verified ? "인증됨" : r.rejectReason ? "반려됨" : "인증 대기") + '</span></div>' +
      (r.rejectReason ? '<p class="err">반려 사유: ' + e(r.rejectReason) + '</p>' : '') +
      (r.verified ? '' : '<div class="row-actions"><button class="btn ' + (r.rejectReason ? 'btn-primary' : 'btn-ghost') + ' btn-sm" data-redo="' + i + '">' + (r.rejectReason ? '이 날짜 다시 작성하기' : '✎ 수정하기') + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-del="' + i + '">🗑 삭제</button></div>') +
      '<p class="list-note">' + e(r.location || "—") + (r.mood ? " · " + e(r.mood) : "") + '</p>' +
      '<p class="list-note">' + e(r.note || "—") + '</p>' +
      (r.hasPhoto ? (S.photos[r.date] === "loading" ? '<p class="list-note">사진 불러오는 중…</p>'
        : S.photos[r.date] ? '<img class="ci-photo" src="' + S.photos[r.date] + '" alt="제출한 사진">'
        : '<button class="btn btn-ghost btn-sm" data-photo="' + e(r.date) + '">📷 제출한 사진 보기</button>') : '<p class="list-note">사진 없음</p>') + '</div>';
    const body = months.map((m, k) => {
      const hrs = Math.round(by[m].reduce((x, y) => x + (Number(y[0].hours) || 0), 0) * 100) / 100;
      const open = S.open[m] !== undefined ? S.open[m] : k === 0;
      return '<details class="mfold" data-m="' + m + '"' + (open ? " open" : "") + '><summary><b>' + Number(m.slice(5)) + '월</b> <span class="muted">' + by[m].length + '건 · ' + hrs + '시간</span></summary>' +
        by[m].map(x => item(x[0], x[1])).join("") + '</details>';
    }).join("");
    return '<details class="panel fold" data-m="_all"' + (S.open._all ? " open" : "") + '><summary><h3>내 체크인 기록 (' + st.recent.length + '건)</h3></summary>' + body + '</details>';
  }

  function payList(st) {
    if (!st.payments.length) return '<details class="panel fold"><summary><h3>지급 내역</h3></summary><p class="empty">아직 지급 내역이 없어요. 매월 말일에 그 달 보상금이 정리돼요.</p></details>';
    const rows = st.payments.map(p => '<div class="list-item"><div class="list-top"><b>' + e(p.month) + ' · ' + e(p.hours) + '시간</b>' +
      '<span class="chip ' + (p.status === "지급완료" ? "ok" : "info") + '">' + e(p.status) + '</span></div>' +
      '<p class="list-note">' + won(p.amount) + ' · 지급일 ' + e(p.payDate) + '</p></div>').join("");
    return '<details class="panel fold"><summary><h3>지급 내역</h3></summary>' + rows + '</details>';
  }

  // 계획서의 활동 요일 문자열("월:3,수:3" 또는 옛 형식 "월,수") → { 월: 3, 수: 3 } (시간 없으면 null)
  const DAYS7 = ["월", "화", "수", "목", "금", "토", "일"];
  function parseDays(str) {
    const o = {}; String(str || "").split(",").forEach(t => { const m = t.trim().match(/^(.)(?::([\d.]+))?$/); if (m && DAYS7.indexOf(m[1]) >= 0) o[m[1]] = m[2] ? Number(m[2]) : null; });
    return o;
  }
  function fmtDays(str) { const o = parseDays(str); return DAYS7.filter(d => d in o).map(d => d + (o[d] ? " " + o[d] + "h" : "")).join(" · "); }

  function planSummary(plan) {
    return '<div class="panel"><h3>제출한 활동 계획서</h3>' +
      '<p class="list-note"><b>목표</b> ' + e(plan.goal) + '</p>' +
      '<p class="list-note"><b>기간</b> ' + e(plan.startDate) + ' ~ ' + e(plan.endDate) + '</p>' +
      '<p class="list-note"><b>장소</b> ' + e(plan.location) + '</p>' +
      '<p class="list-note"><b>주요 활동</b> ' + e(plan.content) + '</p>' +
      '<p class="list-note"><b>주당 희망 시간</b> ' + e(plan.weeklyHours) + '시간</p>' +
      (plan.weekdays ? '<p class="list-note"><b>활동 요일</b> ' + e(fmtDays(plan.weekdays)) + '</p>' : "") + '</div>';
  }

  function planForm(plan) {
    const f = S.planForm;
    return '<div class="panel"><h3>활동 계획서 작성</h3>' +
      (plan && plan.status === "반려" ? '<div class="banner warn"><b>코치님이 반려했어요.</b><br>' + e(plan.comment || "") + '<br><small>이전에 쓴 내용이 그대로 채워져 있어요. 고칠 부분만 수정해서 다시 제출하세요.</small></div>' : "") +
      '<div class="form">' +
      '<div class="field"><label>활동 목표</label><textarea id="p-goal" placeholder="이 일경험을 통해 이루고 싶은 것을 적어주세요">' + e(f.goal) + '</textarea></div>' +
      '<div class="field"><label>활동 시작일</label><input type="date" id="p-start" value="' + e(f.startDate) + '"></div>' +
      '<div class="field"><label>활동 종료일</label><input type="date" id="p-end" value="' + e(f.endDate) + '"></div>' +
      '<div class="field"><label>활동 장소</label><input type="text" id="p-location" value="' + e(f.location) + '" placeholder="예: OO카페, OO센터"></div>' +
      '<div class="field"><label>주요 활동 내용</label><textarea id="p-content" placeholder="어떤 일을 할 계획인지 적어주세요">' + e(f.content) + '</textarea></div>' +
      '<div class="field"><label>활동 요일과 시간 <small class="muted">(필수 · 주 2일 이상, 합계 ' + (S.status.weeklyMinHours || 6) + '시간 이상)</small></label>' +
      DAYS7.map(d => { const h = (f.weekdays || {})[d]; return '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><label style="display:flex;align-items:center;gap:4px;width:56px"><input type="checkbox" class="p-day" value="' + d + '"' + (h ? " checked" : "") + '> ' + d + '</label>' +
        '<input type="number" class="p-dayh" data-day="' + d + '" min="0.5" max="16" step="0.5" placeholder="시간" value="' + (h ? e(h) : "") + '" style="width:90px"> 시간</div>'; }).join("") +
      '<p class="list-note" id="p-total"></p></div>' +
      (S.planErr ? '<p class="err">' + e(S.planErr) + '</p>' : "") +
      '<button class="btn btn-primary btn-block" id="p-submit" ' + (S.planSending ? "disabled" : "") + '>' + (S.planSending ? "보내는 중…" : "계획서 제출하기") + '</button>' +
      '</div></div>';
  }

  // 2026-11-28: 계획서 작성 전엔 '다섯 가지 약속', 일경험 진행 중엔 '기억해주세요!'를 화면 위쪽에 보여줘요(접을 수 있어요).
  function promiseCard() {
    const items = [
      ["탐색하기", "남의 눈치나 휩쓸림은 내려놓고, 오롯이 나의 <em>'진짜 욕구'</em> 찾아보기"],
      ["정하기", "내가 정한 요일과 시간, 나만의 <em>건강한 루틴</em>으로 지켜내기"],
      ["소통하기", "지치거나 방향이 헷갈릴 땐 혼자 참지 말고 <em>코치님과 상의</em>하기"],
      ["이해하기", "일급이 아닌 <em>'나의 자립과 성장을 돕는 응원금'</em>으로 기억하기"],
      ["채우기", "스스로 계획한 것을 기준으로 일지를 솔직하게 채워 <em>기분 좋게 완주</em>하기"]
    ];
    return '<details class="promise" open><summary><span class="eyebrow">이렇게 함께 해요</span><b>나의 속도로, 나답게 다섯 가지 약속</b></summary><ol>' +
      items.map((it, i) => '<li><span class="n">' + (i + 1) + '</span><div><div class="k">' + it[0] + '</div><div class="t">' + it[1] + '</div></div></li>').join("") +
      '</ol></details>';
  }
  function remindCard() {
    const items = [
      "나의 '진짜 욕구' 찾아나요?",
      "내가 정한 요일과 시간, 나만의 건강한 루틴으로 지켜내고 있나요?",
      "함께 하고 있다는 것을 기억하고 있나요?",
      "'나의 자립과 성장을 돕는 프로그램’으로 기억하고 있나요?",
      "스스로 계획한 것을 기준 기분 좋게 완주하고 있나요?"
    ];
    return '<details class="rem" open><summary>기억해주세요! <i>일경험 진행 중</i></summary><ul>' +
      items.map(t => '<li>' + t + '</li>').join("") + '</ul></details>';
  }

  // 2026-11-27: 처음 화면을 '집단코칭 참여'와 '활동 계획서 작성' 두 갈래로 나눠요. 계획서는 오리엔테이션 출석 뒤에 열려요.
  function groupCard(st) {
    const g = st.group || { done: [], nextRound: 1 };
    return '<div class="panel"><h3>집단코칭 참여</h3>' +
      (g.done.length ? g.done.map(d => '<p class="list-note">✓ ' + d.round + '회차' + (d.round === 1 ? ' (오리엔테이션)' : '') + ' · ' + e(d.date) + ' 서명 완료' + (d.confirmed ? ' · 참석 확인됨' : '') + '</p>').join("") : '<p class="list-note">아직 참여 기록이 없어요.</p>') +
      (g.missed && g.missed.length ? '<div class="panel" style="background:#fff7e6;margin:8px 0"><p class="list-note"><b>아직 서명하지 않은 회차가 있어요</b></p>' + g.missed.map(m =>
        '<button class="btn btn-sm" data-gmiss="' + m.round + '|' + e(m.date) + '" style="margin:2px 4px 2px 0">' + m.round + '회차' + (m.round === 1 ? ' (오리엔테이션)' : '') + (m.date ? ' · ' + e(m.date) : '') + ' 서명하기</button>').join("") + '</div>' : '') +
      '<button class="btn btn-primary btn-block" id="g-open">✍ 집단코칭 출석하기</button></div>';
  }
  function planHomeCard(st) {
    const plan = st.plan;
    if (st.planUnlocked === false) return '<div class="panel"><h3>활동 계획서 작성</h3><p class="list-note">집단코칭 오리엔테이션에 참여한 뒤에 작성할 수 있어요.</p><button class="btn btn-ghost btn-sm" disabled>오리엔테이션 후 열려요</button></div>';
    return planCard(st);
  }
  function homeScreen() {
    const st = S.status;
    return '<div class="brand"><b>나의 활동일지</b><span>안전한더유스 · 자기주도형 일경험 〈위드웤〉</span></div>' +
      '<div class="result-head"><h1>' + e(st.name) + '님</h1><span class="chip info">' + e(st.stage) + '</span></div>' +
      promiseCard() + groupCard(st) + planHomeCard(st) + contacts();
  }
  function groupScreen() {
    const st = S.status, g = st.group || { done: [], nextRound: 1 };
    const doneSet = new Set(g.done.map(d => d.round));
    const opts = Array.from({ length: 15 }, (_, i) => i + 1).map(n =>
      '<option value="' + n + '"' + (n === (S.gRound || g.nextRound) ? " selected" : "") + (doneSet.has(n) ? " disabled" : "") + '>' + n + '회차' + (n === 1 ? ' (오리엔테이션)' : '') + (doneSet.has(n) ? ' — 제출함' : '') + '</option>').join("");
    return '<div class="brand"><b>집단코칭 출석</b><span>안전한더유스</span></div>' +
      '<button class="btn btn-ghost btn-sm" id="g-back">← 돌아가기</button>' +
      '<div class="panel"><h3>' + e(st.name) + '님</h3>' +
      '<div class="field"><label>집단코칭 날짜</label><input type="date" id="g-date" value="' + e(S.gDate || todayStr()) + '"></div>' +
      '<div class="field"><label>회차</label><select id="g-round">' + opts + '</select></div>' +
      '<p class="list-note">손가락으로 아래 칸에 서명해 주세요 <button type="button" id="g-clr" style="width:auto;padding:2px 10px;margin-left:6px">지우기</button></p>' +
      '<canvas id="g-pad" style="width:100%;height:170px;border:2px dashed #888;border-radius:10px;background:#fff;touch-action:none"></canvas>' +
      (S.gerr ? '<p class="err">' + e(S.gerr) + '</p>' : "") +
      '<button class="btn btn-primary btn-block" id="g-go" style="margin-top:10px"' + (S.gsending ? " disabled" : "") + '>' + (S.gsending ? "제출 중…" : "서명 제출") + '</button></div>';
  }
  // 손가락 서명 칸(집단코칭·동의서 같이 써요). png()는 서명 부분만 잘라 최대 400px 너비로 줄여요.
  function makePad(cvId, clrId) {
    const cv = document.getElementById(cvId); if (!cv) return null;
    const r = window.devicePixelRatio || 1;
    cv.width = Math.round(cv.clientWidth * r); cv.height = Math.round(cv.clientHeight * r);
    const c = cv.getContext("2d"); c.lineWidth = 3 * r; c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = "#111";
    let drawing = false, signed = false;
    const pos = ev => { const b = cv.getBoundingClientRect(); return [(ev.clientX - b.left) * cv.width / b.width, (ev.clientY - b.top) * cv.height / b.height]; };
    cv.addEventListener("pointerdown", ev => { drawing = true; cv.setPointerCapture(ev.pointerId); c.beginPath(); c.moveTo.apply(c, pos(ev)); });
    cv.addEventListener("pointermove", ev => { if (!drawing) return; c.lineTo.apply(c, pos(ev)); c.stroke(); signed = true; });
    ["pointerup", "pointercancel"].forEach(t => cv.addEventListener(t, () => { drawing = false; }));
    document.getElementById(clrId).onclick = () => { c.clearRect(0, 0, cv.width, cv.height); signed = false; };
    return { signed: () => signed, png: () => {
      const d = c.getImageData(0, 0, cv.width, cv.height).data; let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.min(1, 400 / w);
      const out = document.createElement("canvas"); out.width = Math.max(1, Math.round(w * k)); out.height = Math.max(1, Math.round(h * k));
      out.getContext("2d").drawImage(cv, x0, y0, w, h, 0, 0, out.width, out.height);
      return out.toDataURL("image/png"); } };
  }
  function setupGroupPad() {
    const pad = makePad("g-pad", "g-clr"); if (!pad) return;
    document.getElementById("g-go").onclick = async () => {
      const gdate = document.getElementById("g-date").value, round = Number(document.getElementById("g-round").value);
      S.gDate = gdate; S.gRound = round;
      if (!gdate) { S.gerr = "날짜를 입력해 주세요."; render(); return; }
      if (!pad.signed()) { S.gerr = "서명을 해 주세요."; render(); return; }
      const signData = pad.png();
      S.gerr = ""; S.gsending = true; render();
      try {
        const res = await api({ action: "attendSignToken", token, date: gdate, round: round, signData: signData });
        if (!res.ok) throw new Error(res.error || "fail");
        S.gsending = false; S.gDate = ""; S.gRound = 0; S.view = ""; await load();
      } catch (err) {
        const M = { already: "이미 그 회차에 서명하셨어요. 고쳐야 하면 담당자에게 말씀해 주세요.", bad_date: "날짜를 확인해 주세요.", bad_round: "회차를 확인해 주세요." };
        S.gerr = M[err.message] || "제출하지 못했어요. 다시 시도해 주세요."; S.gsending = false; render();
      }
    };
  }

  // 2026-12-07: 참여 서약서 및 보상금 지급 확인서. 동의서를 내야 출퇴근 기록을 시작할 수 있어요(문구는 서버가 사업별로 채워 보내요).
  function consentScreen() {
    const st = S.status, f = S.cf || (S.cf = { rrn: "", phone: st.phone || "", bank: "", account: "" });
    return '<div class="brand"><b>참여 서약서 및 보상금 지급 확인서</b><span>안전한더유스 · 자기주도형 일경험</span></div>' +
      '<div class="banner"><b>' + e(st.name) + '님, 출퇴근 기록을 시작하기 전에 아래 내용을 읽고 서명해 주세요.</b></div>' +
      '<div class="panel consent-doc" style="max-height:380px;overflow:auto;font-size:14px;line-height:1.6">' + (st.consentHtml || "") + '</div>' +
      '<div class="panel"><h3>서약자 및 수령 계좌 정보</h3>' +
      '<div class="field"><label>주민등록번호 <small>(원천징수 신고용 · 암호화 보관)</small></label><input id="c-rrn" inputmode="numeric" autocomplete="off" placeholder="900101-1234567" value="' + e(f.rrn) + '"></div>' +
      '<div class="field"><label>연락처</label><input id="c-phone" inputmode="tel" value="' + e(f.phone) + '"></div>' +
      '<div class="field"><label>은행</label><input id="c-bank" placeholder="예: 국민은행" value="' + e(f.bank) + '"></div>' +
      '<div class="field"><label>계좌번호 (본인 명의)</label><input id="c-acct" inputmode="numeric" placeholder="숫자만" value="' + e(f.account) + '"></div>' +
      ['서약 및 확인 사항(1~2)을 읽고 성실히 참여할 것을 서약합니다. (필수)', '개인정보 수집·이용(3)에 동의합니다. (필수) <a href="../privacy.html#ilgyeongheom" target="_blank" rel="noopener">자세히 보기</a>', '개인정보 제3자 제공(4)에 동의합니다. (필수) <a href="../privacy.html#ilgyeongheom" target="_blank" rel="noopener">자세히 보기</a>'].map((t, i) =>
        '<label style="display:flex;gap:8px;align-items:flex-start;margin:8px 0"><input type="checkbox" id="c-ag' + i + '" style="width:auto;margin-top:4px"' + (f["ag" + i] ? " checked" : "") + '> <span>' + t + '</span></label>').join("") +
      '<p class="list-note">손가락으로 아래 칸에 서명해 주세요 <button type="button" id="c-clr" style="width:auto;padding:2px 10px;margin-left:6px">지우기</button></p>' +
      '<canvas id="c-pad" style="width:100%;height:170px;border:2px dashed #888;border-radius:10px;background:#fff;touch-action:none"></canvas>' +
      (S.cerr ? '<p class="err">' + e(S.cerr) + '</p>' : "") +
      '<button class="btn btn-primary btn-block" id="c-go" style="margin-top:10px"' + (S.csending ? " disabled" : "") + '>' + (S.csending ? "제출 중…" : "동의하고 서명 제출") + '</button></div>' + contacts();
  }
  function setupConsent() {
    const pad = makePad("c-pad", "c-clr"); if (!pad) return;
    document.getElementById("c-go").onclick = async () => {
      const v = id => document.getElementById(id).value.trim(), f = S.cf;
      Object.assign(f, { rrn: v("c-rrn"), phone: v("c-phone"), bank: v("c-bank"), account: v("c-acct") });
      [0, 1, 2].forEach(i => { f["ag" + i] = document.getElementById("c-ag" + i).checked; });
      const miss = f.rrn.replace(/\D/g, "").length !== 13 ? "주민등록번호" : f.phone.replace(/\D/g, "").length < 9 ? "연락처" : !f.bank ? "은행" : f.account.replace(/\D/g, "").length < 6 ? "계좌번호" : "";
      if (miss) { S.cerr = miss + "을(를) 확인해 주세요."; render(); return; }
      if (!(f.ag0 && f.ag1 && f.ag2)) { S.cerr = "필수 동의 3개에 모두 체크해 주세요."; render(); return; }
      if (!pad.signed()) { S.cerr = "서명을 해 주세요."; render(); return; }
      const signData = pad.png();
      S.cerr = ""; S.csending = true; render();
      try {
        const res = await api({ action: "consentSign", token, rrn: f.rrn, phone: f.phone, bank: f.bank, account: f.account, agreePledge: true, agreePrivacy: true, agreeThird: true, signData: signData });
        if (!res.ok && res.error !== "already") throw new Error(res.error || "fail");
        S.csending = false; S.cf = null; await load();
      } catch (err) {
        const M = { bad_rrn: "주민등록번호를 확인해 주세요.", missing_field: "연락처·은행·계좌번호를 확인해 주세요.", not_agreed: "필수 동의 3개에 모두 체크해 주세요.", bad_sign: "서명을 다시 해 주세요." };
        S.cerr = M[err.message] || "제출하지 못했어요. 잠시 뒤 다시 시도해 주세요."; S.csending = false; render();
      }
    };
  }

  function planScreen(optional) {
    const st = S.status, plan = st.plan;
    return '<div class="brand"><b>나의 활동일지</b><span>안전한더유스 · 자기주도형 일경험 〈위드웤〉</span></div>' +
      '<div class="result-head"><h1>' + e(st.name) + '님</h1><span class="chip info">' + e(st.stage) + '</span></div>' +
      (st.checkinAllowed ? "" : promiseCard()) +
      (optional ? '<button class="btn btn-ghost btn-sm" id="plan-back">← 돌아가기</button>' : '') +
      (plan && plan.status === "대기" && !S.editPlan
        ? '<div class="banner"><b>계획서를 제출했어요.</b> 코치님이 확인하고 있어요.</div>' + planSummary(plan) +
          '<button class="btn btn-ghost btn-block" id="plan-edit">✎ 수정하기 (같은 계획서에 덮어써요)</button>'
        : (S.editPlan ? '<div class="banner"><b>수정 중이에요.</b> 제출하면 이전 내용 위에 덮어써져요.</div><button class="btn btn-ghost btn-sm" id="plan-edit-cancel">수정 취소</button>' : "") + planForm(plan)) + contacts();
  }

  function planCard(st) {
    const plan = st.plan;
    const label = !plan ? "아직 작성 전이에요" : plan.status === "대기" ? "코치님 확인 중" : plan.status === "반려" ? "반려됨 — 다시 작성해 주세요" : "승인됨";
    return '<div class="panel"><h3>활동 계획서</h3><p class="list-note">' + e(label) + '</p>' +
      '<button class="btn btn-ghost btn-sm" id="plan-open">' + (plan ? "내용 보기 / 다시 쓰기" : "계획서 작성하기") + '</button></div>';
  }

  function dashboard() {
    const st = S.status;
    return '<div class="brand"><b>나의 활동일지</b><span>안전한더유스 · 자기주도형 일경험 〈위드웤〉</span></div>' +
      '<div class="result-head"><h1>' + e(st.name) + '님</h1><span class="chip info">' + e(st.stage) + '</span></div>' +
      (st.thisWeekHours < st.weeklyMinHours
        ? '<div class="banner warn"><b>이번 주 ' + (st.weeklyMinHours - st.thisWeekHours) + '시간 더 필요해요.</b> 주 최소 ' + st.weeklyMinHours + '시간을 채워야 그 주가 보상금 계산에 들어가요.</div>'
        : '<div class="banner"><b>이번 주 목표를 채웠어요.</b> 수고하셨어요!</div>') +
      (st.cappedHours > 0 ? '<div class="banner warn"><b>1인당 한도(' + st.totalCapHours + '시간)에 도달했어요.</b> 한도를 넘긴 ' + st.cappedHours + '시간은 보상금에서 제외돼요.</div>' : "") +
      (st.thisWeekLimited > 0 ? '<div class="banner warn"><b>이번 주 지급 한도(' + st.weeklyPayCap + '시간)를 ' + st.thisWeekLimited + '시간 넘었어요.</b> 사업 기간 내내 고르게 지급하려고 한 주에 인정하는 시간이 정해져 있어서, 넘은 시간은 이번 주 보상금에 포함되지 않아요.</div>' : "") +
      (st.thisWeekOver > 0 ? '<div class="banner warn"><b>이번 주 계획(' + st.weeklyPlanHours + '시간)보다 ' + st.thisWeekOver + '시간 더 활동했어요.</b> 계획을 넘긴 시간은 보상금에서 제외돼요. 계획이 바뀌었다면 계획서를 수정해 주세요.</div>' : "") +
      remindCard() + kpis(st) + groupCard(st) + planCard(st) + checkinForm() + recentList(st) + payList(st) + contacts();
  }

  function render() {
    let body;
    if (S.screen === "loading") body = '<div class="sec-intro"><p class="eyebrow">자기주도형 일경험</p><h2>불러오는 중…</h2></div>';
    else if (S.screen === "no-token") body = noTokenScreen();
    else if (S.screen === "error") body = errorScreen();
    else if (S.view === "group") body = groupScreen();
    else if (S.view === "plan" && S.status.planUnlocked !== false) body = planScreen(true);
    else if (!S.status.checkinAllowed) body = homeScreen();
    else if (S.status.consentDone === false) body = consentScreen(); // 동의서를 낸 뒤에 출퇴근 화면으로
    else body = dashboard();
    app.innerHTML = body;
    bind();
    updatePlanTotal();
    if (S.view === "group") setupGroupPad();
    else if (S.screen === "ready" && S.status.checkinAllowed && S.status.consentDone === false && !S.view) setupConsent();
  }

  function bind() {
    const btn = document.getElementById("f-submit");
    if (btn) {
      document.querySelectorAll('input[name="f-type"]').forEach(r => r.addEventListener("change", () => { S.form.type = r.value; }));
      document.querySelectorAll('input[name="f-mood"]').forEach(r => r.addEventListener("change", () => { S.form.mood = r.value; }));
      const photo = document.getElementById("f-photo");
      if (photo) photo.addEventListener("change", () => {
        const f = photo.files[0];
        S.photoName = f ? f.name : "";
        S.photo = f || null;
      });
      btn.addEventListener("click", submit);
    }
    // 2026-11-24: 반려된 기록을 체크인 칸에 불러와요. 같은 날짜로 다시 내면 그 기록을 덮어쓰고 다시 인증 대기가 돼요(사진은 새로 올려야 해요).
    document.querySelectorAll("button[data-redo]").forEach(b => b.addEventListener("click", () => {
      const r = S.status.recent[Number(b.dataset.redo)];
      S.form = { date: r.date, type: r.type || "출근", timeIn: r.timeIn || "", timeOut: r.timeOut || "", location: r.location || "", task: r.task || "", mood: r.mood || "", note: r.note || "" };
      S.editing = { date: r.date, hasPhoto: !!r.hasPhoto }; S.photo = null; S.photoName = "";
      S.err = ""; render();
      const d = document.getElementById("f-date"); if (d) d.scrollIntoView({ behavior: "smooth", block: "center" });
    }));
    document.querySelectorAll("details[data-m]").forEach(d => d.addEventListener("toggle", ev => { if (ev.target === d) S.open[d.dataset.m] = d.open; }));
    document.querySelectorAll("button[data-photo]").forEach(b => b.addEventListener("click", async () => {
      const d = b.dataset.photo; S.photos[d] = "loading"; render();
      try {
        const res = await api({ action: "checkinPhoto", token, date: d });
        if (!res.ok) throw new Error(res.error || "fail");
        S.photos[d] = res.photo;
      } catch (err) { delete S.photos[d]; alert("사진을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
      render();
    }));
    document.querySelectorAll("button[data-del]").forEach(b => b.addEventListener("click", async () => {
      const r = S.status.recent[Number(b.dataset.del)];
      if (!confirm(r.date + " 체크인 기록을 삭제할까요? 삭제하면 되돌릴 수 없어요.")) return;
      b.disabled = true;
      try {
        const res = await api({ action: "deleteCheckin", token, date: r.date });
        if (!res.ok) throw new Error(res.error || "fail");
        if (S.editing && S.editing.date === r.date) { S.editing = null; S.form = { date: todayStr(), type: "출근", timeIn: "", timeOut: "", location: "", task: "", mood: "", note: "" }; S.photo = null; S.photoName = ""; }
        await load();
      } catch (err) { b.disabled = false; alert(err.message === "verified_locked" ? "이미 인증된 기록은 삭제할 수 없어요. 코치님께 말씀해 주세요." : "삭제하지 못했어요. 잠시 뒤 다시 시도해 주세요."); }
    }));
    const fcancel = document.getElementById("f-edit-cancel");
    if (fcancel) fcancel.addEventListener("click", () => { S.editing = null; S.form = { date: todayStr(), type: "출근", timeIn: "", timeOut: "", location: "", task: "", mood: "", note: "" }; S.photo = null; S.photoName = ""; S.err = ""; render(); });
    const pbtn = document.getElementById("p-submit");
    if (pbtn) pbtn.addEventListener("click", submitPlan);
    const popen = document.getElementById("plan-open");
    if (popen) popen.addEventListener("click", () => { S.view = "plan"; render(); });
    const pback = document.getElementById("plan-back");
    if (pback) pback.addEventListener("click", () => { S.view = ""; S.editPlan = false; render(); });
    const pedit = document.getElementById("plan-edit");
    if (pedit) pedit.addEventListener("click", () => { S.editPlan = true; S.planErr = ""; render(); });
    const pecancel = document.getElementById("plan-edit-cancel");
    if (pecancel) pecancel.addEventListener("click", () => { S.editPlan = false; S.planErr = ""; render(); });
    const gopen = document.getElementById("g-open");
    if (gopen) gopen.addEventListener("click", () => { S.gerr = ""; S.gDate = ""; S.gRound = 0; S.view = "group"; render(); });
    document.querySelectorAll("[data-gmiss]").forEach(b => b.addEventListener("click", () => { const [r, d] = b.dataset.gmiss.split("|"); S.gerr = ""; S.gRound = Number(r); S.gDate = d || ""; S.view = "group"; render(); }));
    const gback = document.getElementById("g-back");
    if (gback) gback.addEventListener("click", () => { S.view = ""; render(); });
  }

  async function submitPlan() {
    const goal = document.getElementById("p-goal").value.trim();
    const startDate = document.getElementById("p-start").value;
    const endDate = document.getElementById("p-end").value;
    const location = document.getElementById("p-location").value.trim();
    const content = document.getElementById("p-content").value.trim();
    const minHours = S.status.weeklyMinHours || 6;
    const weekdays = {}; let dayErr = false;
    document.querySelectorAll(".p-day:checked").forEach(c => { const h = Number(document.querySelector('.p-dayh[data-day="' + c.value + '"]').value); if (h > 0 && h <= 16) weekdays[c.value] = h; else dayErr = true; });
    if (dayErr) { S.planErr = "고른 요일마다 시간(0.5~16)을 적어 주세요."; S.planForm = Object.assign({}, S.planForm, { goal, startDate, endDate, location, content }); render(); return; }
    if (!goal) { S.planErr = "활동 목표를 적어주세요."; render(); return; }
    if (!startDate || !endDate) { S.planErr = "활동 기간을 입력해 주세요."; render(); return; }
    if (endDate < startDate) { S.planErr = "종료일이 시작일보다 늦어야 해요."; render(); return; }
    if (!location) { S.planErr = "활동 장소를 적어주세요."; render(); return; }
    if (!content) { S.planErr = "주요 활동 내용을 적어주세요."; render(); return; }
    const weeklyHours = Math.round(Object.keys(weekdays).reduce((s, d) => s + weekdays[d], 0) * 100) / 100;
    if (Object.keys(weekdays).length < 2) { S.planErr = "활동 요일을 2일 이상 골라 시간을 적어 주세요."; S.planForm = Object.assign({}, S.planForm, { goal, startDate, endDate, location, content, weekdays }); render(); return; }
    if (weeklyHours < minHours) { S.planErr = "주당 활동 시간 합계가 " + minHours + "시간 이상이어야 해요. (지금 " + weeklyHours + "시간)"; S.planForm = Object.assign({}, S.planForm, { goal, startDate, endDate, location, content, weekdays }); render(); return; }
    if (weeklyHours > 40) { S.planErr = "주당 활동 시간은 40시간을 넘을 수 없어요."; render(); return; }

    S.planErr = ""; S.planSending = true; S.planForm = { goal, startDate, endDate, location, content, weeklyHours, weekdays }; render();
    try {
      if (!DEMO) {
        const r = await api({ action: "submitPlan", token, goal, startDate, endDate, location, content, weeklyHours, weekdays });
        if (!r.ok) throw new Error(r.error || "fail");
      }
      S.view = ""; S.editPlan = false;
      await load();
    } catch (err) {
      S.planErr = err.message === "min_days" ? "활동 요일을 2일 이상 골라 주세요." : err.message === "min_hours" ? "주당 활동 시간 합계가 " + minHours + "시간 이상이어야 해요." : "제출하지 못했어요. 다시 시도해 주세요.";
      S.planSending = false; render();
    }
  }

  // 계획서 작성 중 요일별 시간을 적을 때마다 주당 합계와 요건 충족 여부를 보여줘요.
  function updatePlanTotal() {
    const el = document.getElementById("p-total"); if (!el) return;
    const min = (S.status && S.status.weeklyMinHours) || 6; let n = 0, sum = 0;
    document.querySelectorAll(".p-day:checked").forEach(c => { const h = Number(document.querySelector('.p-dayh[data-day="' + c.value + '"]').value); if (h > 0) { n++; sum += h; } });
    sum = Math.round(sum * 100) / 100;
    el.textContent = "주당 합계 " + sum + "시간 · " + n + "일 — " + (n >= 2 && sum >= min ? "요건을 채웠어요 ✓" : "2일 이상, " + min + "시간 이상이어야 제출돼요");
    el.style.color = n >= 2 && sum >= min ? "var(--accent)" : "var(--dawn)";
  }
  document.addEventListener("input", ev => { if (ev.target.classList && ev.target.classList.contains("p-dayh")) updatePlanTotal(); });
  document.addEventListener("change", ev => { if (ev.target.classList && ev.target.classList.contains("p-day")) updatePlanTotal(); });

  async function submit() {
    const date = document.getElementById("f-date").value;
    const timeIn = document.getElementById("f-in").value;
    const timeOut = document.getElementById("f-out").value;
    const location = document.getElementById("f-location").value.trim();
    const task = document.getElementById("f-task").value.trim();
    const note = document.getElementById("f-note").value.trim();
    const type = document.querySelector('input[name="f-type"]:checked').value;
    const moodEl = document.querySelector('input[name="f-mood"]:checked');
    const mood = moodEl ? moodEl.value : "";
    if (!date || !timeIn || !timeOut) { S.err = "날짜와 시각을 모두 입력해 주세요."; render(); return; }
    if (timeOut <= timeIn) { S.err = "퇴근 시각이 출근 시각보다 늦어야 해요."; render(); return; }
    if (!location) { S.err = "활동 장소를 적어주세요."; render(); return; }
    if (!task) { S.err = "오늘 한 일을 적어주세요."; render(); return; }
    if (!mood) { S.err = "오늘의 기분을 골라주세요."; render(); return; }
    if (!S.photo && !(S.editing && S.editing.hasPhoto)) { S.err = "사진을 한 장 올려주세요."; render(); return; }
    if (!note) { S.err = "오늘 소감을 적어주세요."; render(); return; }

    S.err = ""; S.sending = true; S.form = { date, type, timeIn, timeOut, location, task, mood, note }; render();
    try {
      let photoBase64 = "";
      if (!DEMO && S.photo) photoBase64 = await resizePhoto(S.photo, 1280);
      if (DEMO) { await new Promise(r => setTimeout(r, 400)); }
      else {
        const r = await api({ action: "checkin", token, date, timeIn, timeOut, type, location, task, mood, note, photo: photoBase64 });
        if (!r.ok) throw new Error(r.error || "fail");
      }
      S.form = { date: todayStr(), type: "출근", timeIn: "", timeOut: "", location: "", task: "", mood: "", note: "" };
      S.photo = null; S.photoName = ""; S.editing = null;
      await load();
    } catch (err) {
      S.err = err.message === "verified_locked" ? "이미 인증된 기록은 고칠 수 없어요. 고쳐야 하면 코치님께 말씀해 주세요." : "저장하지 못했어요. 다시 시도해 주세요.";
      S.sending = false; render();
    }
  }

  async function load() {
    try {
      if (DEMO) {
        S.status = { name: "체험", stage: "일경험 진행", thisWeekHours: 6, weeklyMinHours: 6, hourlyRate: 12000,
          monthEstimate: 240000, nextPayDate: todayStr(), recent: [], payments: [],
          checkinAllowed: true, planUnlocked: true, group: { done: [], nextRound: 1 }, plan: { status: "승인", goal: "데모", startDate: todayStr(), endDate: todayStr(), location: "데모", content: "데모", weeklyHours: 10 } };
      } else {
        const r = await api({ action: "status", token });
        if (!r.ok) throw new Error(r.error || "fail");
        S.status = r;
        if (r.plan) S.planForm = { goal: r.plan.goal || "", startDate: r.plan.startDate || "", endDate: r.plan.endDate || "",
          location: r.plan.location || "", content: r.plan.content || "", weeklyHours: r.plan.weeklyHours || "", weekdays: parseDays(r.plan.weekdays) };
      }
      S.sending = false; S.planSending = false; S.screen = "ready"; render();
    } catch (err) {
      S.err = "불러오지 못했어요."; S.screen = "error"; render();
    }
  }

  if (!token) { S.screen = "no-token"; render(); }
  else { render(); load(); }
})();
