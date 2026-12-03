//express import해서 앱 객체 만들기
const express = require("express");
const app = express();

const db = require("./db");

//오류처리 미들웨어를 위한 클래스 만들기
class ApiError extends Error {
    constructor(status, code, message) {
        super(message); //부모 생성자 실행을 통해 stack 설정
        this.status = status;
        this.code = code;
    }
}

//요청본문 읽어오기
app.use(express.json());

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
    newApp.hasPurchased = false; //TODO: 세션 만든 뒤 구매여부 반영
    return res.json({ "app": newApp });
});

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

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`http://localhost:${PORT}`));

///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

//API 1, 8 공통함수 --- 앱 객체를 매개변수로 받아 sellerName, purchaseCount필드가 추가된 새로운 앱 반환(앱 객체에 직접 속성을 추가하지 않는 것에 유의)
function addAttribute(app) {
    const newApp = {...app};
    newApp.sellerName = db.users.find((user) => user.id === app.sellerId)?.name ?? "알 수 없음";
    newApp.purchaseCount = db.purchases.filter((purchase) => purchase.appId === app.id).length;
    return newApp;
}