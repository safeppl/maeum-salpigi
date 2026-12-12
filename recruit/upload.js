(function () {
  const API_URL = "https://script.google.com/macros/s/AKfycbxMM5tEf9X_rOPmpwlOg9MOBW6Q1VEICBxd5GJe7SKUQ9WHW7Cx1OVbFuP4phEA9wzs/exec";
  const CONTACTS = [["사람을 세우는 사람들 더유스", "02-2247-1091", "0222471091"], ["안전한사람들", "031-898-1091", "0318981091", "경기도 용인시 수지구 용구대로2753번길 37-30, 401호 (죽전동)"]];
  // [입력필드 id, 화면에 보일 라벨, 서버에 저장할 서류종류 — Code.gs의 DOC_TYPES와 철자가 같아야 파일명에 종류가 붙어요]
  const DOC_TYPES = [["cert", "자격증(있으면)", "자격증"], ["id", "신분증 사본", "신분증사본"], ["bank", "통장 사본", "통장사본"], ["completion", "이수증", "이수증"]];
  const MAX_FILE_MB = 15;

  const qs = new URLSearchParams(location.search);
  const TOKEN = qs.get("t") || "";
  const app = document.getElementById("app");
  const e = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const S = { screen: "loading", name: "", sending: false, err: "", bizs: [], forms: {}, saved: null };

  async function api(payload) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 60000);
    try {
      const res = await fetch(API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload), signal: ctl.signal });
      return await res.json();
    } finally { clearTimeout(timer); }
  }

  function contacts() {
    return '<div class="contacts">' + CONTACTS.map(([n, p, t, addr]) =>
      '<a class="contact-line" href="tel:' + t + '"><span>' + n + '</span><b>' + p + '</b></a>' + (addr ? '<p class="contact-addr">' + addr + '</p>' : "")
    ).join("") + '<p class="privacy-note">제출한 서류는 활동가·코치 관리 목적으로만 쓰고, 안전하게 보관해요.</p><a class="privacy-note" href="../privacy.html#recruit" target="_blank" rel="noopener">개인정보 처리방침</a></div>';
  }

  function invalidScreen() {
    return '<div class="brand"><b>서류 제출</b><span>안전한더유스</span></div>' +
      '<div class="sec-intro"><h2>링크를 확인해 주세요</h2><p class="muted">유효하지 않거나 만료된 링크예요. 담당자에게 다시 문의해 주세요.</p></div>' + contacts();
  }

  const G = 'display:grid;gap:4px;margin-top:4px;';
  const rowHtml = g => g === "career"
    ? '<div class="rrow" data-g="career" style="margin-top:8px;border-top:1px solid #eee;padding-top:6px"><div style="' + G + 'grid-template-columns:auto 56px 44px 14px"><span class="muted">입사일</span><input class="sy" inputmode="numeric" maxlength="4" placeholder="년"><input class="sm" inputmode="numeric" maxlength="2" placeholder="월"></div>' +
      '<div style="' + G + 'grid-template-columns:auto 56px 44px 1fr"><span class="muted">퇴사일</span><input class="ey" inputmode="numeric" maxlength="4" placeholder="년"><input class="em" inputmode="numeric" maxlength="2" placeholder="월"><span class="muted">재직 중이면 비워두세요</span></div>' +
      '<input class="rc" placeholder="내용 (근무처·담당 업무)" style="margin-top:4px"></div>'
    : '<div class="rrow" data-g="' + g + '" style="' + G + 'grid-template-columns:52px 40px 1fr"><input class="ry" inputmode="numeric" maxlength="4" placeholder="년"><input class="rm" inputmode="numeric" maxlength="2" placeholder="월"><input class="rc" placeholder="' + (g === "edu" ? "학교·전공" : "자격증 이름") + '">' +
      (g === "edu" ? '<select class="rs" style="grid-column:1 / span 3"><option value="">비고 선택</option><option>졸업</option><option>수료</option><option>기타</option></select><input class="ro" placeholder="기타 사유를 적어주세요" style="grid-column:1 / span 3;display:none">'
                   : '<input class="rn" placeholder="발급처" style="grid-column:1 / span 3">') + '</div>';
  const group = (g, label) => '<div class="field"><label>' + label + '</label><div id="rows-' + g + '">' + rowHtml(g) + '</div><button type="button" class="btn" data-add="' + g + '" style="margin-top:6px">+ 줄 추가</button></div>';
  const box = 'style="max-height:220px;overflow:auto;border:1px solid #ccc;border-radius:8px;padding:10px;font-size:13px;line-height:1.6;background:#fafafa;color:#241508;margin-top:6px"';

  function bizDocs(k) {
    const F = S.forms[k], po = F.portrait.map(e).join("<br>");
    const pl = '<b>' + F.pledgeHead.map(e).join("<br>") + '</b><br>' + e(S.name) + '은(는) ' + e(F.pledgeWho) + ' 정서안정을 위한 ' + e(F.pledgeRole) + ' 아래와 같이 서약합니다.<br><br>' +
      F.pledgeItems.concat([F.dutyIntro]).map((t, i) => (i + 1) + ". " + e(t)).join("<br>") +
      "<br>" + F.duties.map(t => "&nbsp;&nbsp;&nbsp;- " + e(t)).join("<br>") + "<br>" + F.pledgeAfter.map((t, i) => (i + 5) + ". " + e(t)).join("<br>") + "<br>" + (F.pledgeAfter.length + 5) + ". " + e(F.pledgeClosing);
    return '<div class="bizDocs" data-k="' + e(k) + '" style="' + (S.bizs.indexOf(k) >= 0 ? "" : "display:none;") + 'border-left:4px solid #2a6;padding-left:10px;margin-top:14px"><h4 style="margin:0 0 6px">' + e(F.label) + ' 서류</h4>' +
      '<div class="field"><label>개인정보 수집 및 이용 동의서</label><div ' + box + '>' + e(F.privacyIntro) + '<br><br>&lt; 개인 정보의 수집 및 이용&gt;<br>' + F.privacyBox.map(e).join("<br>") + '<br><br>또한, 본인이 서명하거나 날인한 동의서의 복사본은 본 사업에 필요한 다양한 자료 수집의 편의를 위해서 원본과 동일하게 유효하다는 것을 인정합니다.</div>' +
        '<label style="display:block;margin-top:6px"><input type="checkbox" class="ag-privacy"> 위 내용을 읽었고 개인정보 수집·이용에 동의합니다 <a href="../privacy.html#recruit" target="_blank" rel="noopener">처리방침</a></label></div>' +
      '<div class="field"><label>초상권 활용 동의서</label><div ' + box + '>' + po + '</div>' +
        '<label style="margin-right:14px"><input type="radio" name="portrait-' + e(k) + '" value="동의"> 동의</label><label><input type="radio" name="portrait-' + e(k) + '" value="미동의"> 미동의</label></div>' +
      '<div class="field"><label>활동가 서약서</label><div ' + box + '>' + pl + '</div>' +
        '<label style="display:block;margin-top:6px"><input type="checkbox" class="ag-pledge"> 위 서약 내용을 읽었고 서약합니다</label></div></div>';
  }
  const docsText = () => Object.keys(S.forms).map(bizDocs).join("") + '<p class="muted" id="noBiz" style="' + (S.bizs.length ? "display:none" : "") + '">참여하는 사업을 먼저 골라주세요.</p>';

  function formScreen() {
    return '<div class="brand"><b>서류 제출</b><span>안전한더유스</span></div>' +
      '<div class="sec-intro"><p class="eyebrow">양성교육 이수</p><h2>' + e(S.name) + '님, 서류를 작성해 주세요</h2>' +
      '<p class="muted">이력서를 쓰고, 동의서·서약서를 읽고 서명하면 서류가 자동으로 만들어져 보관돼요. 자격증·신분증·통장 사본은 아래에서 파일로 올려주세요.</p></div>' +
      (S.saved ? '<p class="muted" style="background:#eef7ee;border-radius:8px;padding:8px 10px">이전에 제출한 내용을 불러왔어요. 고친 뒤 다시 제출하면 서류가 새로 만들어지고 이전 PDF는 휴지통으로 옮겨져요. 동의 체크와 서명은 다시 해주세요.</p>' : '') +
      '<div class="form">' +
      '<div class="field"><label>참여하는 사업 (여러 개면 모두 체크 — 사업별 동의서·서약서가 따로 만들어져요)</label>' + Object.keys(S.forms).map(k => '<label style="display:block;margin-top:6px"><input type="checkbox" class="biz-ck" value="' + e(k) + '"' + (S.bizs.indexOf(k) >= 0 ? " checked" : "") + '> ' + e(S.forms[k].label) + '</label>').join("") + '</div>' +
      '<h3 style="margin:18px 0 6px">1. 이력서</h3>' +
      '<div class="field"><label>' + (S.saved && S.saved.hasPhoto ? '증명사진 (이전에 올린 사진을 쓰고 있어요. 바꿀 때만 올려주세요)' : '증명사진 (필수)') + '</label><input type="file" id="f-photo" accept="image/*"></div>' +
      '<div class="field"><label for="f-birth">생년월일</label><input id="f-birth" placeholder="예: 1990. 3. 15"></div>' +
      '<div class="field"><label for="f-email">이메일</label><input id="f-email" type="email" inputmode="email"></div>' +
      '<div class="field"><label for="f-addr">주소 (도로명 주소)</label><input id="f-addr"></div>' +
      '<div class="field"><label for="f-profile">프로필 (지원동기와 프로필 또는 자기소개를 자유롭게 작성해주세요)</label><textarea id="f-profile" rows="5"></textarea></div>' +
      group("edu", "학력 (졸업·수료 연월)") + group("career", "경력") + group("cert", "자격사항 (연월·자격증·발급처 / 사본은 아래에 꼭 올려주세요)") +
      '<h3 style="margin:18px 0 6px">2. 동의서·서약서</h3><div id="docsText">' + docsText() + '</div>' +
      '<div class="field"><label>서명 <button type="button" id="signClear" class="btn" style="padding:2px 10px;margin-left:6px">지우기</button></label>' +
      '<canvas id="signPad" style="width:100%;height:150px;border:1px dashed #999;border-radius:8px;background:#fff;touch-action:none"></canvas>' +
      '<p class="muted" style="margin:4px 0 0">손가락(또는 마우스)으로 서명해 주세요. 이력서·동의서·서약서에 같은 서명이 들어가요.</p></div>' +
      '<h3 style="margin:18px 0 6px">3. 사본 파일 올리기 (있는 것만)</h3>' +
      '<p class="muted">파일 하나당 ' + MAX_FILE_MB + 'MB까지 올릴 수 있어요.</p>' +
      DOC_TYPES.map(([id, label, type]) => { const have = ((S.saved && S.saved.uploaded) || []).filter((x, i, a) => x.type === type && a.findIndex(y => y.type === x.type && y.name === x.name) === i);
        return '<div class="field"><label for="f-' + id + '">' + e(label) + '</label><input type="file" id="f-' + id + '" accept=".pdf,.jpg,.jpeg,.png,.heic">' +
          (have.length ? '<p class="muted" style="margin:4px 0 0">✓ 이미 올린 파일: ' + have.map(x => e(x.name)).join(", ") + (type === "자격증" ? ' (그대로 두면 유지돼요. 새 파일을 고르면 추가로 저장돼요)' : ' (그대로 두면 유지돼요. 새 파일을 고르면 이전 파일을 대신해요)') + '</p>' : '') + '</div>'; }).join("") +
      '<p class="err" id="f-err"></p>' +
      '<button class="btn btn-primary btn-block" id="f-submit">제출하기</button>' +
      '</div>' + contacts();
  }

  function doneScreen() {
    return '<div class="sec-intro"><p class="eyebrow">서류 제출</p><h2>제출됐어요</h2>' +
      '<p class="muted">확인해 주셔서 고마워요. 추가로 필요한 서류가 있으면 담당자가 따로 연락드릴게요.</p>' +
      '<button class="btn btn-block" id="f-edit" style="margin-top:12px">내용 수정해서 다시 제출하기</button>' +
      '<p class="muted" style="margin-top:6px">잘못 적은 곳이 있으면 방금 쓴 내용을 불러와 고칠 수 있어요. 다시 제출하면 이전 PDF는 휴지통으로 옮겨져요.</p></div>' + contacts();
  }

  function render() {
    app.innerHTML = S.screen === "loading" ? '<div class="sec-intro"><h2>불러오는 중이에요</h2></div>'
      : S.screen === "invalid" ? invalidScreen()
      : S.screen === "done" ? doneScreen()
      : formScreen();
    const btn = document.getElementById("f-submit");
    const ed = document.getElementById("f-edit");
    if (ed) ed.addEventListener("click", () => { S.screen = "form"; render(); window.scrollTo(0, 0); });
    if (btn) { btn.addEventListener("click", submit); initForm(); if (S.saved) prefill(S.saved.resume || {}); }
  }
  function prefill(rs) {
    const set = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
    set("f-birth", rs.birth); set("f-email", rs.email); set("f-addr", rs.addr); set("f-profile", rs.profile);
    ["edu", "career", "cert"].forEach(g => {
      const list = rs[g] || [], box = document.getElementById("rows-" + g);
      for (let i = 1; i < list.length; i++) box.insertAdjacentHTML("beforeend", rowHtml(g));
      [...box.querySelectorAll(".rrow")].forEach((r, i) => {
        const x = list[i]; if (!x) return;
        const put = (c, v) => { const el = r.querySelector(c); if (el && v) el.value = v; };
        if (g === "career") { put(".sy", x.sy); put(".sm", x.sm); put(".ey", x.ey); put(".em", x.em); put(".rc", x.c); return; }
        put(".ry", x.y); put(".rm", x.m); put(".rc", x.c);
        if (g === "cert") { put(".rn", x.n); return; }
        const m = /^기타\((.*)\)$/.exec(x.n || "");
        if (m || x.n === "기타") { r.querySelector(".rs").value = "기타"; const o = r.querySelector(".ro"); o.style.display = ""; o.value = m ? m[1] : ""; } else put(".rs", x.n);
      });
    });
  }

  const errBox = m => { const x = document.getElementById("f-err"); if (!x) return; if (Array.isArray(m)) x.innerHTML = m.join("<br>"); else x.textContent = m || ""; };
  const ERR_KO = { missing_fields: "필수 입력이 비어 있어요", missing_agree: "동의·서약 체크가 빠졌어요", bad_image: "사진·서명 형식이 올바르지 않아요", missing_photo: "증명사진이 없어요", missing_sign: "서명이 없어요", bad_biz: "사업 정보가 올바르지 않아요", not_found: "링크가 유효하지 않아요", missing_token: "링크가 유효하지 않아요", busy: "서버가 바빠요. 잠시 뒤 다시 눌러주세요", no_files: "파일이 비어 있어요", bad_file_type: "PDF·JPG·PNG·HEIC 파일만 올릴 수 있어요", file_too_big: "파일이 너무 커요(15MB까지)" };
  const whyOf = err => err && err.name === "AbortError" ? "시간이 초과됐어요(1분)" : err && ERR_KO[err.message] ? ERR_KO[err.message] : err && /Failed to fetch|NetworkError|Load failed/i.test(err.message || "") ? "인터넷 연결 또는 서버 응답 오류" : (err && err.message) || "알 수 없는 오류";
  const mark = el => { if (el) { el.setAttribute("data-bad", "1"); el.style.outline = "2px solid #d33"; el.style.outlineOffset = "2px"; } };
  const clearMarks = () => document.querySelectorAll("[data-bad]").forEach(el => { el.removeAttribute("data-bad"); el.style.outline = ""; el.style.outlineOffset = ""; });
  const fileKey = x => x.type + "|" + x.file.name + "|" + x.file.size;
  const sentFiles = new Set();
  let signPad, signed = false;
  function resetSign() {
    const r = window.devicePixelRatio || 1;
    signPad.width = Math.round(signPad.clientWidth * r); signPad.height = Math.round(signPad.clientHeight * r);
    const c = signPad.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, signPad.width, signPad.height);
    c.lineWidth = 2.5 * r; c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = "#000"; signed = false;
  }
  // 서명 주변 여백을 자르고 흰 바탕을 투명하게 해서 문서의 서명란에 알맞게 들어가요(위드워킹 서명패드와 같은 방식)
  function signData() {
    const w = signPad.width, h = signPad.height, d = signPad.getContext("2d").getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (x1 < 0) return "";
    x0 = Math.max(0, x0 - 10); y0 = Math.max(0, y0 - 10); x1 = Math.min(w - 1, x1 + 10); y1 = Math.min(h - 1, y1 + 10);
    const out = document.createElement("canvas"); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
    const oc = out.getContext("2d"); oc.fillStyle = "#fff"; oc.fillRect(0, 0, out.width, out.height); oc.drawImage(signPad, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    const id = oc.getImageData(0, 0, out.width, out.height), px = id.data;
    for (let i = 0; i < px.length; i += 4) { const a = 255 - Math.min(px[i], px[i + 1], px[i + 2]); px[i] = px[i + 1] = px[i + 2] = 0; px[i + 3] = a; }
    oc.putImageData(id, 0, 0); return out.toDataURL("image/png");
  }
  function photoData(file) {
    return new Promise((resolve, reject) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { const k = Math.min(1, 500 / Math.max(img.width, img.height)), c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); resolve(c.toDataURL("image/jpeg", 0.8)); };
      img.onerror = () => reject(new Error("photo_fail"));
      img.src = url;
    });
  }
  function initForm() {
    signPad = document.getElementById("signPad"); resetSign();
    let drawing = false;
    const pos = ev => { const b = signPad.getBoundingClientRect(), r = signPad.width / b.width; return [(ev.clientX - b.left) * r, (ev.clientY - b.top) * r]; };
    signPad.addEventListener("pointerdown", ev => { if (!signed && signPad.width !== Math.round(signPad.clientWidth * (window.devicePixelRatio || 1))) resetSign(); drawing = true; signPad.setPointerCapture(ev.pointerId); const c = signPad.getContext("2d"); c.beginPath(); c.moveTo(...pos(ev)); });
    signPad.addEventListener("pointermove", ev => { if (!drawing) return; const c = signPad.getContext("2d"); c.lineTo(...pos(ev)); c.stroke(); signed = true; });
    ["pointerup", "pointercancel"].forEach(t => signPad.addEventListener(t, () => { drawing = false; }));
    document.getElementById("signClear").onclick = resetSign;
    document.querySelectorAll(".biz-ck").forEach(c => c.addEventListener("change", () => {
      S.bizs = [...document.querySelectorAll(".biz-ck:checked")].map(x => x.value);
      document.querySelectorAll(".bizDocs").forEach(d => { d.style.display = S.bizs.indexOf(d.dataset.k) >= 0 ? "" : "none"; });
      document.getElementById("noBiz").style.display = S.bizs.length ? "none" : "";
    }));
    document.querySelectorAll("[data-add]").forEach(b => b.addEventListener("click", () => { document.getElementById("rows-" + b.dataset.add).insertAdjacentHTML("beforeend", rowHtml(b.dataset.add)); }));
    document.getElementById("rows-edu").addEventListener("change", ev => { if (ev.target.classList.contains("rs")) { const o = ev.target.parentNode.querySelector(".ro"); o.style.display = ev.target.value === "기타" ? "" : "none"; } });
  }
  const val = (r, c) => (r.querySelector(c) ? r.querySelector(c).value.trim() : "");
  const rowsOf = g => [...document.querySelectorAll('#rows-' + g + ' .rrow')].map(r => g === "career"
    ? { sy: val(r, ".sy"), sm: val(r, ".sm"), ey: val(r, ".ey"), em: val(r, ".em"), c: val(r, ".rc") }
    : { y: val(r, ".ry"), m: val(r, ".rm"), c: val(r, ".rc"), n: g === "edu" ? (val(r, ".rs") === "기타" ? (val(r, ".ro") ? "기타(" + val(r, ".ro") + ")" : "기타") : val(r, ".rs")) : val(r, ".rn") })
    .filter(x => Object.values(x).some(Boolean));

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1] || "");
      r.onerror = () => reject(new Error("read_fail"));
      r.readAsDataURL(file);
    });
  }

  async function submit() {
    const v = id => (document.getElementById(id).value || "").trim();
    clearMarks();
    const problems = [];   // [{el, msg}] — 빠진 것을 한 번에 모두 알려줘요
    const need = (ok, el, msg) => { if (!ok) problems.push({ el, msg }); };
    const photoFile = document.getElementById("f-photo").files[0];
    need(S.bizs.length > 0, document.querySelector(".biz-ck").closest(".field"), "참여하는 사업을 골라주세요");
    need(photoFile || (S.saved && S.saved.hasPhoto), document.getElementById("f-photo"), "증명사진을 올려주세요");
    [["f-birth", "생년월일"], ["f-email", "이메일"], ["f-addr", "주소"], ["f-profile", "프로필"]].forEach(([id, lab]) => need(v(id), document.getElementById(id), lab + "을(를) 적어주세요"));
    const agree = {};
    for (const k of S.bizs) {
      const d = document.querySelector('.bizDocs[data-k="' + k + '"]'), lab = S.forms[k].label.replace(/\(.*\)$/, "");
      const po = (d.querySelector('input[type="radio"]:checked') || {}).value || "";
      need(d.querySelector(".ag-privacy").checked, d.querySelector(".ag-privacy").parentNode, lab + ": 개인정보 수집·이용 동의 체크");
      need(po, d.querySelectorAll(".field")[1], lab + ": 초상권 동의/미동의 선택");
      need(d.querySelector(".ag-pledge").checked, d.querySelector(".ag-pledge").parentNode, lab + ": 서약서 체크");
      agree[k] = { privacy: true, portrait: po, pledge: true };
    }
    const sign = signed ? signData() : "";
    need(sign, signPad, "서명");
    const picked = DOC_TYPES.map(([id, label, type]) => ({ label, type, file: document.getElementById("f-" + id).files[0], el: document.getElementById("f-" + id) })).filter(x => x.file);
    picked.forEach(x => need(x.file.size <= MAX_FILE_MB * 1024 * 1024, x.el, x.label + " 파일이 " + MAX_FILE_MB + "MB를 넘어요(더 작은 파일로)"));
    if (problems.length) {
      problems.forEach(p => mark(p.el));
      errBox(["<b>아래 항목을 확인해 주세요 (빨간 테두리로 표시했어요)</b>"].concat(problems.map(p => "• " + e(p.msg))));
      const first = problems.find(p => p.el); if (first) first.el.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const btn = document.getElementById("f-submit"); btn.disabled = true; btn.textContent = "만드는 중… (사업별로 동시에 만들어요, 잠시만 기다려 주세요)"; errBox("");
    let photo = "";
    if (photoFile) {
      try { photo = await photoData(photoFile); }
      catch (err) { btn.disabled = false; btn.textContent = "제출하기"; mark(document.getElementById("f-photo")); return errBox("증명사진을 읽지 못했어요. JPG나 PNG 사진으로 다시 올려주세요."); }
    }
    const resume = { birth: v("f-birth"), email: v("f-email"), addr: v("f-addr"), profile: v("f-profile"), edu: rowsOf("edu"), career: rowsOf("career"), cert: rowsOf("cert") };
    const tasks = [];   // {label, run, file?}
    S.bizs.forEach((k, i) => tasks.push({ label: S.forms[k].label.replace(/\(.*\)$/, "") + " 서류 만들기", run: () => api({ action: "signDocs", token: TOKEN, bizs: [k], allBizs: S.bizs, agree: { [k]: agree[k] }, photo, savePhoto: i === 0, sign, resume }).then(r => { if (!r.ok) throw new Error(r.error || "fail"); }) }));
    // 사본 파일은 하나씩 따로 올려서 어느 파일이 안 됐는지 알 수 있고, 한 번 올라간 파일은 다시 누를 때 건너뛰어요
    picked.filter(x => !sentFiles.has(fileKey(x))).forEach(x => tasks.push({ label: x.label + " 파일 올리기(" + x.file.name + ")", file: x,
      run: async () => { const u = await api({ action: "uploadDocs", token: TOKEN, files: [{ type: x.type, name: x.file.name, mime: x.file.type, data: await fileToBase64(x.file) }] }); if (!u.ok) throw new Error(u.error || "fail"); sentFiles.add(fileKey(x)); } }));
    const results = await Promise.allSettled(tasks.map(t => t.run()));
    const fails = results.map((r, i) => r.status === "rejected" ? { t: tasks[i], err: r.reason } : null).filter(Boolean);
    if (!fails.length) {
      const up = ((S.saved && S.saved.uploaded) || []).concat(picked.map(x => ({ type: x.type, name: x.file.name })));
      S.saved = { resume, bizs: S.bizs, hasPhoto: true, uploaded: up }; S.screen = "done"; render(); return;   // 방금 낸 내용을 "수정하기"에서 바로 불러와요
    }
    btn.disabled = false; btn.textContent = "다시 제출하기";
    fails.forEach(f => { if (f.t.file) mark(f.t.file.el); });
    errBox(["<b>제출하지 못한 항목이 있어요</b>"].concat(fails.map(f => "• " + e(f.t.label) + " — " + e(whyOf(f.err))))
      .concat(['<span class="muted">나머지 ' + (tasks.length - fails.length) + '건은 처리됐어요. 다시 누르면 실패한 파일만 다시 올리고, 서류는 새로 만들어요(이전 PDF는 휴지통으로).</span>']));
  }

  async function init() {
    if (!TOKEN) { S.screen = "invalid"; render(); return; }
    try {
      const res = await fetch(API_URL + "?token=" + encodeURIComponent(TOKEN));
      const json = await res.json();
      if (!json.ok) throw new Error("invalid");
      S.name = json.name; S.saved = json.saved || null; S.bizs = (json.saved && json.saved.bizs && json.saved.bizs.length) ? json.saved.bizs.filter(k => (json.forms || {})[k]) : (json.biz ? [json.biz] : []); S.forms = json.forms || {}; S.screen = "form"; render();
    } catch (err) {
      S.screen = "invalid"; render();
    }
  }

  render();
  init();
})();
