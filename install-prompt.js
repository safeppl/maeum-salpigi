// 2026-12-14: 홈 화면 추가를 버튼 하나로 — 안드로이드/PC(Chrome·Edge)는 누르면 바로 설치 창이 뜨고,
// 아이폰(Safari)은 Apple이 자동 설치를 막아놔서 짧은 안내만 보여줘요. 이미 설치된 상태면 버튼을 안 보여줘요.
(function () {
  var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  // 2026-12-14: 카카오톡 인앱 브라우저는 실제 크롬이 아니라서 설치 기능(beforeinstallprompt)이 아예 안 뜨고 PC 화면처럼 보일 수 있어요.
  var isKakao = /kakaotalk/i.test(navigator.userAgent);
  var isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  if (isStandalone) return;

  var deferredPrompt = null;
  var btn = document.createElement('button');
  btn.textContent = '📲 홈 화면에 추가';
  // 설치 가능 여부(beforeinstallprompt)를 기다리지 않고 항상 보여줘요 — 안 떠도 누르면 수동 안내가 나와요.
  btn.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:9999;padding:10px 16px;border-radius:999px;border:0;' +
    'background:#2C6765;color:#fff;font:inherit;font-weight:700;font-size:13px;box-shadow:0 2px 10px rgba(0,0,0,.3);cursor:pointer;';
  document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(btn); });

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    btn.style.display = 'block';
  });

  btn.addEventListener('click', function () {
    if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; return; }
    showGuide();
  });

  window.addEventListener('appinstalled', function () { btn.style.display = 'none'; });

  function showGuide() {
    var box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:10000;display:flex;align-items:center;justify-content:center;padding:20px';
    box.innerHTML = '<div style="background:#fff;border-radius:16px;padding:24px;max-width:320px;text-align:center;font-family:inherit;color:#222">' +
      (isKakao
        ? '<p style="font-size:16px;font-weight:700;margin:0 0 12px">카카오톡 안에서는 설치가 안 돼요</p>' +
          '<p style="font-size:14px;line-height:1.7">오른쪽 위 <b>⋮</b>(또는 ···) 메뉴 → <b>"다른 브라우저로 열기"</b> 선택 → <b>크롬(Chrome)</b> 선택<br><br>크롬으로 열린 뒤 이 버튼을 다시 눌러주세요.</p>'
        : isIOS
        ? '<p style="font-size:16px;font-weight:700;margin:0 0 12px">아이폰에 추가하기</p>' +
          '<p style="font-size:14px;line-height:1.7">① 아래 공유 버튼( ⬆️ 네모 아이콘) 탭<br>② "홈 화면에 추가" 선택</p>'
        : '<p style="font-size:16px;font-weight:700;margin:0 0 12px">홈 화면에 추가하기</p>' +
          '<p style="font-size:14px;line-height:1.7">브라우저 메뉴(⋮)에서<br>"홈 화면에 추가" 또는 "앱 설치"를 눌러주세요<br><br>안 보이면 주소창의 링크를 길게 눌러 복사한 뒤, 크롬 앱을 먼저 열어 주소창에 붙여넣어 다시 열어보세요.</p>') +
      '<button id="installGuideClose" style="margin-top:16px;padding:8px 20px;border:0;border-radius:8px;background:#2C6765;color:#fff;font:inherit;font-weight:700">닫기</button></div>';
    document.body.appendChild(box);
    box.querySelector('#installGuideClose').onclick = function () { box.remove(); };
    box.addEventListener('click', function (e) { if (e.target === box) box.remove(); });
  }
})();
