# 도쿄 긴자 3인 숙소 (12/27–12/29)

긴자 일대 호텔 33곳을 **성인 3명이 한 방**에 묵는 조건으로 정리한 모바일용 페이지입니다.
3인 1실이 없더라도 **방 2개로 나눠 자면 1박 50만 원 이하**인 곳은 목록 아래에 따로 모았습니다.

- 호텔마다 **아고다 · 여기어때 · 야놀자 · Booking** 실제 예약 화면의 가격을 나란히 비교(1박, 세금·수수료 포함)
- 예약 버튼은 아고다·여기어때·야놀자 중 가장 싼 곳으로, 셋 다 없을 때만 Booking으로 연결
- 호텔마다 추천 이유와 한국어 리뷰 블로그 링크
- 카드를 펼치면 구글 평점·사진 4장·최신 구글 리뷰 5개 미리보기(구글 지도로 안 나가도 됨)
- 구글 지도 하나에 가격 핀 표시(모바일은 상단 「목록 / 지도」 전환, PC는 오른쪽에 지도 고정)

가격은 조사 시각 기준입니다(화면 맨 아래에 표시). 연말이라 바뀔 수 있으니 예약 직전에 다시 확인하세요.

## 구조

빌드 없는 정적 페이지입니다.

| 파일 | 내용 |
|---|---|
| `index.html` | 화면 틀 |
| `css/style.css` | 스타일(모바일 우선, 1000px 이상은 목록+지도 2단) |
| `js/config.js` | 구글 지도 JavaScript API 키 |
| `js/hotels.js` | 호텔 정보(이름·좌표·객실·추천 이유·블로그) |
| `js/prices.js` | 사이트별 가격 — **자동 생성**, 직접 고치지 말 것 |
| `js/two-rooms.js` | 방 2개로 나눠 자는 곳(검색 결과 화면의 2실 합계) |
| `js/app.js` | 목록·필터·가격 비교·지도 동작 |
| `tools/scrape-prices.js` | 4개 사이트 예약 화면을 열어 가격을 읽는 스크립트 |
| `tools/build-prices.js` | 읽은 결과(prices.json)를 `js/prices.js`로 바꾸는 스크립트 |

## 가격 새로 고치기

```bash
npm i playwright-core   # 크로미움은 npx playwright install chromium
node tools/scrape-prices.js            # 4개 사이트 전부 → prices.json
node tools/scrape-prices.js agoda 4,12 # 특정 사이트·호텔만 다시
node tools/build-prices.js prices.json # → js/prices.js
```

## 구글 지도 키

`js/config.js`의 키는 공개 페이지에 그대로 보입니다. Google Cloud 콘솔 → API 및 서비스 → 사용자 인증 정보에서 이 키에
**애플리케이션 제한: 웹사이트** 를 걸고 배포 주소(`https://kosaf0000.github.io/*`)와 로컬 확인용 `http://127.0.0.1:8765/*` 만 허용하세요.
API 제한은 **Maps JavaScript API + Places API (New)** 두 개. 사진·리뷰는 결제 계정이 연결된 키에서만 나옵니다(데모 키는 평점만).

## 로컬에서 보기

```bash
python -m http.server 8765
# http://127.0.0.1:8765
```

## 배포 (GitHub Pages)

```bash
git push origin main
# 저장소 Settings → Pages 에서 main / (root) 로 켜 두면
# 1~2분 뒤 https://kosaf0000.github.io/ginza-hotels-for-O2/
```
