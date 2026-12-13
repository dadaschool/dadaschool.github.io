/* 저장 주소 — 구글 시트에 붙은 앱스 스크립트를 «웹 앱» 으로 배포한 주소 하나
   (https://script.google.com/macros/s/…/exec)
   비어 있으면 학생 화면은 «아직 준비 중» 을 보이고 제출 단추가 열리지 않는다.
   🔴 이 줄을 바꾸면 index.html·teacher.html 의 config.js?v=… 번호도 바꿀 것(배포 도구가 새긴다).
   🔴 다른 주소(학생이 링크로 넘겨받은 주소 등)로 바꾸는 길을 화면에 만들지 말 것 —
      그 주소로 학번·이름·비밀번호가 새어 나간다. */
window.MAKER_API = "https://script.google.com/macros/s/AKfycby4kSMrawjZFLiM7c3mdIsUuKYi2QM3t4YODwHqNexVecev8v8iXyanGY4k0j7_ISDdLw/exec";
