책 한 걸음 웹앱 전체 코드

포함 파일
- index.html: 웹 화면 구조
- style.css: 화면 스타일
- app.js: 입력, 점검, 흐름 선택, 제출 동작
- server.js: Solar, 카카오 책 검색, Apps Script 제출 연결 서버
- package.json: 서버 실행 명령
- Code.gs: Google Apps Script 스프레드시트 자동 저장 코드
- google-apps-script.js: Code.gs와 같은 Apps Script 코드 사본

실행 방법
HTML 파일(index.html)을 더블 클릭해 열면 API가 연결되지 않습니다. 서버에서 실행해야 합니다.

1. Node.js 20 이상을 설치합니다.
2. 압축을 풀고 프로젝트 폴더에서 터미널 또는 명령 프롬프트를 엽니다.
3. npm run dev 를 실행합니다.
4. 브라우저에서 http://localhost:3000 을 엽니다.

로컬 API 설정
- Solar 맞춤법/줄거리 기능은 UPSTAGE_API_KEY 환경변수가 필요합니다.
- 카카오 책 검색은 KAKAO_REST_API_KEY 환경변수가 필요합니다.
- 비밀 키를 HTML/JavaScript 코드에 적거나 다른 사람에게 공유하지 마세요.
- Apps Script 제출 주소는 교사 설정 화면에서 배포 ID를 넣어 학생용 링크를 만듭니다.
- 학생용 링크가 만들어지면 QR 코드도 자동으로 표시됩니다. QR 생성 라이브러리는 CDN에서 불러오므로 인터넷 연결이 필요합니다.

보안 안내
- 비밀 키가 들어갈 수 있는 .env 파일은 이 묶음에 포함하지 않았습니다.
- UPSTAGE_API_KEY와 KAKAO_REST_API_KEY는 실행 환경의 비밀 환경변수로 설정합니다.
- Apps Script의 Code.gs 전체 내용을 Apps Script 편집기에 붙여넣고 웹 앱으로 배포합니다.
- 학생 제출 자료는 학생 번호(1~50)를 행 번호로 사용해 하나의 스프레드시트에 기록됩니다.
