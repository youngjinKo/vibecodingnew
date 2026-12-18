# DemoBoard

Next.js (App Router) + TypeScript + shadcn/ui 로 만든 게시판 데모입니다.

## 기능

- **회원가입 / 로그인**: 아이디 + 비밀번호 (bcrypt 해시 저장, JWT 세션 쿠키)
- **카카오 로그인**: OAuth 2.0 (최초 로그인 시 자동 가입)
- **게시판**: 글 목록(검색·페이지네이션), 상세(조회수), 작성 / 수정 / 삭제 (작성자만)
- **댓글**: 작성 / 삭제 (작성자만)
- **DB**: [Neon](https://neon.tech) PostgreSQL (`@neondatabase/serverless`, 테이블은 첫 요청 때 자동 생성)

## 실행

Node.js 20 이상이 필요합니다. `.env.local` 에 Neon 접속 문자열(`DATABASE_URL`)을 넣어야 합니다.

```bash
npm install
cp .env.example .env.local   # 값 채우기
npm run dev
```

http://localhost:3000 접속

## 카카오 로그인 설정

1. https://developers.kakao.com 에서 애플리케이션 추가
2. **앱 키 > REST API 키** → `.env.local` 의 `KAKAO_CLIENT_ID`
3. **카카오 로그인** 활성화 ON, **Redirect URI** 에 `http://localhost:3000/api/auth/kakao/callback` 등록
4. **플랫폼 > Web** 에 사이트 도메인 `http://localhost:3000` 등록
5. **동의항목**에서 `닉네임(profile_nickname)` 설정
6. (선택) **보안 > Client Secret** 을 사용하면 `KAKAO_CLIENT_SECRET` 입력
7. 개발 서버 재시작

## 구조

```
src/
  app/
    posts/                 목록, new, [id], [id]/edit
    login/, signup/        로그인 / 회원가입
    api/auth/kakao/        카카오 OAuth 시작 / callback
  components/              화면 컴포넌트 (ui/ 는 shadcn)
  lib/
    db.ts                  PostgreSQL(Neon) 스키마 & 쿼리
    session.ts             JWT 세션 쿠키
    actions.ts             Server Actions (인증, 게시글, 댓글)
    kakao.ts               카카오 설정
```
