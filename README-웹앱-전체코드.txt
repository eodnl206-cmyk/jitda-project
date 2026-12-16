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

Firebase 배포 방법
1. Firebase Console에서 프로젝트를 만들고 결제 요금제를 Blaze로 연결합니다. Cloud Functions 배포에 결제 계정이 필요합니다.
2. 컴퓨터에 Node.js 22 이상을 설치합니다.
3. 터미널에서 `npm install -g firebase-tools`를 실행하고 `firebase login`으로 로그인합니다.
4. 프로젝트 폴더에서 `firebase use --add`를 실행해 Firebase 프로젝트를 연결합니다.
5. 비밀 키를 각자 입력해 Firebase Secret Manager에 저장합니다:
   - `firebase functions:secrets:set UPSTAGE_API_KEY`
   - `firebase functions:secrets:set KAKAO_REST_API_KEY`
   터미널에서 키 입력을 요청하면 그때 붙여넣습니다. 키를 코드나 GitHub에 저장하지 마세요.
6. 프로젝트 폴더에서 `npm run build:firebase`를 실행해 Hosting 파일과 Functions 서버 파일을 준비합니다.
7. `firebase deploy`를 실행합니다.
8. Firebase가 알려주는 Hosting 주소를 열고, 교사용 설정에서 Apps Script 배포 ID와 넘기기 비밀번호를 넣어 학생용 링크를 새로 만듭니다.

Firebase Hosting은 웹 화면을 계속 제공하고, API는 Cloud Functions가 처리합니다. API 함수는 `minInstances: 1`로 설정해 대기 인스턴스 하나를 유지하도록 했습니다. 이 설정은 Blaze 요금이 발생할 수 있으며, 클라우드 서버는 점검이나 배포 때 재시작될 수 있으므로 절대적인 무중단을 보장하지는 않습니다.

보안 안내
- 비밀 키가 들어갈 수 있는 .env 파일은 이 묶음에 포함하지 않았습니다.
- UPSTAGE_API_KEY와 KAKAO_REST_API_KEY는 실행 환경의 비밀 환경변수로 설정합니다.
- Apps Script의 Code.gs 전체 내용을 Apps Script 편집기에 붙여넣고 웹 앱으로 배포합니다.
- 학생 제출 자료는 학생 번호(1~50)를 행 번호로 사용해 하나의 스프레드시트에 기록됩니다.
