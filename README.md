# vibe-coding practice

바이브 코딩으로 만든 앱을 체험하고 사고파는 데모 마켓 **deepsolve**

- 사이트: https://hangyu-jo.github.io/vibe-coding/
- 위 사이트(main 브랜치)는 아직 **브라우저 저장 방식의 데모**예요. 계정과 데이터는 각자의 브라우저에만 저장돼요.
- 서버(Express + PostgreSQL)와 연결된 버전은 아직 배포 전이라 **로컬에서 실행**해야 해요. 방법은 아래에 있어요.

## 로컬 실행 방법 (서버 버전)

### 1. 필요한 것

- Node.js **20.6 이상** (`npm run dev`가 `node --env-file` 옵션을 써요)
- PostgreSQL 접속 문자열
  - 예: Neon 프로젝트의 **개발용 브랜치**(예: `dev`). 실제 서비스용 DB와 반드시 나눠서 쓰세요.

### 2. DB 준비

DB의 SQL 실행 도구(예: Neon의 SQL Editor, `psql`)에서 아래 순서로 실행해요.

1. `server/sql/schema.sql` — 테이블 4개(`users`, `apps`, `purchases`, `sessions`)를 만들어요.
2. `server/sql/seed.sql` — 시드 사용자 3명, 앱 3개, 구매 기록 3건을 넣어요.

처음부터 다시 만들고 싶으면 `server/sql/reset.sql`을 먼저 실행한 뒤 1, 2를 다시 실행해요.

> ⚠️ `reset.sql`은 테이블을 **모두 지워요.** 개발용 DB에서만 실행하고, 실제 서비스용 DB에서는 절대 실행하지 마세요.

### 3. 환경 변수

`server/.env.example`을 복사해서 `server/.env`를 만들고 값을 채워요.

```
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=verify-full
ALLOWED_ORIGINS=http://localhost:5500
```

- `.env`에는 DB 비밀번호가 들어가므로 **커밋하지 않아요.** (`.gitignore`에서 이미 제외되어 있어요.)
- `ALLOWED_ORIGINS`를 비워 두면 `http://localhost:5500`만 허용해요.

### 4. 서버 실행

**`server` 폴더에서** 실행해요. `--env-file=.env`의 경로는 명령을 실행한 폴더를 기준으로 찾기 때문이에요.

```
cd server
npm install
npm run dev
```

DB에 연결되면 `http://localhost:3000`이 출력돼요. 연결에 실패하면 오류를 출력하고 종료해요.

### 5. 프론트 실행

다른 터미널에서, **저장소 최상위 폴더에서** 실행해요.

```
npx http-server . -p 5500 -c-1 -a localhost
```

Windows PowerShell에서 실행 정책 때문에 `npx`가 막히면 `npx.cmd`로 실행해요.

브라우저에서 **`http://localhost:5500`** 으로 접속해요. `http://127.0.0.1:5500`으로 열면 허용된 출처가 아니라서 CORS에서 막혀요.

### 6. 참고

- 시드 계정(`u-minji`, `u-doyun`, `u-seoyeon`)은 비밀번호가 없어서 **로그인할 수 없어요.** 새로 가입해서 사용하세요.
- 비밀번호는 지금 평문으로 저장돼요. 다음 단계에서 bcrypt 해시로 바꿀 예정이에요.
- API 명세는 `API.md`, 프론트와 서버의 연결 설계와 알려진 한계는 `APIMD.md`에 있어요.
