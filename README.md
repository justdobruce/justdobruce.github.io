# justdobruce

개인 홈페이지: https://justdobruce.github.io/

[홈페이지에서 글 쓰기·번역·사진 업로드·발행 안내](EDITOR-GUIDE.md)

홈페이지 아래 **관리자 로그인** → 원하는 카테고리에서 **새 글 쓰기** → 서식 버튼으로 작성 → **임시저장 / 미리보기 / 발행하기** 순서로 사용합니다. 기존 문구 옆 수정 버튼과 글 관리의 검색·이동·삭제도 사용할 수 있습니다.

임시저장은 GitHub의 editor-drafts 브랜치에 영구 저장되고, 발행은 main의 site.json을 변경합니다. 공개 저장소이므로 초안과 과거 이력도 비공개 자료 보관용이 아닙니다. 일반 방문자에게 쓰기 권한은 없습니다.

자동 번역은 지원되는 데스크톱 Chrome에서 언어별 활성화 버튼을 누른 후 실행됩니다. 유료 번역 API는 사용하지 않습니다. 수동 번역 잠금·오류 상태·재시도를 제공합니다. 모바일에서는 저장된 세 언어 열람과 글 편집이 가능하지만 기기 내 자동 번역은 지원되지 않을 수 있습니다.

Pages CMS는 같은 site.json과 .pages.yml을 계속 사용합니다. 동시 수정 충돌은 덮어쓰지 않습니다. [Pages CMS](https://app.pagescms.org/justdobruce/justdobruce.github.io/main/file/site)

GitHub Pages와 기존 Cloudflare Workers Free를 유지합니다. 별도 유료 서비스·카드 등록·자동 유료 전환은 추가하지 않습니다. 무료 한도 소진 시 저장 오류를 알립니다.

개발: cms.js는 방문자 렌더러, inline-editor.js는 인증·저장, editor-studio.js는 글 목록·시각적 편집기, translation.js는 기기 내 번역입니다. richtext 블록의 html이 정식 데이터입니다. 코드와 콘텐츠를 분리하고 AGENTS.md를 따르세요.

라이브러리 재빌드: pnpm install --frozen-lockfile 후 pnpm build. 배포되는 vendor 파일은 로컬 번들이며 종속성 라이선스는 vendor/LICENSES.txt에 있습니다. 저장소에는 인증정보를 넣지 않습니다. Worker 소스 변경은 기존 Cloudflare Worker에도 별도 배포해야 합니다.
