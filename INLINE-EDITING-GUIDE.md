# 홈페이지에서 직접 편집하기

## 연결 상태

2026년 11월 29일 실제 홈페이지 연결과 GitHub 로그인, 글 저장·삭제, 사진 업로드, 충돌 거부, 이전 버전 복원, 로그아웃 검증을 완료했습니다. 홈페이지 아래 **관리자 로그인**을 누르면 홈페이지 화면 위에서 편집할 수 있습니다. 아래 최초 연결 절차는 향후 재설치할 때 참고하는 내용입니다.

편집 서버는 `https://justdobruce-editor.star200057.workers.dev`이며 Cloudflare Workers Free에서 운영합니다. GitHub App은 `justdobruce-inline-editor`이고, `justdobruce.github.io` 저장소 하나에만 설치되어 있습니다. `editor-config.json`의 `workerOrigin`이 비어 있으면 연결되지 않은 상태입니다.

기존 홈페이지 주소와 Pages CMS는 유지됩니다. 콘텐츠의 기준 파일은 `site.json`이고, 업로드 경로는 `uploads/`입니다. 디자인은 `cms.js`와 CSS로 관리합니다.

## 최초 연결 (한 번)

1. Cloudflare에서 무료 계정을 만들고 이메일 인증을 완료합니다. 결제수단을 등록하지 않습니다.
2. Workers & Pages에서 Workers **Free**를 유지하고 `justdobruce-editor` Worker를 만듭니다. `editor-server/worker.mjs`를 배포합니다. KV, D1, R2나 데이터베이스는 필요하지 않습니다. Worker의 `https://…workers.dev` 주소를 기록합니다.
3. GitHub Settings → Developer settings → GitHub Apps → New GitHub App에서 본인용 앱을 등록합니다. 이름은 중복되지 않는 `justdobruce-inline-editor` 등을 사용합니다. Homepage URL은 `https://justdobruce.github.io`, Callback URL은 Worker 주소 뒤에 `/auth/callback`을 붙입니다. Webhook은 비활성화하고 Repository permissions에서 Contents만 Read and write로 설정합니다. Metadata read는 자동 포함됩니다. 다른 저장소·조직·사용자 관리 권한은 요청하지 않습니다. 본인 계정에만 설치 가능하도록 설정합니다.
4. 앱을 본인 계정에 설치할 때 **Only select repositories**에서 `justdobruce.github.io`만 선택합니다. 앱 설치·권한 승인 단계는 소유자가 직접 확인합니다.
5. 앱의 Client ID를 Cloudflare Worker Settings → Variables and Secrets의 `GITHUB_CLIENT_ID`로 설정합니다. Client ID는 공개 식별자입니다. 소유자가 직접 새 Client secret을 생성해 `GITHUB_CLIENT_SECRET` 이름으로 입력하고 **Secret**을 켭니다. 비밀값을 GitHub 파일이나 채팅에 붙여 넣지 마세요.
6. 비밀값을 설정한 뒤 Worker를 다시 배포합니다. 세션 암호화 키는 서버에서만 Client secret으로부터 용도를 분리해 파생하며 비밀값을 공개하지 않습니다. 키 교체는 기존 세션도 무효화합니다. 별도 키를 원하는 경우에만 암호학적으로 무작위인 32바이트 Base64 값을 선택사항인 `SESSION_KEY` Secret으로 설정할 수 있습니다. 비밀키 생성·입력·교체는 소유자가 직접 진행합니다.
7. `editor-config.json`의 `workerOrigin`에는 Worker의 HTTPS 원점 주소만 입력합니다. `/auth` 등의 경로는 넣지 않습니다. 이 주소는 공개되어도 되는 값입니다.
8. 정적 파일 변경을 GitHub main에 반영합니다. 기존 GitHub Pages 설정 `main / (root)`가 자동 배포합니다.
9. 홈페이지의 관리자 로그인을 눌러 본인 계정으로 로그인합니다. 처음 인증 후 연결되지 않으면 홈페이지로 돌아와 관리자 로그인을 한 번 더 누르세요. 브라우저가 OAuth 이동 중 팝업 연결을 끊은 경우에도 이 방법으로 다시 연결됩니다. 팝업을 허용해야 합니다.
10. 실제 로그인, 글 작성·취소·게시, CMS와 동시 수정 시 충돌 거부, 로그아웃 후 게시 거부를 확인한 뒤 설치를 완료합니다. 자동 테스트만으로 실계정 연결이 검증된 것은 아닙니다.

## 일상적인 수정

1. 홈페이지 아래의 **관리자 로그인**을 누릅니다. 본인 GitHub 계정과 저장소의 실제 관리자/쓰기 권한이 모두 확인되어야 편집할 수 있습니다.
2. `Explorations` 같은 메뉴나 페이지 제목 옆의 **수정**을 누르면 바로 옆에 입력란이 열립니다. **적용**은 초안에만 반영하고, **게시하기**가 실제 GitHub 저장입니다.
3. `Physical AI` 페이지에서 **새 글 쓰기**를 누르면 해당 페이지의 하위 글로 등록할 수 있습니다. 제목과 본문을 쓰고 적용한 뒤 사진·소제목·동영상·버튼·구분선 블록을 추가할 수 있습니다.
4. 사진은 이미지 블록에서 업로드합니다. PDF는 프로필·링크의 CV에서 교체합니다. 파일당 3 MB, 게시 한 번에 최대 10개/총 8 MB입니다. SVG/HTML 업로드는 허용하지 않습니다. 동영상은 YouTube, Vimeo, MP4 링크로 삽입합니다. 큰 영상 파일의 직접 업로드는 지원하지 않습니다.
5. 블록의 **위로/아래로**, **삭제**로 순서를 바꾸거나 지웁니다. 페이지 설정에서는 소속 카테고리·상위 페이지·표시 순서·공개 여부를 바꿉니다. 하위 글이나 연결 버튼이 있는 페이지는 먼저 해당 연결을 정리해야 삭제할 수 있습니다.
6. 영어·한국어·일본어를 전환해 각 언어를 개별 수정합니다. 자동 번역 API는 사용하지 않습니다. 영어만 수정하면 다른 언어가 자동 번역되는 기능은 없습니다.
7. **미리보기**로 편집 도구를 숨긴 화면을 확인합니다. **취소**는 마지막으로 불러오거나 게시한 상태로 되돌립니다. 게시하지 않은 초안은 브라우저 메모리에 있으므로 새로고침·탭 닫기 전에 게시하거나 **초안 내보내기**로 보관합니다. 로그인은 새로고침 후 다시 연결해야 합니다.
8. **게시하기**를 누르면 콘텐츠와 새 파일이 같은 Git 커밋에 저장되고 GitHub Pages가 자동 배포합니다. GitHub 저장 직후에도 다른 기기의 공개 사이트 반영까지 몇 분 걸릴 수 있습니다.

## 키워드 목록

Sports 아래 Football, F1, Golf처럼 하위 페이지가 있는 경우 버튼 제목이 소개 키워드의 기준입니다. 자식 페이지의 제목과 표시 순서를 수정하세요. 자동 생성되는 소개 문구를 따로 바꿔도 버튼 목록이 우선합니다.

## 충돌과 복원

- 로그인할 때 배포된 파일 대신 GitHub main의 최신 콘텐츠와 커밋을 불러옵니다.
- Pages CMS나 다른 기기에서 먼저 저장했다면 게시를 거부합니다. 자동으로 병합하거나 덮어쓰지 않습니다.
- 충돌 시 **초안 내보내기**로 변경 내용을 보관한 뒤 **최신 내용 불러오기**를 누르고 다시 편집합니다. 내보낸 파일을 자동 병합하는 기능은 없습니다.
- **이전 버전**에서 커밋을 선택해 초안으로 불러오고 미리보기 후 게시하면 복원됩니다. 현재 버전을 삭제하거나 Git 기록을 강제로 되돌리지 않습니다.
- Pages CMS와 동시에 같은 문서를 편집하지 않는 것을 권장합니다. 인라인 편집기의 충돌 검사는 인라인 게시 경로에 적용됩니다. 외부 도구의 자체 저장 동작까지 대신 보장하지 않습니다.
- 삭제한 사진은 글에서 제거되지만 과거 Git 기록에는 남습니다. 공개 저장소의 초안·파일·변경 이력은 비공개 보관 장소가 아닙니다.

## 보안과 비용

실제 저장 요청마다 GitHub 계정의 숫자 ID와 해당 저장소 관리자/쓰기 권한을 서버에서 확인합니다. 인증 세션은 암호화하며 홈페이지에서는 메모리에만 보관하고 localStorage나 URL에 저장하지 않습니다. 로그아웃은 GitHub 토큰을 폐기합니다. 비밀키는 Worker Secrets에만 둡니다.

사이트는 GitHub Pages 무료 호스팅을 유지합니다. Worker는 Free만 사용하며 결제수단·유료 상품·유료 API·데이터베이스를 추가하지 않습니다. 무료 요청량이나 GitHub 제한에 도달하면 편집을 중단하고 오류를 표시합니다. 자동으로 유료 전환하지 않으며 기존 공개 홈페이지는 계속 정적 파일로 제공됩니다. 무료는 무제한을 의미하지 않으며 외부 서비스의 미래 정책을 영구 보장할 수 없습니다.

공식 안내: [Cloudflare Workers 무료 요금](https://developers.cloudflare.com/workers/platform/pricing/), [무료 한도](https://developers.cloudflare.com/workers/platform/limits/), [GitHub App 사용자 인증](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app).


최근 추가: [홈페이지에서 글 쓰기 안내](EDITOR-GUIDE.md). 새 시각적 편집기, 별도 브랜치 자동 임시저장, 기기 내 번역을 사용합니다. 번역에는 지원되는 데스크톱 Chrome과 언어별 최초 활성화가 필요합니다.
