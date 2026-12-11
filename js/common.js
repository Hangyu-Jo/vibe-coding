/* =========================================================
   공통 기능
   - 로그인 상태 관리
   - 공통 헤더 그리기
   - 구매 요청
   - 자잘한 도우미 함수
   ========================================================= */

const { error } = require("node:console");

/* ---------- 1. 조회 도우미 ---------- */

async function fetchApps() {
  const { ok, data } = await api("/api/apps");
  if(ok) return data.apps;
  throwApiError(data);
}
async function getApp(id) {
  const { ok, data } = await api(`/api/apps/${encodeURIComponent(id)}`);
  if(ok) return data.app;
  if(data?.error?.code === "APP_NOT_FOUND") return null;
  throwApiError(data);
}
async function getCurrentUser() {
  const { ok, data } = await api("/api/me");
  if(ok) return data.user;
  if(data?.error?.code === "UNAUTHENTICATED") return null;
  throwApiError(data);
}
// 이 사용자가 앱을 열 수 있는가? (구매했거나 본인이 판매자)
function canOpenApp(user, app) {
  if (!user) return false;
  return app.sellerId === user.id || app.hasPurchased;
}

/* ---------- 2. 로그인 / 회원가입 ---------- */

async function signUp({ name, email, password }) {
  email = email.trim().toLowerCase();
  const user = {
    name: name.trim(),
    email, //축약표현(키와 변수명이 같은 경우 사용)
    password
  };
  const { ok, data } = await api("/api/auth/signup", { "method": "POST", "body": user });
  if(ok) return { "ok": true };
  return returnOrThrow(data, ["VALIDATION_ERROR", "EMAIL_TAKEN"]);
}

async function logIn({ email, password }) {
  email = email.trim().toLowerCase();
  const { ok, data } = await api("/api/auth/login", { "method": "POST", "body": { email, password } });
  if(ok) return { "ok": true };
  return returnOrThrow(data, ["VALIDATION_ERROR", "INVALID_CREDENTIALS"]);
}

async function logOut() {
  const { ok, data } = await api("/api/auth/logout", { "method": "POST" });
  if(ok) return;
  throwApiError(data);
}

// 로그인이 필요한 페이지에서 호출합니다. 로그인 안 했으면 로그인 페이지로 보냅니다.
async function requireLogin() {
  const user = await getCurrentUser();
  if (!user) {
    const next = location.pathname.split("/").pop() + location.search;
    location.href = "login.html?next=" + encodeURIComponent(next);
    return null;
  }
  return user;
}

/* ---------- 3. 구매 요청 ---------- */

async function purchaseApp(appId) {
  const { ok, data } = await api("/api/purchases", { "method": "POST", "body": { appId } });
  if(ok) return { "ok": true };
  return returnOrThrow(data, ["INSUFFICIENT_POINTS", "VALIDATION_ERROR", "OWN_APP", "UNAUTHENTICATED", "APP_NOT_FOUND", "ALREADY_PURCHASED"]);
}

/* ---------- 4. 앱 등록 ---------- */

async function createApp(fields) {
  const app = {
    name: fields.name.trim(),
    tagline: fields.tagline.trim(),
    description: fields.description.trim(),
    category: fields.category,
    price: Number(fields.price),
    url: fields.url.trim(),
    screenshot: fields.screenshot.trim(),
    tool: fields.tool.trim()
  };
  const { ok, data } = await api("/api/apps", { "method": "POST", "body": app });
  if(ok) return { "ok": true, "id": data.app.id };
  return returnOrThrow(data, ["UNAUTHENTICATED", "VALIDATION_ERROR"]);
}

/* ---------- 5. 공통 헤더 ---------- */
// 각 페이지의 <header id="site-header"></header> 자리에 헤더를 그립니다.

async function renderHeader() {
  const el = document.getElementById("site-header");
  if (!el) return;

  const page = location.pathname.split("/").pop() || "index.html";
  let user = null;
  let loadError = null;
  try { user = await getCurrentUser(); } catch(e) { loadError = e; }
  const navItems = [
    { href: "index.html", label: "마켓", match: ["index.html", "detail.html", ""] },
    { href: "sell.html", label: "앱 등록", match: ["sell.html"] },
    { href: "mypage.html", label: "마이페이지", match: ["mypage.html"] },
  ];

  const nav = navItems
    .map((item) => {
      const active = item.match.includes(page) ? "active" : "";
      return `<a class="${active}" href="${item.href}">${item.label}</a>`;
    })
    .join("");

  const right = user
    ? `<span class="points-badge" title="보유 포인트">${formatPoints(user.points)}</span>
       <span class="user-name">${esc(user.name)} 님</span>
       <button class="btn-link" id="logout-btn" type="button">로그아웃</button>`
    : `<a class="btn btn-primary btn-sm" href="login.html">로그인</a>`;

  el.className = "site-header";
  el.innerHTML = `
    <div class="container">
      <a class="logo" href="index.html">deep<span>solve</span></a>
      <nav class="nav">${nav}</nav>
      <div class="header-user">${right}</div>
    </div>`;

  const logoutBtn = document.getElementById("logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      try { 
        await logOut();
        location.href = "index.html";
      } catch(e) { showToast(e.message); }
    });
  }
  if(loadError) throw loadError;
}

/* ---------- 6. 앱 카드 / 썸네일 ---------- */

function thumbHTML(app) {
  if (app.screenshot) {
    return `<div class="thumb"><img src="${esc(app.screenshot)}" alt="${esc(app.name)} 스크린샷" loading="lazy"></div>`;
  }
  return `<div class="thumb" aria-hidden="true">${CATEGORIES[app.category] || "✨"}</div>`;
}

function appCardHTML(app) {
  return `
    <a class="app-card" href="detail.html?id=${encodeURIComponent(app.id)}">
      ${thumbHTML(app)}
      <div class="app-card-body">
        <span><span class="tag">${esc(app.category)}</span></span>
        <h3 class="app-card-title">${esc(app.name)}</h3>
        <p class="app-card-tagline">${esc(app.tagline)}</p>
        <div class="app-card-meta">
          <span>${esc(app.sellerName)} · 구매 ${app.purchaseCount}</span>
          <span class="price">${formatPrice(app.price)}</span>
        </div>
      </div>
    </a>`;
}

/* ---------- 7. 도우미 함수 ---------- */

// 사용자가 입력한 글자를 HTML로 해석하지 않도록 바꿉니다 (보안)
function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatPoints(n) {
  return n.toLocaleString("ko-KR") + "P";
}
function formatPrice(n) {
  return n === 0 ? "무료" : formatPoints(n);
}
function formatDate(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

// 앱 주소를 완전한 주소(https://...)로 바꿉니다. 상대 주소를 받지 않으므로 필요 없지만 코드 수정 최소화를 위해 유지
function absoluteUrl(url) {
  return new URL(url, location.href).href;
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

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast("주소를 복사했어요.");
  } catch (e) {
    window.prompt("아래 주소를 복사하세요.", text);
  }
}

let toastTimer;
function showToast(message) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2500);
}

/* ---------- 8. 시작 ---------- */

document.addEventListener("DOMContentLoaded", async () => {
  try { await renderHeader(); } catch(e) { showToast(e.message); }
  // 회원가입 직후 한 번만 환영 메시지를 보여줍니다
  if (sessionStorage.getItem("deepsolve:welcome")) {
    sessionStorage.removeItem("deepsolve:welcome");
    showToast(`가입을 환영해요! ${formatPoints(STARTING_POINTS)}를 드렸어요 🎁`);
  }
});


// api 도우미 함수
async function api(path, { method = "GET", body } = {}) {
  const fetchOptions = { "method": method, "credentials": "include" };
  if(body !== undefined) {
    fetchOptions.headers = { "Content-Type": "application/json" };
    fetchOptions.body = JSON.stringify(body);
  }

  let res = null;
  let text = null;
  try { 
    res = await fetch(API_BASE + path, fetchOptions);
    text = await res.text();
  }
  catch(e) { 
    console.error(e);
    throw new Error("서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.", { "cause": e });
  }

  let data = null;
  try {
    if(text) data = JSON.parse(text);
  } catch(e) {}

  if(500 <= res.status) throw new Error(data?.error?.message ?? "서버에 문제가 생겼어요. 잠시 후 다시 시도해 주세요.");
  return { "ok": res.ok, "status": res.status, "data": data };
}

// 예기치 못한 오류 발생 시 throw
function throwApiError(data) {
  throw new Error(data?.error?.message ?? "예기치 못한 오류가 발생했어요.");
}

//예상된 오류인지 확인(아니면 throw)
function returnOrThrow(data, codes = []) {
  if(codes.includes(data?.error?.code)) return { "ok": false, "message": data.error.message };
  else throwApiError(data);
}