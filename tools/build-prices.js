// 사용법: node tools/build-prices.js <prices.json 경로>
// scrape-prices.js 가 만든 prices.json 을 화면이 읽는 js/prices.js 로 바꾼다.
const fs = require("fs");
const path = require("path");

const src = process.argv[2];
if (!src) { console.error("usage: node tools/build-prices.js prices.json"); process.exit(1); }
const raw = JSON.parse(fs.readFileSync(src, "utf8"));

const KEEP = ["status", "url", "perNight", "total", "room", "plan", "size", "breakfast", "cancel", "options"];
const hotels = {};
let latest = 0;
for (const [id, sites] of Object.entries(raw)) {
  hotels[id] = {};
  for (const [site, r] of Object.entries(sites)) {
    const o = {};
    for (const k of KEEP) if (r[k] !== undefined && r[k] !== null && r[k] !== "") o[k] = r[k];
    if (o.status !== "ok") { delete o.perNight; delete o.total; delete o.room; delete o.plan; delete o.cancel; delete o.breakfast; }
    if (o.status === "not_listed") delete o.url;
    if (o.room) o.room = o.room.replace(/\s*\((?=[A-Za-z])[^()]*\)\s*$/, "").trim();
    if (o.cancel) o.cancel = o.cancel.replace(/^무료취소 - (\d+)\.(\d+)\.(\d+) .*$/, (_, y, m, d) => `${+m}/${+d}까지 무료 취소`)
      .replace(/^무료취소\((\d+)\.(\d+) .*\)$/, (_, m, d) => `${+m}/${+d} 전까지 무료 취소`)
      .replace(/^(\d{4})년 (\d+)월 (\d+)일 전 무료 취소$/, (_, y, m, d) => `${m}/${d} 전까지 무료 취소`)
      .replace(/^(\d{4})년 (\d+)월 (\d+)일 전까지 무료 취소 가능$/, (_, y, m, d) => `${m}/${d} 전까지 무료 취소`)
      .replace(/^환불\s?불가$|^취소 불가$/, "환불 불가");
    hotels[id][site] = o;
    if (r.checkedAt) latest = Math.max(latest, Date.parse(r.checkedAt));
  }
}
const out = `// 자동 생성 파일 — tools/build-prices.js 로 만든다. 직접 고치지 말 것.\n` +
  `// 조건: 2026-12-27 ~ 12-29 (2박), 성인 3명, 객실 1개. 금액 단위 원(KRW), 세금·수수료 포함.\n` +
  `window.PRICES = ${JSON.stringify({ checkedAt: new Date(latest).toISOString(), hotels }, null, 1)};\n`;
const dest = path.join(__dirname, "..", "js", "prices.js");
fs.writeFileSync(dest, out);
console.log("wrote", dest, Object.keys(hotels).length, "hotels, checkedAt", new Date(latest).toISOString());
