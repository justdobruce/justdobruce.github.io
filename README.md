# justdobruce

공개 개인 홈페이지: https://justdobruce.github.io/

GitHub Pages와 Cloudflare Workers Free를 사용합니다. 유료 플랜, 결제수단, 유료 API, 데이터베이스를 추가하지 않습니다. 무료 사용량 제한에 도달하면 편집을 중단하고 자동 유료 전환하지 않습니다.

## 홈페이지를 보면서 수정

1. 홈페이지 아래 **관리자 로그인**을 누릅니다.
2. 소유자 GitHub 계정으로 로그인합니다. GitHub 확인 화면이 나오면 앱 이름이 `justdobruce-inline-editor`인지 확인합니다.
3. 메뉴나 제목 옆 **수정**을 누르거나, 원하는 페이지에서 **새 글 쓰기**를 누릅니다.
4. 제목·문단·사진·동영상·버튼·구분선 블록을 추가하고 순서를 정합니다.
5. 영어·한국어·일본어를 각각 편집하고 **미리보기**로 확인합니다.
6. **게시하기**를 누르면 실제 GitHub에 저장되고 GitHub Pages가 자동 배포합니다. 공개 사이트 반영에는 몇 분 걸릴 수 있습니다.

**적용**은 메모리의 초안에 반영하고 **게시하기**가 실제 저장입니다. 새로고침 전에 게시하거나 **초안 내보내기**로 보관하세요. 새로고침하면 관리자 로그인을 다시 연결해야 합니다.

자세한 방법: [INLINE-EDITING-GUIDE.md](INLINE-EDITING-GUIDE.md).

## Pages CMS도 사용 가능

[Pages CMS 관리 화면](https://app.pagescms.org/justdobruce/justdobruce.github.io/main/file/site)에서도 같은 콘텐츠를 수정할 수 있습니다. 두 편집기를 동시에 사용하지 않는 것을 권장합니다. 인라인 편집기는 저장 전 GitHub 최신 커밋을 확인하고 다른 변경이 있으면 덮어쓰지 않습니다.

## 콘텐츠와 코드

- `site.json`: 프로필, 소셜 링크, CV 경로, 카테고리, 모든 페이지, 언어별 블록의 기준 데이터.
- `.pages.yml`: Pages CMS 편집 화면 설정.
- `cms.js`, `styles.css`: 공개 사이트와 인라인 미리보기의 공통 화면.
- `inline-editor.js`, `inline-editor.css`, `editor-core.js`: 홈페이지 위의 편집 기능.
- `editor-config.json`: 공개 가능한 Worker 주소. 인증정보를 넣지 않습니다.
- `editor-server/worker.mjs`: 소유자 GitHub 인증, 권한 검사, 충돌 방지 Git 저장.
- `uploads/`: CMS와 인라인 편집기로 업로드한 파일.
- `CMS-BACKUP.json`: 이전 콘텐츠 백업. Git 변경 이력에서도 복원할 수 있습니다.
- `AGENTS.md`: 무료 운영과 보안, CMS 호환성, 향후 코드 변경 원칙.

`content.js`와 `app.js`는 이전 구현의 파일입니다. 현재 콘텐츠를 바꾸려면 `site.json`을 수정합니다. 실제 GitHub 비밀키는 Cloudflare의 Secret에만 저장하며 공개 파일·로그·채팅에 넣지 않습니다.

## 배포와 검증

GitHub Settings → Pages → Deploy from a branch → `main` → `/(root)`. HTTPS를 유지하고 저장소를 Public으로 둡니다. 내용 수정 시 저장소 공개 범위를 바꿀 필요가 없습니다.

Worker는 별도로 배포합니다. 서버 코드를 바꾼 뒤에는 Cloudflare에도 같은 버전을 배포해야 합니다. GitHub의 Worker 소스 수정만으로 Cloudflare 서버가 자동 배포되는 구성은 아닙니다. 일상적인 글·사진 수정은 홈페이지의 게시하기로 자동 반영됩니다.

서버·콘텐츠 로직 검사는 Node.js로 `node editor-server/worker.test.mjs`를 실행합니다. 이전 `cms-check.mjs`는 구형 콘텐츠 구조를 기준으로 하므로 현재 검증용으로 사용하지 않습니다.


최근 추가: [홈페이지에서 글 쓰기 안내](EDITOR-GUIDE.md). 새 시각적 편집기, 별도 브랜치 자동 임시저장, 기기 내 번역을 사용합니다. 번역에는 지원되는 데스크톱 Chrome과 언어별 최초 활성화가 필요합니다.
