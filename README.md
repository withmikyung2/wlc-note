# 아하소풍 엔딩노트 WLC 2급 실습판

이 폴더는 기존 `withmikyung2.github.io` 홈페이지와 분리해서 배포하기 위한 독립 사이트 소스임.

## 구성

- `index.html`: 강의 배포용 독립 소개 사이트
- `workbook-ending-note-wlc2.md`: 수강생용 작성 워크북 초안
- `content/ending-note-wlc2-plan.md`: 콘텐츠 구조 기획 문서
- `domain-setup-note-salmitta.md`: 최종 도메인 연결 안내
- `assets/qr-wlc-note-current.png`: 현재 주소 QR코드
- `korean-together/`: 해외 거주 청년 대상 온라인 한국어 수업 사이트 (과정 소개 + 신청 중심) (서버 + 관리자 화면, 자세한 내용은 `korean-together/README.md`)
- `korean/index.html`: 위 사이트의 정적 미리보기로 이동하는 주소

## 배포 주소

지금 바로 쓰는 주소:

`https://withmikyung2.github.io/wlc-note/`

강의 배포용 최종 주소:

`https://note.salmitta.net/`

최종 주소는 도메인 관리 화면에서 다음 DNS 설정을 마친 뒤 사용함.

- 종류: `CNAME`
- 이름: `note`
- 값: `withmikyung2.github.io`

DNS 연결 전에는 현재 주소를 사용함.

인쇄물과 수강생 안내에는 현재 주소 QR코드만 사용함.
짧은 도메인 QR코드는 DNS 연결 후 새로 생성함.

## 운영 원칙

- 기존 홈페이지 `https://withmikyung2.github.io/`는 수정하지 않음
- 강의 때 직접 링크를 열어 배포하거나 안내함
- 인쇄물과 현장 안내에는 QR코드를 함께 제공함
- 워크북, PPT, 소개 페이지를 이 독립 사이트 안에서 확장함
- 수강생 이름과 연락처는 서버로 전송하지 않고 각 기기 브라우저에만 저장함
- 강의 후에는 백업 파일 또는 메일용 원문 파일을 저장해 개인 보관을 안내함
