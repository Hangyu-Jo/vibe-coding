//express import해서 앱 객체 만들기
const express = require("express");
const app = express();

//메모리에 배열로 저장한 db import
const db = require("./db");
//session id 만들기에 필요한 module import
const crypto = require("crypto");
//브라우저가 보낸 요청 헤더에서 쿠키 읽을 수 있도록 cookie-parser import
const cookieParser = require("cookie-parser");
//응답 헤더에 ALLOW-ORIGIN 설정을 위해 cors import
const cors = require("cors");
//DB에 연결하기 위해 pool import
const pool = require("./pool");
//환경변수(origin이 쉼표와 공백을 사이에 두고 나열된 문자열)에 담긴 origin을 배열에 담기(환경변수가 없거나 빈 문자열인 경우 http://localhost:5500만 배열에 담기)
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "http://localhost:5500").split(",").map((origin) => origin.trim()).filter((s) => s !== "");

//오류처리 미들웨어를 위한 클래스 만들기
class ApiError extends Error {
    constructor(status, code, message) {
        super(message); //부모 생성자 실행을 통해 stack 설정
        this.status = status;
        this.code = code;
    }
}

//요청 헤더의 origin확인하고 응답을 읽을 수 있도록 허락할지 res 헤더에 반영
app.use(cors({ "origin": (reqOrigin, cb) => {
    if(!reqOrigin || ALLOWED_ORIGINS.includes(reqOrigin)) cb(null, true);
    else cb(null, false);
}, "credentials": true }));

//요청본문 읽어오기
app.use(express.json());

//요청헤더에서 쿠키 읽어오기
app.use(cookieParser());

//sid 확인해서 req.user에 담기
app.use(loadUser);

//API.md 8번
app.get("/api/apps", (req, res) => {
    return res.json({ "apps": db.apps.map((origApp) => {
        const newApp = addAttribute(origApp);
        delete newApp.tool;
        delete newApp.description;
        return newApp;
    }) });
});

//API.md 1번
app.get("/api/apps/:id", (req, res) => {
    const foundApp = db.apps.find((origApp) => origApp.id === req.params.id );
    if(!foundApp) throw new ApiError(404, "APP_NOT_FOUND", "앱을 찾을 수 없어요.");
    const newApp = addAttribute(foundApp);

    //로그인된 사용자가 아닌 경우
    if(!req.user) newApp.hasPurchased = false;

    //로그인된 사용자인 경우
    else newApp.hasPurchased = hasPurchased(req.user.id, newApp.id);

    return res.json({ "app": newApp });
});

//API.md 3번
app.post("/api/auth/signup", async (req, res) => {
    const body = req.body ?? {}; //요청 본문이 비어있거나 헤드에 Content-Type 선언이 없으면 req.body가 undefined
    const { name, email, password } = body; //속성을 못 읽으면 undefined(null 이나 undefined의 속성을 읽는 경우 오류 발생), 구조분해 할당 시 속성이름:새변수이름 형태로 작성(새이름의 변수에 속성이름의 값 할당)

    //문자열이 아니거나 이메일 형식에 맞지 않는 경우
    if(!isString(email) || !isEmail(email)) throw new ApiError(400, "VALIDATION_ERROR", "입력이 형식에 맞지 않아요.");
    //공백제거, 소문자로
    const cleanEmail = email.trim().toLowerCase();

    //문자열이 아니거나 빈 문자열인 경우
    if(!isString(name) || name.trim().length < 1) throw new ApiError(400, "VALIDATION_ERROR", "입력이 형식에 맞지 않아요.");
    //공백제거
    const cleanName = name.trim();

    //문자열이 아니거나 3글자 이하인 문자열인 경우
    if(!isString(password) || password.length < 4) throw new ApiError(400, "VALIDATION_ERROR", "입력이 형식에 맞지 않아요.");

    //user id 생성 후 DB에 user INSERT
    const userId = makeId("u");
    try {
        await pool.query("INSERT INTO users (id, name, email, password, points) VALUES ($1, $2, $3, $4, $5);", [userId, cleanName, cleanEmail, password, db.STARTING_POINTS]);
    } catch(e) {
        if(e.code === "23505" && e.constraint === "users_email_key") throw new ApiError(409, "EMAIL_TAKEN", "이미 가입된 이메일이에요.");
        else throw e;
    }

    //세션 만들어 DB에 INSERT 후 쿠키 헤더에 세팅(user INSERT가 성공했지만 session INSERT가 실패한 경우 응답이 500이 됨)
    await CreateSession(res, userId);

    //응답 전송
    return res.status(201).end();
});

//API.md 4번
app.post("/api/auth/login", async (req, res) => {
    const body = req.body ?? {}; //요청 본문이 비어있거나 헤드에 Content-Type 선언이 없으면 req.body가 undefined
    const { email, password } = body; //속성을 못 읽으면 undefined(null 이나 undefined의 속성을 읽는 경우 오류 발생), 구조분해 할당 시 속성이름:새변수이름 형태로 작성(새이름의 변수에 속성이름의 값 할당)

    //문자열이 아니거나 이메일 형식에 맞지 않는 경우
    if(!isString(email) || !isEmail(email)) throw new ApiError(400, "VALIDATION_ERROR", "입력이 형식에 맞지 않아요.");
    //공백제거, 소문자로
    const cleanEmail = email.trim().toLowerCase();

    //문자열이 아니거나 빈 문자열인 경우
    if(!isString(password) || password.length < 1) throw new ApiError(400, "VALIDATION_ERROR", "입력이 형식에 맞지 않아요.");

    //유저 찾기
    const result = await pool.query("SELECT id FROM users WHERE email = $1 AND password = $2;", [cleanEmail, password]);

    //찾지 못한 경우
    if(result.rowCount === 0) throw new ApiError(401, "INVALID_CREDENTIALS", "이메일 또는 비밀번호가 맞지 않아요.");

    //세션 만들고 쿠키 헤더에 세팅
    await CreateSession(res, result.rows[0].id);

    //응답 전송
    return res.status(204).end();
});

//API.md 5번
app.post("/api/auth/logout", async (req, res) => {
    if(req.cookies.sid) await pool.query("DELETE FROM sessions s WHERE s.id = $1;", [req.cookies.sid]);
    res.clearCookie("sid", { httpOnly: true, sameSite: "lax", path: "/" });
    return res.status(204).end();
});

//API.md 2번
app.get("/api/me", requireLogin, (req, res) => {
    return res.json({ "user": { "id": req.user.id, "name": req.user.name, "email": req.user.email, "points": req.user.points } });
});

//API.md 9번
app.get("/api/me/purchases", requireLogin, (req, res) => {
    const purchases = db.purchases.filter((purchase) => purchase.buyerId === req.user.id)
                                  .map((myPurchase) => {
                                    const appFound = db.apps.find((app) => app.id === myPurchase.appId);
                                    //app을 찾지 못한 경우 응답에 null을 전송
                                    const compactApp = appFound ? { "id": appFound.id, "name": appFound.name, "category": appFound.category, "url": appFound.url, "screenshot": appFound.screenshot } : null;
                                    return { "app": compactApp, "price": myPurchase.price, "createdAt": myPurchase.createdAt };
                                   });
    return res.json({ "purchases" : purchases });
});

//API.md 6번
app.post("/api/purchases", requireLogin, (req, res) => {
    const body = req.body ?? {};
    //appId를 제대로 전달받지 못했거나 빈 문자열인 경우
    if(!isString(body.appId) || body.appId.length < 1) throw new ApiError(400, "VALIDATION_ERROR", "입력이 형식에 맞지 않아요.");

    const appFound = db.apps.find((app) => app.id === body.appId);

    //앱을 찾을 수 없는 경우
    if(!appFound) throw new ApiError(404, "APP_NOT_FOUND", "앱을 찾을 수 없어요.");

    //내 앱인 경우
    if(appFound.sellerId === req.user.id) throw new ApiError(400, "OWN_APP", "내가 등록한 앱은 구매할 수 없어요.");

    //이미 구매한 경우
    if(hasPurchased(req.user.id, appFound.id)) throw new ApiError(409, "ALREADY_PURCHASED", "이미 구매한 앱이에요.");

    //포인트가 부족한 경우
    if(appFound.price > req.user.points) throw new ApiError(400, "INSUFFICIENT_POINTS", `포인트가 ${formatPoints(appFound.price - req.user.points)} 부족해요.`);

    //판매자를 찾지 못한 경우(이후 발생할 수 있는 상황)
    const seller = db.users.find((user) => user.id === appFound.sellerId);
    if(!seller) throw new Error(`판매자를 찾을 수 없음: appId=${appFound.id}, sellerId=${appFound.sellerId}`);
    
    //구매기록 추가
    db.purchases.push({ "id": makeId('p'), "buyerId": req.user.id, "appId": appFound.id, "price": appFound.price, "createdAt": new Date().toISOString() });

    //포인트 이동
    req.user.points -= appFound.price;
    seller.points += appFound.price;

    return res.status(201).end();
});

//API.md 7번
app.post("/api/apps", requireLogin, (req, res) => {
    const body = req.body ?? {};
    //name 검사
    if(!isString(body.name) || body.name.trim().length < 1) throw new ApiError(400, "VALIDATION_ERROR", "앱 이름을 입력해 주세요.");
    const cleanName = body.name.trim();
    //tagline 검사
    if(!isString(body.tagline) || body.tagline.trim().length < 1) throw new ApiError(400, "VALIDATION_ERROR", "한 줄 소개를 입력해 주세요.");
    const cleanTagline = body.tagline.trim();
    //description 검사
    if(!isString(body.description) || body.description.trim().length < 1) throw new ApiError(400, "VALIDATION_ERROR", "상세 설명을 입력해 주세요.");
    const cleanDescription = body.description.trim();
    //category 검사
    if(!isString(body.category) || !(Object.hasOwn(db.CATEGORIES, body.category))) throw new ApiError(400, "VALIDATION_ERROR", "입력이 형식에 맞지 않아요.");
    //price 검사
    if(!Number.isInteger(body.price) || !(0 <= body.price && body.price <= 100000)) throw new ApiError(400, "VALIDATION_ERROR", "가격은 0~100,000 사이의 정수로 입력해 주세요.");
    //url 검사
    if (!isString(body.url) || !isHTTPUrl(body.url.trim())) throw new ApiError(400, "VALIDATION_ERROR", "앱 주소는 http:// 또는 https://로 시작해야 해요.");
    const cleanUrl = body.url.trim();
    //screenshot 검사
    if (!isString(body.screenshot) || (body.screenshot.trim() !== "" && !isHTTPUrl(body.screenshot.trim()))) throw new ApiError(400, "VALIDATION_ERROR", "스크린샷 주소는 http:// 또는 https://로 시작해야 해요.");
    const cleanScreenshot = body.screenshot.trim();
    //tool 검사
    if(!isString(body.tool)) throw new ApiError(400, "VALIDATION_ERROR", "입력이 형식에 맞지 않아요.");
    const cleanTool = body.tool.trim();

    const newAppId = makeId('a');
    //앱 추가
    db.apps.push({ "id": newAppId, "name": cleanName, "tagline": cleanTagline, "description": cleanDescription, "category": body.category, "price": body.price, "url": cleanUrl, "screenshot": cleanScreenshot, "tool": cleanTool, "sellerId": req.user.id, "createdAt": new Date().toISOString() });

    return res.status(201).json({ "app" : { "id": newAppId } });
})

//없는 경로 처리
app.use((req, res) => {
    throw new ApiError(404, "NOT_FOUND", "요청한 주소를 찾을 수 없어요.");
});

//오류처리 미들웨어(매개변수가 4개, 오류가 없는경우 이 미들웨어는 건너뜀)
// express.json()에서 용량 문제로 오류가 나는 것과 같이 parse fail의 경우가 아닌 경우에는 500으로 처리되는 한계가 있다. 더 분기하면 해결이 가능하다.
app.use((err, req, res, next) => {
    if(err instanceof ApiError) return res.status(err.status).json({ error: { code: err.code, message: err.message } });
    else if(err.type === "entity.parse.failed") return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "요청 본문이 올바른 JSON이 아니에요." } });
    else {
        console.error(err);
        return res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "서버에 문제가 생겼어요. 잠시 후 다시 시도해 주세요." } });
    }
});

//DB 연결 확인
pool.query("SELECT 1").then(() => {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => console.log(`http://localhost:${PORT}`));
}).catch((err) => {
    console.error("DB 연결 실패", err); //console.error는 개수 제한이 없으며 공백 하나로 구분하여 한줄로 출력한다.(문자열, 객체 등의 값마다 다르게 출력한다.)
    process.exit(1);
});


////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////








////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

//API.md 1, 8 공통함수 --- 앱 객체를 매개변수로 받아 sellerName, purchaseCount필드가 추가된 새로운 앱 반환(앱 객체에 직접 속성을 추가하지 않는 것에 유의)
function addAttribute(app) {
    const newApp = {...app};
    newApp.sellerName = db.users.find((user) => user.id === app.sellerId)?.name ?? "알 수 없음";
    newApp.purchaseCount = db.purchases.filter((purchase) => purchase.appId === app.id).length;
    return newApp;
}

//로그인이 필요한 api에 적용하는 미들웨어
function requireLogin(req, res, next) {
    if(req.user === null) throw new ApiError(401, "UNAUTHENTICATED", "로그인이 필요해요.");
    return next();
}

//세션을 확인해서 사용자를 req.user에 넣어주는 미들웨어(세션이 없거나 만료된 경우 null)
async function loadUser(req, res, next) {
    const sid = req.cookies.sid;

    //세션이 없는 경우
    if(!sid) {
        req.user = null;
        return next();
    }
    //세션이 있는 경우
    const result = await pool.query("SELECT u.id, u.name, u.email, u.points FROM users u JOIN sessions s ON u.id = s.user_id WHERE s.id = $1 AND s.expires_at > now();", [sid]);
    if(result.rowCount === 1) req.user = result.rows[0];
    else req.user = null;
    //다음 layer로 이동
    return next();
}

//API.md 3, 4 공통함수 --- session을 만들고 DB에 INSERT한 뒤 쿠키를 헤더에 세팅하는 함수
async function CreateSession(res, userId) {
    //session id 생성
    const sid = crypto.randomBytes(32).toString("base64url");
    //만료된 session DB에서 삭제
    await pool.query("DELETE FROM sessions s WHERE s.expires_at <= now();");
    //DB에 session INSERT
    await pool.query("INSERT INTO sessions (id, user_id, expires_at) VALUES ($1, $2, now() + interval '7 days');",[sid, userId]);
    //쿠키 세팅
    return res.cookie("sid", sid, { httpOnly: true, sameSite: "lax", maxAge: 7 * 24 * 60 * 60 * 1000, path: "/" });
}

//문자열인지 확인하고 true/false를 반환하는 도우미 함수
function isString(string) {
    return typeof string === "string";
}

//이메일 형식 검사
function isEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

//Id 생성함수
function makeId(prefix) {
    return prefix + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

//포인트 표시 도우미 함수
function formatPoints(n) {
  return n.toLocaleString("ko-KR") + "P";
}

//API.md 1 ,6 공통함수 --- 구매여부에 따라 true혹은 false를 반환
function hasPurchased(userId, appId) {
    return db.purchases.some((purchase) => purchase.appId === appId && purchase.buyerId === userId);
}

//http 또는 https로 시작하는 url이 맞는지 검사
function isHTTPUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch (e) {
    return false;
  }
}