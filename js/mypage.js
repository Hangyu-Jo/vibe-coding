/* =========================================================
   마이페이지
   - 보유 포인트
   - 구매한 앱: [앱 열기], [주소 복사]
   - 내가 등록한 앱: 판매 수, 번 포인트
   ========================================================= */
let me = null;
let currentTab = "purchased";

async function init() {
  try {
    me = await requireLogin();
  } catch(e) {
    showToast(e.message);
    document.getElementById("list").innerHTML = `<div class="empty">불러오지 못했어요. </div>`;
  }

  if (me) {
    renderProfile();

    document.querySelectorAll(".tab").forEach((t) =>
      t.addEventListener("click", async () => {
        currentTab = t.dataset.tab;
        const tab = t.dataset.tab;
        try {
          await renderList();
        } catch(e) {
          showToast(e.message);
          if(tab === currentTab) document.getElementById("list").innerHTML = `<div class="empty">${esc(e.message)}</div>`;
        }
      })
    );

    const tab = currentTab;
    try {
      await renderList();
    } catch(e) {
      showToast(e.message);
      if(tab === currentTab) document.getElementById("list").innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    }

    // [주소 복사] 버튼들
    document.getElementById("list").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-copy]");
      if (!btn) return;
      copyText(absoluteUrl(btn.dataset.copy));
    });
  }
}



function renderProfile() {
  document.getElementById("user-name").textContent = `${me.name} 님`;
  document.getElementById("user-email").textContent = me.email;
  document.getElementById("user-points").textContent = formatPoints(me.points);
}

async function purchasedHTML() {
  const {ok, data} = await api("/api/me/purchases");
  if(!ok && data?.error?.code === "UNAUTHENTICATED") {
    return `<div class="empty">새로고침 후 다시 로그인 해주세요.</div>`;
  }
  if(!ok) {
    throw new Error(data?.error?.message ?? "예기치 못한 오류가 발생했어요.");
  }
  const mine = data.purchases
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (mine.length === 0) {
    return `<div class="empty">아직 구매한 앱이 없어요. <a href="index.html">마켓 둘러보기</a></div>`;
  }
  return mine
    .map((p) => {
      const app = p.app;
      if (!app) return "";
      return `
        <div class="item">
          ${thumbHTML(app)}
          <div class="item-body">
            <a href="detail.html?id=${encodeURIComponent(app.id)}">${esc(app.name)}</a>
            <p class="muted">${formatPrice(p.price)} · ${formatDate(p.createdAt)} 구매</p>
          </div>
          <div class="item-actions">
            <a class="btn btn-primary btn-sm" href="${esc(app.url)}" target="_blank" rel="noopener">앱 열기 ↗</a>
            <button class="btn btn-sm" type="button" data-copy="${esc(app.url)}">주소 복사</button>
          </div>
        </div>`;
    })
    .join("");
}

async function sellingHTML() {
  const mine = (await fetchApps())
    .filter((a) => a.sellerId === me.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (mine.length === 0) {
    return `<div class="empty">아직 등록한 앱이 없어요. <a href="sell.html">앱 등록하기</a></div>`;
  }
  return mine
    .map((app) => {
      return `
        <div class="item">
          ${thumbHTML(app)}
          <div class="item-body">
            <a href="detail.html?id=${encodeURIComponent(app.id)}">${esc(app.name)}</a>
            <p class="muted">${formatPrice(app.price)} · 판매 ${app.purchaseCount}건 · 수익 ${formatPoints(app.price*app.purchaseCount)}</p>
          </div>
          <div class="item-actions">
            <a class="btn btn-sm" href="${esc(app.url)}" target="_blank" rel="noopener">앱 열기 ↗</a>
          </div>
        </div>`;
    })
    .join("");
}

async function renderList() {
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === currentTab));
  document.getElementById("list").innerHTML = `<div class="empty">불러오는 중...</div>`;
  const tab = currentTab;
  const html = tab === "purchased" ? await purchasedHTML(): await sellingHTML();
  if(tab !== currentTab) return;
  document.getElementById("list").innerHTML = html;
}

init();
