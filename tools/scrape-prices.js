// 사용법: node tools/scrape-prices.js [사이트,사이트] [호텔번호,호텔번호]  → ./prices.json, 화면 글자는 ./out/
// 4개 사이트에서 2026-12-27~29, 성인 3명, 객실 1개 조건으로 "3명이 한 방" 가능한 최저가를 읽는다.
const { chromium } = require('playwright-core');
const fs = require('fs');
const CI = '2026-12-27', CO = '2026-12-29';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const EN = {1:'Mitsui Garden Hotel Ginza Gochome',2:'Millennium Mitsui Garden Hotel Tokyo',3:'Mitsui Garden Hotel Ginza Tsukiji',4:'Hotel Keihan Tsukiji Ginza Grande',5:'Hotel Gracery Ginza',6:'Dormy Inn Premium Ginza',7:'Hotel Musse Ginza Meitetsu',8:'The Royal Park Canvas Ginza 8',9:'Daiwa Roynet Hotel Ginza PREMIER',10:'Sotetsu Fresa Inn Ginza Nanachome',11:'the square hotel GINZA',12:'Hotel Sunroute Ginza',13:'Ginza Grand Hotel',14:'Hotel Monterey Ginza',15:'The Gate Hotel Tokyo by Hulic',16:'Hotel Villa Fontaine Grand Tokyo Shiodome',17:'Ginza Kokusai Hotel',18:'Ginza Capital Hotel Akane',19:'Mitsui Garden Hotel Ginza Premier',20:'MUJI HOTEL GINZA',21:'MIMARU TOKYO GINZA EAST',22:'Courtyard by Marriott Tokyo Ginza',23:'Hyatt Centric Ginza Tokyo',24:'Nestray Apartment Tokyo Ginza',25:'HIZ HOTEL Ginza',26:'Premium Apart MONday GINZA EAST',27:'Mitsui Garden Hotel Shiodome Italia-gai',28:'Hotel Villa Fontaine Tokyo Hibiya',29:'KOKO HOTEL Tsukiji Ginza',30:'MARUKOUHOTEL Irifune inn',31:'Dash Living Tsukiji',32:'Section L Tsukiji',33:'Spatium Ginza Pony'};
const AG = {1:6884484,2:648873,3:52027637,4:3587181,5:72902,6:25135360,7:2822654,8:5089982,9:932051,10:1178350,11:5486714,12:1031992,14:69305,15:6549016,16:109861,17:186576,18:70626,19:69183,20:34119399,21:8057473,22:1092,23:3035825,24:56272589,25:15473172,26:67293844,27:77228,28:84047967};
const YE = {1:6290,2:7927,3:2528462,4:25693,5:6358,6:1851814,7:6571,8:7885,9:3927,10:6412,11:3650,12:3924,14:25633,15:7928,16:6540,17:7867,18:7844,19:6264,20:1441089,22:1194490,23:25679,24:2866330,26:3121999,27:3339,28:3481042,30:4670345,33:2632768};
const YA = {1:118436,2:68412,3:111579,4:54472,5:113695,6:124367,7:68411,8:68046,9:54307,10:68410,11:54416,12:68281,14:68293,15:68096,16:117391,17:54668,18:68318,19:68082,20:68055,21:54590,22:116684,23:54637,24:55831,25:61006,26:5119936,27:68352,28:6487492,32:4109986,33:124562};
const BK_SEARCH = {7:'Hotel Musse Ginza Meitetsu Tokyo', 13:'銀座グランドホテル', 16:'Villa Fontaine Grand Tokyo Shiodome', 17:'Ginza International Hotel', 10:'Sotetsu Fresa Inn Ginza-Nanachome'};
const BK_MATCH = {1:/gochome|5丁目|고초메|고쵸메/i,2:/millennium|밀레니엄/i,3:/tsukiji|츠키지/i,4:/keihan|게이한/i,5:/gracery|그레이서리|그레서리/i,6:/dormy|도미/i,7:/musse|뮤제|무세/i,8:/canvas|캔버스/i,9:/daiwa|다이와/i,10:/sotetsu|소테츠/i,11:/square|스퀘어/i,12:/sunroute|선루트/i,13:/ginza grand|銀座グランド|긴자 그랜드/i,14:/monterey|몬토레|몬테레이/i,15:/gate|게이트/i,16:/fontaine|폰테/i,17:/international|kokusai|인터내셔널|국제/i,18:/akane|아카네/i,19:/premier|프리미어/i,20:/muji/i,21:/mimaru|미마루/i,22:/courtyard|코트야드/i,23:/hyatt|하얏트/i};
const BK_DIRECT = {25:'https://www.booking.com/hotel/jp/hiz.ko.html',26:'https://www.booking.com/hotel/jp/monday-apart-premium-ginza-hatchobori.ko.html',27:'https://www.booking.com/hotel/jp/mitsui-garden-shiodome-italia-gai.ko.html',29:'https://www.booking.com/hotel/jp/koko-tsukiji-ginza.ko.html',30:'https://www.booking.com/hotel/jp/marukouhotel-ru-chuan-inn.ko.html',31:'https://www.booking.com/hotel/jp/in-the-hood-tsukiji-402.ko.html',32:'https://www.booking.com/hotel/jp/section-l-tsukiji.ko.html',33:'https://www.booking.com/hotel/jp/spatiumginza-pony.ko.html'};
const BK_NONE = new Set([13, 24, 28]);
const num = s => +String(s).replace(/[^\d]/g, '');
const clean = t => t.replace(/[   ]/g, ' ').replace(/\r/g, '');
const only = process.argv[2] ? process.argv[2].split(',') : ['agoda', 'yeogi', 'yanolja', 'booking'];
const ONLY_IDS = process.argv[3] ? process.argv[3].split(',').map(Number) : null;

async function scrollAll(p, n = 12) { for (let i = 0; i < n; i++) { await p.mouse.wheel(0, 900); await p.waitForTimeout(500); } await p.waitForTimeout(2500); }

const SITES = {
  async agoda(p, id) {
    const hid = AG[id]; if (!hid) return { status: 'not_listed' };
    await p.goto(`https://www.agoda.com/partners/partnersearch.aspx?pcs=1&cid=-1&hl=ko-kr&hid=${hid}&checkin=${CI}&checkout=${CO}&NumberofAdults=3&NumberofChildren=0&Rooms=1&currency=KRW`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForSelector(`[data-hotelid="${hid}"]`, { timeout: 30000 });
    const href = await p.$eval(`[data-hotelid="${hid}"] a[href*="/hotel/"]`, a => a.href.split('?')[0]);
    const url = `${href}?adults=3&children=0&rooms=1&checkIn=${CI}&los=2&currencyCode=KRW&finalPriceView=1`;
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForTimeout(5000);
    for (let k = 0; k < 6; k++) { await scrollAll(p, 8); const tt = await p.innerText('body'); if (tt.includes('객실 사진 및 상세 구성 보기') || /선택하신 날짜에 (이 숙소|예약 가능한)/.test(tt) || /이 숙소의 모든 객실이 판매/.test(tt)) break; await p.waitForTimeout(3000); }
    const t = clean(await p.innerText('body')); fs.writeFileSync(`out/agoda_${id}.txt`, t);
    const fit = [];
    for (const blk of t.split('객실 사진 및 상세 구성 보기\n').slice(1)) {
      const name = blk.split('\n')[0].trim(); if (/^\d+ X /.test(name)) continue;
      const size = (blk.slice(0, 300).match(/([\d.]+)\s*(m²|㎡)/) || [])[1] || null;
      const re = /₩\s*\n?\s*([\d,]+)\n1박당 총 금액 ₩\s*([\d,]+)\n세금 및 수수료 포함 요금\n객실 (\d+)개/g; let x, last = 0;
      while ((x = re.exec(blk))) {
        const seg = blk.slice(last, x.index).split(/특가 \d+\n/).pop(); last = x.index + x[0].length;
        const occ = +((seg.match(/성인 (\d+)명/) || [])[1] || 0);
        if (+x[3] === 1 && occ >= 3 && !/최대 인원 초과|정원 초과/.test(seg))
          fit.push({ perNight: num(x[2]), room: name, size, breakfast: /조식 포함/.test(seg), cancel: (seg.match(/(\d{4}년 \d+월 \d+일 전 무료 취소)/) || [])[1] || '환불 불가' });
      }
    }
    fit.sort((a, b) => a.perNight - b.perNight);
    if (fit[0]) return { status: 'ok', url, ...fit[0], options: fit.length };
    if (!t.includes('객실 사진 및 상세 구성 보기')) return { status: /^판매 완료$|마지막 남은 객실이 이미|당사 객실 판매 완료|아고다 객실이 판매 완료/m.test(t) ? 'sold_out' : 'error', url, note: 'room list not loaded' };
    return { status: 'no_3p_room', url };
  },
  async yeogi(p, id) {
    const k = YE[id]; if (!k) return { status: 'not_listed' };
    const url = `https://www.yeogi.com/overseas-accommodations/${k}?checkIn=${CI}&checkOut=${CO}&adults=3`;
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForTimeout(8000); await scrollAll(p, 8);
    const t = clean(await p.innerText('body')); fs.writeFileSync(`out/yeogi_${id}.txt`, t);
    if (!/총 인원 3, 객실 1/.test(t)) return { status: 'error', url, note: 'guest count not applied' };
    const a = t.indexOf('객실 선택'); const z = t.indexOf('숙소 소개', a); const sec = a >= 0 ? t.slice(a, z > a ? z : undefined) : '';
    const fit = []; const re = /([\d,]+)\n원\n\/1박\n총 ([\d,]+)원/g; let x;
    while ((x = re.exec(sec))) {
      const before = sec.slice(Math.max(0, x.index - 500), x.index).split('\n');
      const ci = before.findIndex(l => /^(무료취소|환불 불가)/.test(l));
      const plan = ci > 0 ? before[ci - 1] : '';
      const head = sec.slice(0, x.index); const hm = [...head.matchAll(/\n\n([^\n]+)\n\n(?:[^\n]*\n)?(?:\d\+\n)?성인 (\d+)명/g)].pop();
      fit.push({ perNight: num(x[1]), total: num(x[2]), room: hm ? hm[1] : plan, plan, adults: hm ? +hm[2] : null, breakfast: /조식 포함/.test(before.slice(ci).join('\n')), cancel: ci >= 0 ? before[ci] : '' });
    }
    const ok = fit.filter(f => !f.adults || f.adults >= 3).sort((a, b) => a.perNight - b.perNight);
    return ok[0] ? { status: 'ok', url, ...ok[0], options: ok.length } : { status: 'no_3p_room', url };
  },
  async yanolja(p, id) {
    const k = YA[id]; if (!k) return { status: 'not_listed' };
    const url = `https://nol.yanolja.com/stay/overseas/TDP-${k}?verticalCategory=PRODUCT_CATEGORY_GLOBAL_ACCOMMODATION&checkInDate=${CI}&checkOutDate=${CO}&rooms%5B0%5D%5Badult%5D=3`;
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForTimeout(8000); await scrollAll(p, 10);
    const t = clean(await p.innerText('body')); fs.writeFileSync(`out/yanolja_${id}.txt`, t);
    if (!/객실 1, 성인 3/.test(t)) return { status: 'error', url, note: 'guest count not applied' };
    const fit = []; const re = /([\d,]+)\n원\n\/2박\n(?:[^\n]*\n){0,3}?1박 평균 ([\d,]+)원/g; let x;
    while ((x = re.exec(t))) {
      const before = t.slice(Math.max(0, x.index - 600), x.index);
      const cap = +((before.match(/최대 정원 (\d+)명/g) || []).pop()?.match(/\d+/)[0] || 0);
      const lines = before.split('\n'); const si = lines.map((l, i) => /^객실 크기/.test(l) ? i : -1).filter(i => i >= 0).pop();
      const room = si > 0 ? lines[si - 1] : null; const size = si >= 0 ? (lines[si].match(/([\d.]+)m²/) || [])[1] : null;
      const tail = lines.slice(-8).join('\n');
      if (cap && cap < 3) continue;
      fit.push({ perNight: num(x[2]), total: num(x[1]), room, size, breakfast: /조식 포함/.test(tail), cancel: (tail.match(/(무료취소\([^)]*\)|환불 불가|취소 불가)/) || [])[1] || '' });
    }
    fit.sort((a, b) => a.perNight - b.perNight);
    if (fit[0]) return { status: 'ok', url, ...fit[0], options: fit.length };
    return { status: /예약 가능한 객실이 없|매진|판매 완료|마감/.test(t) ? 'sold_out' : 'no_3p_room', url };
  },
  async booking(p, id) {
    if (BK_NONE.has(id)) return { status: 'not_listed' };
    let c, base;
    if (BK_DIRECT[id]) { base = BK_DIRECT[id]; c = { title: EN[id] }; } else {
    const q = BK_SEARCH[id] || EN[id];
    await p.goto(`https://www.booking.com/searchresults.ko.html?ss=${encodeURIComponent(q)}&checkin=${CI}&checkout=${CO}&group_adults=3&no_rooms=1&group_children=0&selected_currency=KRW`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForSelector('[data-testid="property-card"]', { timeout: 30000 });
    c = await p.$eval('[data-testid="property-card"]', c => ({ title: c.querySelector('[data-testid="title"]')?.innerText || '', href: (c.querySelector('a[data-testid="title-link"]') || {}).href || '' }));
    if (BK_MATCH[id] && !BK_MATCH[id].test(c.title)) return { status: 'not_listed', matched: c.title, note: 'search did not find this hotel' };
    base = c.href.split('?')[0]; }
    const url = `${base}?checkin=${CI}&checkout=${CO}&group_adults=3&req_adults=3&no_rooms=1&group_children=0&selected_currency=KRW`;
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForSelector('#hprt-table tbody tr', { timeout: 25000 }).catch(() => {}); await p.waitForTimeout(3000);
    const rows = await p.evaluate(() => { let name = ''; return [...document.querySelectorAll('#hprt-table tbody tr')].map(tr => { const n = tr.querySelector('.hprt-roomtype-icon-link, .hprt-roomtype-link, [data-room-name]'); if (n) name = n.innerText.trim(); return { name, text: tr.innerText.replace(/\s*\n\s*/g, ' / ') }; }); });
    const t = clean(await p.innerText('body')); fs.writeFileSync(`out/booking_${id}.txt`, `MATCH: ${c.title}\n` + rows.map(r => r.name + ' :: ' + r.text).join('\n') + '\n\n' + t.slice(0, 3000));
    const fit = [];
    for (const r of rows) {
      const occ = +((r.text.match(/최대 투숙 인원: (\d+)/) || [])[1] || 0);
      const pr = r.text.match(/(?:^|\/ )1\s+\(₩([\d,]+)\)/);
      if (occ >= 3 && pr) fit.push({ total: num(pr[1]), perNight: Math.round(num(pr[1]) / 2), room: r.name, breakfast: /조식 포함/.test(r.text), cancel: (r.text.match(/(\d{4}년 \d+월 \d+일 전까지 무료 취소 가능|환불 불가)/) || [])[1] || '' });
    }
    fit.sort((a, b) => a.perNight - b.perNight);
    if (fit[0]) return { status: 'ok', url, matched: c.title, ...fit[0], options: fit.length };
    if (rows.length) return { status: 'no_3p_room', url, matched: c.title };
    return { status: /예약 가능한 객실이 없|예약 가능한 객실 없음|예약이 불가|매진|이용 가능한 객실이 없/.test(t) ? 'sold_out' : 'error', url, matched: c.title, note: 'no room table' };
  },
};

(async () => {

  const b = await (fs.mkdirSync('out', { recursive: true }), chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}));
  const res = fs.existsSync('prices.json') ? JSON.parse(fs.readFileSync('prices.json')) : {};
  const ids = ONLY_IDS || Object.keys(EN).map(Number);
  await Promise.all(only.map(async site => {
    const q = [...ids];
    await Promise.all([0, 1, 2].map(async () => {
      while (q.length) {
        const id = q.shift();
        const ctx = await b.newContext({ locale: 'ko-KR', viewport: { width: 1366, height: 900 }, userAgent: UA });
        const p = await ctx.newPage();
        let r;
        try { r = await SITES[site](p, id); } catch (e) { r = { status: 'error', note: e.message.split('\n')[0].slice(0, 160) }; }
        await ctx.close();
        r.checkedAt = new Date().toISOString();
        (res[id] ||= {})[site] = r;
        console.log(site.padEnd(8), String(id).padStart(2), r.status.padEnd(11), r.perNight ? r.perNight.toLocaleString() + '원/박 ' + (r.room || '').slice(0, 40) : (r.note || r.matched || ''));
        fs.writeFileSync('prices.json', JSON.stringify(res, null, 1));
      }
    }));
  }));
  await b.close();
})();
