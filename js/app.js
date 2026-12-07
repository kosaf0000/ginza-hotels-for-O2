(function () {
  "use strict";
  const T = window.TRIP;
  const HOTELS = window.HOTELS;
  const P = window.PRICES || { hotels: {} };
  const TWO = window.TWO_ROOMS || [];

  const SITES = [
    { key: "agoda", label: "아고다" },
    { key: "yeogi", label: "여기어때" },
    { key: "yanolja", label: "야놀자" },
    { key: "booking", label: "Booking" },
  ];
  const PREFERRED = ["agoda", "yeogi", "yanolja"]; // 예약 버튼은 이 셋 중 가장 싼 곳, 없으면 Booking
  const STATE_TEXT = {
    sold_out: "전 객실 마감",
    no_3p_room: "3인 1실 없음",
    not_listed: "판매 안 함",
    error: "확인 실패",
  };

  const won = (n) => n.toLocaleString("ko-KR") + "원";
  const man = (n) => (n / 10000).toFixed(n >= 1000000 ? 0 : 1).replace(/\.0$/, "") + "만";
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---- 가격 정리 ----
  for (const h of HOTELS) {
    const pr = P.hotels[h.id] || {};
    h.sites = SITES.map((s) => ({ ...s, ...(pr[s.key] || { status: "not_listed" }) }));
    const ok = h.sites.filter((s) => s.status === "ok" && s.perNight);
    h.best = ok.length ? ok.reduce((a, b) => (b.perNight < a.perNight ? b : a)) : null;
    const pref = ok.filter((s) => PREFERRED.includes(s.key));
    h.book = pref.length ? pref.reduce((a, b) => (b.perNight < a.perNight ? b : a)) : ok.find((s) => s.key === "booking") || null;
    h.avail = !!h.best;
  }

  // ---- 상단 ----
  const d = (s) => { const x = new Date(s + "T00:00:00"); return `${x.getMonth() + 1}/${x.getDate()}(${"일월화수목금토"[x.getDay()]})`; };
  document.getElementById("trip").textContent = `${d(T.checkin)} – ${d(T.checkout)} · ${T.nights}박 · 성인 ${T.adults} · 객실 1`;
  if (P.checkedAt) {
    const t = new Date(P.checkedAt);
    document.getElementById("checked").textContent = `가격 확인 시각: ${t.getMonth() + 1}월 ${t.getDate()}일 ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")} (한국 시간)`;
  }

  // ---- 필터·정렬 ----
  const filters = { avail: true, budget: false, beds3: false };
  let sortBy = "price";
  const openIds = new Set(); // 펼친 카드
  document.getElementById("chips").addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    filters[b.dataset.f] = !filters[b.dataset.f];
    b.classList.toggle("is-on", filters[b.dataset.f]);
    render();
  });
  document.getElementById("sort").addEventListener("change", (e) => { sortBy = e.target.value; render(); });

  function visible() {
    let list = HOTELS.filter((h) =>
      (!filters.avail || h.avail) &&
      (!filters.budget || (h.best && h.best.perNight <= T.budgetMax)) &&
      (!filters.beds3 || h.beds3));
    list = list.slice().sort((a, b) => {
      if (a.avail !== b.avail) return a.avail ? -1 : 1;
      if (sortBy === "price" && a.best && b.best) return a.best.perNight - b.best.perNight;
      return a.id - b.id;
    });
    return list;
  }

  // ---- 카드 ----
  function siteRow(h, s) {
    const isBest = h.best && s.key === h.best.key;
    const sub = s.status === "ok" ? [s.room, s.breakfast ? "조식 포함" : "", s.cancel].filter(Boolean).join(" · ") : "";
    const right = s.status === "ok"
      ? `<span class="cmp__price ${isBest ? "is-best" : ""}">${won(s.perNight)}</span>`
      : `<span class="cmp__state">${STATE_TEXT[s.status] || s.status}</span>`;
    const inner = `<span class="cmp__site cmp__site--${s.key}">${s.label}</span><span></span>${right}${sub ? `<span class="cmp__sub">${esc(sub)}</span>` : ""}`;
    return s.url && s.status !== "not_listed"
      ? `<a class="cmp__row" href="${esc(s.url)}" target="_blank" rel="noopener">${inner}</a>`
      : `<div class="cmp__row">${inner}</div>`;
  }

  function priceBlock(h) {
    if (!h.best) return `<div class="price"><div><div class="price__label">12/27–29 성인 3명 한 방</div><div class="price__val" style="font-size:20px;color:var(--mute)">예약 가능한 객실 없음</div></div></div>`;
    const total = h.best.total || h.best.perNight * T.nights;
    const inBudget = h.best.perNight <= T.budgetMax;
    return `<div class="price">
      <div>
        <div class="price__label">1박 최저 · ${h.best.label}</div>
        <div class="price__val">${h.best.perNight.toLocaleString("ko-KR")}<small>원</small></div>
        <div class="price__total">2박 합계 ${won(total)}</div>
      </div>
      <span class="tag ${inBudget ? "tag--in" : "tag--over"}">${inBudget ? "예산 안" : "예산 초과"}</span>
    </div>`;
  }

  function ctaBlock(h) {
    if (h.book) return `<a class="cta" href="${esc(h.book.url)}" target="_blank" rel="noopener">${h.book.label}에서 예약하기 →</a>`;
    const any = h.sites.find((s) => s.url && s.status !== "not_listed");
    return any ? `<a class="cta cta--ghost" href="${esc(any.url)}" target="_blank" rel="noopener">${any.label}에서 다른 객실·날짜 보기</a>` : "";
  }

  function card(h) {
    const room = h.best ? `<b>${esc(h.best.room)}</b>` : esc(h.room);
    const blogs = h.blogs.length
      ? h.blogs.map((b) => `<a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(b.title)}<span>${esc(b.note)}</span></a>`).join("")
      : `<p class="links__empty">찾은 한국어 리뷰 블로그가 없어요. 아래 예약 사이트 후기를 참고하세요.</p>`;
    const quick = h.best
      ? `<b>${h.best.perNight.toLocaleString("ko-KR")}<small>원</small></b><span>${h.best.label} · <em class="${h.best.perNight <= T.budgetMax ? "q-in" : "q-over"}">${h.best.perNight <= T.budgetMax ? "예산 안" : "예산 초과"}</em></span>`
      : `<b class="q-out">마감</b><span>3인 1실 없음</span>`;
    const open = openIds.has(h.id);
    return `<li class="card ${h.avail ? "" : "is-out"} ${open ? "is-open" : ""}" id="h${h.id}" data-id="${h.id}">
      <div class="card__head" role="button" tabindex="0" aria-expanded="${open}" aria-controls="b${h.id}">
        <span class="badge">${h.id}</span>
        <div class="card__title">
          <h2 class="card__name">${esc(h.name)}${h.added ? '<span class="new">새로 찾음</span>' : ""}</h2>
          <p class="card__meta">${esc(h.access)}</p>
        </div>
        <div class="card__quick">${quick}</div>
        <span class="chev" aria-hidden="true"></span>
      </div>
      <div class="card__body" id="b${h.id}">
      <span class="status ${h.avail ? "status--ok" : "status--out"}">${h.avail ? "3인 1실 예약 가능" : "3인 1실 마감"}</span>
      ${priceBlock(h)}
      <div class="room">${room}</div>
      <div class="g" id="g${h.id}"></div>
      <p class="why"><b>추천 이유</b>${esc(h.reason)}</p>
      <div class="cmp">${h.sites.map((s) => siteRow(h, s)).join("")}</div>
      ${ctaBlock(h)}
      <details class="more" open>
        <summary>리뷰 블로그 · 지도</summary>
        <div class="links">
          ${blogs}
          <a href="#" data-map="${h.id}">지도에서 위치 보기<span>${esc(h.ja)}</span></a>
          <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.ja)}" target="_blank" rel="noopener">구글 지도 앱으로 열기<span>길찾기·주변 보기</span></a>
        </div>
      </details>
      </div>
    </li>`;
  }

  function render() {
    const list = visible();
    const n = HOTELS.filter((h) => h.avail).length;
    const nb = HOTELS.filter((h) => h.best && h.best.perNight <= T.budgetMax).length;
    const cheapest = HOTELS.filter((h) => h.best).sort((a, b) => a.best.perNight - b.best.perNight)[0];
    document.getElementById("summary").innerHTML =
      `<span class="summary__big">${HOTELS.length}곳 중 <em>${n}곳</em> 예약 가능</span>` +
      `<span class="summary__sub">3인 1실 · 1박 50만 원 이하 <b>${nb}곳</b>` +
      (cheapest ? ` · 가장 싼 곳 ${esc(cheapest.name)} ${won(cheapest.best.perNight)} (${cheapest.best.label})` : "") +
      (TWO.length ? ` · 방 2개로 나누면 ${TWO.length}곳 더` : "") + `</span>`;
    document.getElementById("cards").innerHTML = list.length ? list.map(card).join("") : `<li class="card" style="padding:16px"><p class="links__empty">조건에 맞는 숙소가 없어요. 필터를 풀어 보세요.</p></li>`;
    syncMarkers(list);
    renderTwo();
  }

  // ---- 방 2개로 나눠 자는 곳 ----
  function renderTwo() {
    const box = document.getElementById("two");
    if (!box || !TWO.length) return;
    const rows = TWO.slice().sort((a, b) => a.perNight - b.perNight).filter((t) => !filters.budget || t.perNight <= T.budgetMax);
    box.innerHTML = `<h2 class="two__title">방 2개로 나눠 자면 <span>${rows.length}곳</span></h2>
      <p class="two__desc">3명이 한 방에 묵는 객실은 없지만, 방 2개(예: 싱글 + 더블)를 잡으면 1박 합계 50만 원 이하인 곳입니다. 금액은 검색 결과 화면의 2실 합계입니다.</p>
      <ul class="two__list">${rows.map((t) => `<li><a class="two__row" href="${esc(t.url)}" target="_blank" rel="noopener">
        <span class="two__main"><b>${esc(t.name)}</b><span>${esc(t.access)} · ${esc(t.rooms)}${t.score ? " · " + esc(t.score) : ""}</span>${t.alt ? `<span>다른 곳: ${esc(t.alt)}</span>` : ""}</span>
        <span class="two__price">${won(t.perNight)}<small>1박 · ${esc(t.site)} →</small></span></a></li>`).join("")}</ul>`;
  }

  function setOpen(id, open) {
    const c = document.getElementById("h" + id); if (!c) return;
    open ? openIds.add(id) : openIds.delete(id);
    c.classList.toggle("is-open", open);
    c.querySelector(".card__head").setAttribute("aria-expanded", String(open));
    if (open) renderPlace(HOTELS.find((x) => x.id === id));
  }
  document.getElementById("cards").addEventListener("click", (e) => {
    const m = e.target.closest("[data-map]");
    if (m) { e.preventDefault(); setView("map"); select(+m.dataset.map, true); return; }
    const head = e.target.closest(".card__head");
    if (head) { const id = +head.closest(".card").dataset.id; setOpen(id, !openIds.has(id)); }
  });
  document.getElementById("cards").addEventListener("keydown", (e) => {
    const head = e.target.closest(".card__head");
    if (head && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); head.click(); }
  });

  // ---- 보기 전환 (모바일) ----
  const isDesktop = () => matchMedia("(min-width: 1000px)").matches;
  function setView(v) {
    document.body.dataset.view = v;
    document.querySelectorAll(".seg__btn").forEach((b) => b.classList.toggle("is-on", b.dataset.view === v));
    if (v === "map") ensureMap();
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll(".seg__btn").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));

  // ---- 구글 지도 ----
  let map, markers = {}, selected = null, mapLoading = false;
  // 구글 스크립트는 한 번만 불러 지도·사진/리뷰가 같이 쓴다
  let gPromise = null;
  function loadGoogle() {
    if (gPromise) return gPromise;
    gPromise = new Promise((resolve, reject) => {
      if (!window.MAPS_API_KEY) return reject(new Error("no key"));
      window.__gReady = resolve;
      window.gm_authFailure = () => { document.getElementById("map").innerHTML = '<p class="map__err">구글 지도 키 인증에 실패했어요. 키의 허용 사이트 설정을 확인해 주세요.</p>'; };
      const s = document.createElement("script");
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(window.MAPS_API_KEY)}&v=weekly&libraries=marker,places&language=ko&region=JP&loading=async&callback=__gReady`;
      s.async = true;
      s.onerror = () => reject(new Error("load failed"));
      document.head.appendChild(s);
    });
    return gPromise;
  }

  function ensureMap() {
    if (map || mapLoading) return;
    mapLoading = true;
    loadGoogle().then(initMap).catch(() => { document.getElementById("map").innerHTML = '<p class="map__err">구글 지도를 불러오지 못했어요.</p>'; });
  }

  // ---- 구글 사진·리뷰 (카드를 펼칠 때 한 번만 불러옴) ----
  const gCache = {};
  const distM = (a, b) => { const r = (x) => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
    return 2 * 6371000 * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2)); };
  const stars = (n) => "★★★★★".slice(0, Math.round(n)) + "☆☆☆☆☆".slice(0, 5 - Math.round(n));

  // 이름 비교용: 흔한 단어(호텔·긴자·도쿄 등)를 빼고 남는 고유 단어가 하나라도 겹쳐야 같은 곳으로 본다
  const COMMON = /hotel|hotels|tokyo|ginza|inn|the|grand|premier|premium|east|west|グランド|그랜드|ホテル|銀座|東京|호텔|긴자|도쿄|[\s・·\-–_.,()&'’]+/gi;
  const toks = (t) => String(t || "").toLowerCase().split(COMMON).filter((w) => w && w.length >= 2);
  function sameName(h, disp) {
    const d = String(disp || "").toLowerCase().replace(/[\s・·\-–_.,()&'’]+/g, "");
    return [h.name, h.ja, h.en].some((n) => toks(n).some((w) => d.includes(w.replace(/[\s]+/g, ""))));
  }
  function loadPlace(h) {
    if (gCache[h.id]) return gCache[h.id];
    gCache[h.id] = loadGoogle().then(async () => {
      const { Place } = await google.maps.importLibrary("places");
      const FIELDS = ["id", "displayName", "location", "rating", "userRatingCount", "googleMapsURI", "photos", "reviews"];
      // 구글 장소 번호를 미리 넣어 둔 호텔은 찾기 없이 바로 가져온다 (한도·비용 절약)
      if (h.gid === "") return null; // 구글에서 같은 호텔을 못 찾은 곳
      if (h.gid) { const pl = new Place({ id: h.gid, requestedLanguage: "ko" }); await pl.fetchFields({ fields: FIELDS }); return pl; }
      for (const q of [h.ja, h.en, h.name]) {
        if (!q) continue;
        const { places } = await Place.searchByText({
          textQuery: q, language: "ko", maxResultCount: 3,
          locationBias: { center: { lat: h.lat, lng: h.lng }, radius: 500 },
          fields: FIELDS,
        });
        const pl = (places || []).find((x) => x.location
          && distM({ lat: h.lat, lng: h.lng }, { lat: x.location.lat(), lng: x.location.lng() }) <= 600
          && sameName(h, x.displayName));
        if (pl) return pl;
      }
      return null;
    }).catch(() => { delete gCache[h.id]; return null; }); // 일시 오류면 다음에 다시 시도
    return gCache[h.id];
  }

  async function renderPlace(h) {
    const box = document.getElementById("g" + h.id);
    if (!box || box.dataset.done) return;
    box.dataset.done = "1";
    box.innerHTML = '<p class="g__loading">구글 사진·리뷰 불러오는 중…</p>';
    const pl = await loadPlace(h);
    const mapsLink = (pl && pl.googleMapsURI) || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.ja)}`;
    if (!pl && !gCache[h.id]) delete box.dataset.done;
    if (!pl) { box.innerHTML = `<a class="g__more" href="${esc(mapsLink)}" target="_blank" rel="noopener">구글 지도에서 사진·리뷰 보기 →</a>`; return; }
    const photos = (pl.photos || []).slice(0, 4);
    const reviews = (pl.reviews || []).slice(0, 5);
    const head = pl.rating
      ? `<a class="g__head" href="${esc(mapsLink)}" target="_blank" rel="noopener"><b>${pl.rating.toFixed(1)}</b><span class="g__stars">${stars(pl.rating)}</span><span>구글 리뷰 ${(pl.userRatingCount || 0).toLocaleString("ko-KR")}개</span></a><p class="g__name">구글 지도 이름: ${esc(pl.displayName || "")}</p>` : "";
    const strip = photos.length ? `<div class="g__strip"><div class="g__photos">${photos.map((ph) => {
      const a = (ph.authorAttributions || [])[0];
      return `<figure><img loading="lazy" draggable="false" onerror="window.__gImgErr&&window.__gImgErr(this)" src="${esc(ph.getURI({ maxHeight: 400 }))}" alt="">${a ? `<figcaption>${a.uri ? `<a href="${esc(a.uri)}" target="_blank" rel="noopener">${esc(a.displayName)}</a>` : esc(a.displayName)}</figcaption>` : ""}</figure>`; }).join("")}</div>${photos.length > 1 ? `<button type="button" class="g__nav g__prev" aria-label="이전 사진">‹</button><button type="button" class="g__nav g__next" aria-label="다음 사진">›</button>` : ""}</div>` : "";
    const revs = reviews.length ? `<ul class="g__reviews">${reviews.map((r) => {
      const a = r.authorAttribution || {};
      const text = (r.text || r.originalText || "").trim();
      return `<li><div class="g__rhead">${a.photoURI ? `<img src="${esc(a.photoURI)}" alt="" referrerpolicy="no-referrer">` : ""}<b>${a.uri ? `<a href="${esc(a.uri)}" target="_blank" rel="noopener">${esc(a.displayName || "")}</a>` : esc(a.displayName || "")}</b><span class="g__stars">${stars(r.rating || 0)}</span><span class="g__when">${esc(r.relativePublishTimeDescription || "")}</span></div>${text ? `<p class="g__text">${esc(text)}</p>` : ""}</li>`; }).join("")}</ul>` : "";
    const none = !photos.length && !reviews.length
      ? `<a class="g__more" href="${esc(mapsLink)}" target="_blank" rel="noopener">사진·리뷰는 구글 지도에서 보기 →</a>` : "";
    box.innerHTML = head + strip + revs + none + `<p class="g__by">사진·리뷰 제공: Google</p>`;
    const ph = box.querySelector(".g__photos");
    if (ph) dragScroll(ph);
  }

  // 사진이 안 불러와지면 깨진 칸을 숨기고, 다 안 되면 사진 줄 자체를 숨긴다
  window.__gImgErr = (img) => {
    const strip = img.closest(".g__strip");
    img.closest("figure").remove();
    if (strip && !strip.querySelector("figure")) strip.remove();
    else if (strip && strip.querySelectorAll("figure").length < 2) strip.querySelectorAll(".g__nav").forEach((b) => b.remove());
  };
  // 리뷰 작성자 사진이 안 나오면 그 동그라미만 숨긴다
  document.addEventListener("error", (e) => { if (e.target.matches && e.target.matches(".g__rhead img")) e.target.remove(); }, true);

  // PC 마우스로 사진 줄을 잡아 끌어 넘기기 (휴대폰 손가락 넘기기는 브라우저 기본 동작 그대로)
  function dragScroll(el) {
    let startX = 0, startLeft = 0, moved = false, down = false;
    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true; moved = false; startX = e.clientX; startLeft = el.scrollLeft;
      el.classList.add("is-drag");
    });
    window.addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      el.scrollLeft = startLeft - dx;
    });
    window.addEventListener("pointerup", () => {
      if (!down) return;
      down = false;
      // 놓은 자리에서 가장 가까운 사진에 맞춰 멈춤
      const left = el.scrollLeft;
      el.classList.remove("is-drag");
      el.scrollLeft = left;
    });
    // 끌다가 놓을 때 사진 아래 링크가 눌리지 않게
    el.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  }

  document.getElementById("cards").addEventListener("click", (e) => {
    const nav = e.target.closest(".g__nav");
    if (!nav) return;
    const ph = nav.parentElement.querySelector(".g__photos");
    const step = (ph.querySelector("figure")?.offsetWidth || 240) + 6;
    ph.scrollBy({ left: nav.classList.contains("g__next") ? step : -step, behavior: "smooth" });
  });

  document.getElementById("cards").addEventListener("click", (e) => {
    const t = e.target.closest(".g__text");
    if (t) t.classList.toggle("is-full");
  });

  async function initMap() {
    if (map) return;
    const { Map } = await google.maps.importLibrary("maps");
    const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");
    map = new Map(document.getElementById("map"), {
      center: { lat: 35.6695, lng: 139.766 }, zoom: 15, mapId: "DEMO_MAP_ID",
      disableDefaultUI: true, zoomControl: true, fullscreenControl: false, clickableIcons: false, gestureHandling: "greedy",
    });
    for (const h of HOTELS) {
      const el = document.createElement("div");
      el.className = "pin" + (h.avail ? "" : " pin--out");
      el.textContent = h.avail ? man(h.best.perNight) : `${h.id} 마감`;
      const mk = new AdvancedMarkerElement({ map, position: { lat: h.lat, lng: h.lng }, content: el, title: h.name, gmpClickable: true, zIndex: h.avail ? 10 : 1 });
      mk.addEventListener("gmp-click", () => select(h.id, false));
      markers[h.id] = { mk, el };
    }
    map.addListener("click", () => closeSheet());
    syncMarkers(visible());
    google.maps.event.addListenerOnce(map, "idle", () => fitVisible());
    if (selected) select(selected, true);
  }

  function fitVisible() {
    const list = visible(); if (!map || !list.length) return;
    const b = new google.maps.LatLngBounds();
    list.forEach((h) => b.extend({ lat: h.lat, lng: h.lng }));
    map.fitBounds(b, isDesktop() ? { top: 60, right: 60, bottom: 60, left: 60 } : { top: 40, right: 30, bottom: 40, left: 30 });
    // 휴대폰에선 다 담으려다 너무 멀어지면 핀이 겹친다 → 최소 줌 14, 긴자 중심 쪽으로
    google.maps.event.addListenerOnce(map, "idle", () => {
      if (!isDesktop() && map.getZoom() < 14) { map.setZoom(14); map.setCenter({ lat: 35.6705, lng: 139.768 }); }
    });
  }

  function syncMarkers(list) {
    if (!map) return;
    const ids = new Set(list.map((h) => h.id));
    for (const [id, m] of Object.entries(markers)) m.mk.map = ids.has(+id) ? map : null;
  }

  function select(id, pan) {
    const h = HOTELS.find((x) => x.id === id);
    if (selected && markers[selected]) { markers[selected].el.classList.remove("is-sel"); markers[selected].mk.zIndex = HOTELS.find((x) => x.id === selected).avail ? 10 : 1; }
    document.querySelectorAll(".card.is-sel").forEach((c) => c.classList.remove("is-sel"));
    selected = id;
    if (markers[id]) { markers[id].el.classList.add("is-sel"); markers[id].mk.zIndex = 100; }
    if (map && pan) { map.panTo({ lat: h.lat, lng: h.lng }); if (map.getZoom() < 16) map.setZoom(16); }
    const c = document.getElementById("h" + id);
    if (c) { c.classList.add("is-sel"); setOpen(id, true); if (isDesktop()) c.scrollIntoView({ behavior: "smooth", block: "center" }); }
    openSheet(h);
  }

  function openSheet(h) {
    const sh = document.getElementById("sheet");
    sh.innerHTML = `<button class="sheet__close" aria-label="닫기">✕</button>
      <h2 class="card__name" style="padding-right:36px">${h.id}. ${esc(h.name)}</h2>
      <p class="card__meta">${esc(h.access)}</p>
      ${priceBlock(h)}
      <div class="sheet__actions">
        ${h.book ? `<a class="cta" href="${esc(h.book.url)}" target="_blank" rel="noopener">${h.book.label} 예약</a>` : `<span class="cta cta--ghost">3인 1실 마감</span>`}
        <a class="cta cta--ghost" href="#h${h.id}" data-detail="${h.id}">가격 비교·리뷰</a>
      </div>`;
    sh.hidden = false;
    sh.querySelector(".sheet__close").onclick = closeSheet;
    sh.querySelector("[data-detail]").onclick = (e) => {
      e.preventDefault();
      if (!isDesktop()) setView("list");
      if (!document.getElementById("h" + h.id)) { Object.keys(filters).forEach((k) => (filters[k] = false)); document.querySelectorAll(".chip").forEach((b) => b.classList.remove("is-on")); render(); }
      const c = document.getElementById("h" + h.id);
      c.classList.add("is-sel"); setOpen(h.id, true);
      setTimeout(() => c.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
    };
  }
  function closeSheet() { document.getElementById("sheet").hidden = true; }

  render();
  if (isDesktop()) ensureMap();
  matchMedia("(min-width: 1000px)").addEventListener("change", (e) => { if (e.matches) ensureMap(); });
})();
