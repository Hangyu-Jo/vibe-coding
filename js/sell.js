/* =========================================================
   앱 등록 페이지
   ========================================================= */

// 로그인한 사람만 등록할 수 있습니다
async function init() {
  try {
    await requireLogin();
  } catch (e) {
    showToast(e.message);
  }
}

const sellformBtn = document.getElementById("sell-form").querySelector('button[type="submit"]');
// 카테고리 드롭다운 채우기
document.getElementById("category").innerHTML = Object.keys(CATEGORIES)
  .map((c) => `<option value="${esc(c)}">${CATEGORIES[c]} ${esc(c)}</option>`)
  .join("");

const value = (id) => document.getElementById(id).value;

// 입력값 확인 (유효성 검사). 문제가 있으면 안내 문구를, 없으면 빈 문자열을 돌려줍니다.
function validate(f) {
  if (!f.name.trim()) return "앱 이름을 입력해 주세요.";
  if (!f.tagline.trim()) return "한 줄 소개를 입력해 주세요.";
  if (!f.description.trim()) return "상세 설명을 입력해 주세요.";
  const price = Number(f.price);
  if (!Number.isInteger(price) || price < 0 || price > 100000) return "가격은 0~100,000 사이의 정수로 입력해 주세요.";
  if (!isHTTPUrl(f.url.trim())) return "앱 주소는 http:// 또는 https://로 시작해야 해요.";
  if (f.screenshot.trim() && !isHTTPUrl(f.screenshot.trim())) return "스크린샷 주소는 http:// 또는 https://로 시작해야 해요.";
  return "";
}

document.getElementById("sell-form").addEventListener("submit", async (e) => {

  e.preventDefault();
  const fields = {
    name: value("name"),
    tagline: value("tagline"),
    description: value("description"),
    category: value("category"),
    price: value("price"),
    url: value("url"),
    screenshot: value("screenshot"),
    tool: value("tool"),
  };

  let error = validate(fields);
  document.getElementById("sell-error").textContent = error;
  if (error) return;

  sellformBtn.disabled = true;
  try {
    const res = await createApp(fields);
    if(!res.ok) {
      document.getElementById("sell-error").textContent = res.message;
      return;
    }
    location.href = `detail.html?id=${encodeURIComponent(res.id)}`;
  } catch(e) {
    showToast(e.message);
  } finally {
    sellformBtn.disabled = false;
  }
});

init();
