# 직접 api 명세 작성하기

## 양식

```
### 메서드 /경로
- 설명: 무엇을 하는지 한 줄
- 로그인 필요: 예 / 아니오 / 선택
- 요청 본문: (JSON 예시, 없으면 "없음")
- 성공: 상태 코드 + 응답 본문 예시
- 실패: 상태 코드 + 오류 코드 + 언제
```
```
모든 경로는 /api로 시작
본문은 JSON
세션 쿠키 인증 사용. credentials: "include"
오류 응답 모양 { "error": { "code", "message" } }
message는 사용자에게 보여도 되는 문장이고, 프론트는 code로 분기
요청 본문은 감싸지 않고 평평하게 보내고, 응답은 키로 감싼다. (예: 요청 { "appId": ... }, 응답 { "app": {...} })
요청 본문이 올바른 JSON이 아니면 400 VALIDATION_ERROR
요청이 없는 경로인 경우 404 NOT_FOUND
서버에 문제가 있는 경우 500 INTERNAL_ERROR
```


---

## 이전에 작성해둔 api 목록

| # | API | 하는 일 | 쓰는 곳 |
|---|---|---|---|
| 1 | `GET /api/apps/:id` | 앱 하나 조회 (+ `sellerName`, `purchaseCount`, `hasPurchased`) | getApp |
| 2 | `GET /api/me` | 내 정보 조회 (`password` 제외) | getCurrentUser |
| 3 | `POST /api/auth/signup` | 회원가입 + 로그인 | signUp |
| 4 | `POST /api/auth/login` | 로그인 | logIn |
| 5 | `POST /api/auth/logout` | 로그아웃 | logOut |
| 6 | `POST /api/purchases` | 앱 구매 | purchaseApp |
| 7 | `POST /api/apps` | 앱 등록 | createApp |
| 8 | `GET /api/apps` | 앱 목록 조회 (url 포함, + `sellerName`, `purchaseCount`, `description`·`tool` 제외) | fetchApps (main, mypage) |
| 9 | `GET /api/me/purchases` | 내 구매 기록 조회 (`app`, `price`, `createdAt`) | purchasedHTML |

---

## api명세

1. GET /api/apps/:id
-id에 맞는 앱을 조회한다. 로그인 하지 않아도 되지만 세션 쿠키가 있으면 hasPurchased에 반영한다.
-선택(세션쿠키가 있는 경우 hasPurchased에 반영)
-없음
-200 OK
{
  "app": {

        "id": "a-calculator",
        "name": "심플 계산기",
        "tagline": "사칙연산을 빠르게 하는 깔끔한 계산기",
        "description": "더하기, 빼기, 곱하기, 나누기를 지원하는 계산기예요.\n키보드 숫자 입력도 지원해서 빠르게 계산할 수 있어요.\nClaude Code에게 \"간단한 계산기 만들어줘\"라고 요청해서 30분 만에 만들었어요.",
        "category": "유틸리티",
        "price": 200,
        "url": "https://hangyu-jo.github.io/vibe-coding/apps/calculator/",
        "screenshot": "",
        "tool": "Claude Code",
        "sellerId": "u-minji",
        "createdAt": "2026-11-10T09:00:00.000Z",
        "sellerName": "김민지",
        "purchaseCount": 2,
        "hasPurchased": false
  }
}
sellerName: 판매자 이름
purchaseCount: 앱 판매 횟수
hasPurchased: 로그인된 사용자가 앱 구매내역이 있는 경우 true, 그렇지 않으면(로그인된 사용자가 아니거나 구매내역이 없는 경우) false
-404 APP_NOT_FOUND: id에 해당하는 앱이 존재하지 않는 경우

2. GET /api/me
-로그인한 사용자가 비밀번호를 제외한 자신의 정보를 조회한다
-예
-없음
-200 OK
{
    "user": {
  "id": "u-minji",
  "name": "김민지",
  "email": "minji@deepsolve.demo",
  "points": 1000
    }
}
-401 UNAUTHENTICATED: 세션 쿠키가 없거나, 세션이 없거나 만료된 경우

3. POST /api/auth/signup

-입력한 정보를 바탕으로 회원가입하고 로그인한다. 성공 시 세션을 만들고 세션 쿠키를 발급한다. 회원가입 시 1000P(STARTING_POINTS)를 지급한다.
-아니오
-{ "name": "홍길동", "email": "example@example.com", "password": "1234" }
name: 문자열(앞 뒤 공백 제거 후 1자 이상), 필수
email: 이메일 형식, 필수(서버에서 trim 후 소문자로 저장)
password: 문자열 4자 이상, 필수
-201 Created 본문 없음
-400 VALIDATION_ERROR: name, email, password가 형식에 맞지 않은 경우
 409 EMAIL_TAKEN: 이미 가입한 email인 경우 (message: "이미 가입된 이메일이에요.")

4. POST /api/auth/login

-입력한 정보를 바탕으로 로그인한다. 성공 시 세션을 만들고 세션 쿠키를 발급한다.
-아니오
-{ "email": "example@example.com", "password": "1234" }
email: 이메일 형식, 필수(trim, 소문자로 바꾼 뒤 비교)
password: 문자열 1자 이상, 필수
-204 No Content
-401 INVALID_CREDENTIALS: 이메일이나 비밀번호가 맞지 않는 경우 (message: "이메일 또는 비밀번호가 맞지 않아요.") (두 경우 구분하지 않음)
 400 VALIDATION_ERROR: 이메일 형식이 아니거나 password가 비어 있는 경우

5. POST /api/auth/logout

-로그아웃한다. 세션을 삭제하고 쿠키를 지운다. 이미 로그아웃되었거나 만료되었어도 성공으로 처리한다.
-아니오
-없음
-204 No Content
-실패: 없음

6. POST /api/purchases

-로그인한 사용자가 앱을 구매한다
-예
-{ "appId": "a-calculator" }
appId: 문자열, 필수
-201 Created 본문 없음
-401 UNAUTHENTICATED: 세션 쿠키가 없거나, 세션이 없거나 만료된 경우 (message: "로그인이 필요해요.")
 404 APP_NOT_FOUND: 앱을 찾을 수 없는 경우 (message: "앱을 찾을 수 없어요.")
 400 OWN_APP: 내 앱인 경우 (message: "내가 등록한 앱은 구매할 수 없어요.")
 409 ALREADY_PURCHASED: 이미 구매한 경우 (message: "이미 구매한 앱이에요.")
 400 INSUFFICIENT_POINTS: 포인트가 부족한 경우 (message: "포인트가 100P 부족해요")
 400 VALIDATION_ERROR: appId가 없거나 문자열이 아닌 경우(빈 문자열이거나 서버가 appId를 제대로 전달받지 못한 경우)

7. POST /api/apps

-로그인한 사용자가 앱을 등록한다
-예
-{
  "name": "포커스 타이머",
  "tagline": "25분 집중, 5분 휴식. 뽀모도로 타이머",
  "description": "뽀모도로 기법으로 집중력을 높여 주는 타이머예요.\n집중 25분과 휴식 5분을 버튼 하나로 전환할 수 있고, 시간을 직접 정할 수도 있어요.\n공부하거나 일할 때 탭 하나 열어 두고 쓰기 좋아요.",
  "category": "생산성",
  "price": 300,
  "url": "https://...",
  "screenshot": "https://...",
  "tool": "Cursor"
}
name: 문자열(앞 뒤 공백 지운 뒤 1자 이상), 필수
tagline: 문자열(앞 뒤 공백 지운 뒤 1자 이상), 필수
description: 문자열(앞 뒤 공백 지운 뒤 1자 이상), 필수
category: "생산성", "유틸리티", "게임", "교육", "AI", "기타" 중 하나, 필수
price: 0이상 100,000이하의 정수, 필수
url: "http://" 또는 "https://"로 시작하는 문자열, 필수
screenshot: 빈 문자열(스크린 샷이 없는 경우) 또는 "http://" 또는 "https://"로 시작하는 문자열, 필수
tool: 문자열(없는 경우 빈 문자열), 필수
-201 Created
{ "app": { "id": "a-mi3k9x2ab7f" } }
-401 UNAUTHENTICATED: 세션 쿠키가 없거나, 세션이 없거나 만료된 경우
 400 VALIDATION_ERROR: 요청 본문이 형식에 맞지 않는 경우

8. GET /api/apps

-전체 앱 목록을 조회한다.
-아니오
-없음
-200 OK
{ "apps":
    [
        {
            "id": "a-calculator",
            "name": "심플 계산기",
            "tagline": "사칙연산을 빠르게 하는 깔끔한 계산기",
            "category": "유틸리티",
            "price": 200,
            "url": "https://...",
            "screenshot": "",
            "sellerId": "u-minji",
            "createdAt": "2026-11-10T09:00:00.000Z",
            "sellerName": "김민지",
            "purchaseCount": 2
        },
        {
            "id": "a-timer",
            "name": "포커스 타이머",
            "tagline": "25분 집중, 5분 휴식. 뽀모도로 타이머",
            "category": "생산성",
            "price": 300,
            "url": "https://...",
            "screenshot": "",
            "sellerId": "u-doyun",
            "createdAt": "2026-11-12T09:00:00.000Z",
            "sellerName": "이도윤",
            "purchaseCount": 1
        },
        {
            "id": "a-memo",
            "name": "한 줄 메모장",
            "tagline": "떠오른 생각을 바로 적어 두는 가벼운 메모장",
            "category": "생산성",
            "price": 0,
            "url": "https://...",
            "screenshot": "",
            "sellerId": "u-seoyeon",
            "createdAt": "2026-11-14T09:00:00.000Z",
            "sellerName": "박서연",
            "purchaseCount": 0
        }
    ]
}

9. GET /api/me/purchases

-로그인한 사용자의 구매기록을 조회(최신순 정렬은 프론트에서), 구매기록에 있는 앱이 삭제된 경우 "app": null
 (5단계: purchases.app_id가 apps를 참조하는 외래 키라서, 구매 기록이 있는 앱은 지울 수 없다. 그래서 지금은 실제로 발생하지 않고, 서버와 프론트의 null 처리는 안전장치로 남겨 둔다.)
-예
-없음
-200 OK
{ "purchases": [
{
    "app": {
    "id": "a-memo",
    "name": "한 줄 메모장",
    "category": "생산성",
    "url": "https://...",
    "screenshot": ""
    },
    "price": 0,
    "createdAt": "2026-11-17T09:00:00.000Z"
}
] }
-401 UNAUTHENTICATED: 세션 쿠키가 없거나, 세션이 없거나 만료된 경우

## 프론트 오류 처리

-5xx, 네트워크 실패는 모든 함수가 throw
-fetchApps, purchasedHTML, sellingHTML: 4xx 인 경우 직접 throw, 
-나머지 함수: 4xx인 경우 null이나 ok:false를 함수가 반환

try catch 구문이 필요한 함수들.
detail.js--bindEvents--buyBtn click 콜백--render
detail.js--init--render
login.js--init--getCurrentUser
mypage.js--init--requireLogin
sell.js--init--requireLogin
common.js--document DomContentLoaded 콜백--renderHeader
detail.js--bindEvents--buyBtn click 콜백--renderHeader
login.js--signupForm submit 콜백--signUp
login.js--loginForm submit 콜백--logIn
common.js--renderHeader--logoutBtn click 콜백--logOut
detail.js--bindEvents--buyBtn click 콜백--purchaseApp
sell.js--sell-form submit 콜백--createApp
main.js--init--fetchApps
mypage.js--init--renderList
mypage.js--init--.tab click 콜백--renderList


