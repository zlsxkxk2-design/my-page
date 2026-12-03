// 네이버 블로그 재고 위젯 그림(170x150 SVG). 주소: /widget/w1.png ~ w5.png (vercel.json 이 여기로 연결)
// 재고는 홈페이지와 같은 구글 시트, 강제 품절은 script.js 의 FORCE_SOLDOUT 을 그대로 읽음
const SHEET = "https://docs.google.com/spreadsheets/d/1vwCFM0exXmgkN5vz06IA9j4LJxa95oeqtd-ew5cJFVc/gviz/tq?tqx=out:json&tq=select%20A,B&sheet=Sheet1&headers=0";
const SCRIPT = "https://xn--i89a73jyusvua.com/script.js";

const PCS = [
  ["4350", "라이젠 4350G", "4코어 8쓰레드 · 24GB", "월 35,000원"],
  ["2600", "라이젠 2600", "6코어 12쓰레드 · 24GB", "월 40,000원"],
  ["5600", "라이젠 5600GT", "6코어 12쓰레드 · 24GB", "월 40,000원"],
  ["5700", "라이젠 5700G", "8코어 16쓰레드 · 32GB", "월 45,000원"],
];

async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.text();
}

async function forced() {
  try {
    const m = (await get(SCRIPT)).match(/const FORCE_SOLDOUT = \[([\d,\s]*)\]/);
    if (m) return m[1].split(",").filter(s => s.trim()).map(Number);
  } catch (e) {}
  return [0, 1, 2];
}

// 재고 수. 시트를 못 읽으면 null (품절로 잘못 보이지 않게 따로 표시)
async function stock(i) {
  if ((await forced()).includes(i)) return 0;
  try {
    const t = await get(SHEET);
    const rows = JSON.parse(t.substring(t.indexOf("{"), t.lastIndexOf("}") + 1)).table.rows;
    const row = rows.find(r => String(r.c[1]?.v ?? "").toLowerCase().includes(PCS[i][0])) || rows[i];
    const v = Math.floor(Number(row?.c[0]?.v ?? 0));
    return Number.isFinite(v) ? Math.min(Math.max(v, 0), 9999) : 0;
  } catch (e) {
    return null;
  }
}

function text(y, s, size, color, bold = true, x = 85) {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${bold ? 700 : 400}" text-anchor="middle" dominant-baseline="central">${s}</text>`;
}

function card(accent, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="170" height="150" viewBox="0 0 170 150" font-family="'Malgun Gothic','맑은 고딕','Apple SD Gothic Neo',sans-serif">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#222836" stop-opacity=".91"/><stop offset="1" stop-color="#0e121c" stop-opacity=".91"/></linearGradient>
<filter id="b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.5"/></filter></defs>
<rect x="4" y="4" width="162" height="142" rx="12" fill="none" stroke="${accent}" stroke-opacity=".5" stroke-width="2" filter="url(#b)"/>
<rect x="3.5" y="3.5" width="163" height="143" rx="12" fill="url(#g)" stroke="#fff" stroke-opacity=".15"/>
<rect x="45" y="2" width="80" height="3" rx="1.5" fill="${accent}"/>
${body}</svg>`;
}

function pcCard(i, n) {
  const [, name, spec, price] = PCS[i];
  const on = n === null || n > 0;
  let body = text(23, name, 14, on ? "#f6f8fc" : "#96a0b2") + text(41, spec, 9, "#96a0b2", false) +
    '<rect x="24" y="54" width="122" height="1" fill="#fff" fill-opacity=".13"/>';
  if (n === null) {
    body += text(87, "재고 확인", 20, "#ffb05c") + text(117, "눌러서 확인하세요", 10, "#c3cad8") + text(136, price, 9, "#96a0b2", false);
  } else if (n > 0) {
    body += `<text x="85" y="105" text-anchor="middle" font-weight="700"><tspan font-size="40" fill="#ffb05c">${n}</tspan><tspan dx="3" font-size="15" fill="#f6f8fc">대</tspan></text>` +
      '<circle cx="42" cy="121" r="3" fill="#46e08c"/>' + text(121, "지금 임대 가능", 10, "#aaf0c8", true, 90) + text(136, price, 9, "#96a0b2", false);
  } else {
    body += text(86, "SOLD OUT", 21, "#80889a") + text(117, "다음 입고 문의", 10, "#96a0b2") + text(136, price, 9, "#70788a", false);
  }
  return card(on ? "#ffb05c" : "#606878", body);
}

function askCard() {
  return card("#5cb2ff", text(28, "원하는 사양이", 11, "#96a0b2", false) + text(48, "고민되시나요?", 14, "#f6f8fc") +
    '<rect x="22" y="70" width="126" height="34" rx="17" fill="#ffde42"/>' + text(87, "카톡 문의", 14, "#322214") +
    text(123, "관리자가 직접", 10, "#96a0b2", false) + text(137, "추천해 드려요", 10, "#96a0b2", false));
}

module.exports = async (req, res) => {
  const n = Number(req.query.n);
  if (!Number.isInteger(n) || n < 1 || n > 5) {
    res.statusCode = 404;
    return res.end("not found");
  }
  let svg, failed = false;
  if (n === 5) svg = askCard();
  else {
    const count = await stock(n - 1);
    failed = count === null;
    svg = pcCard(n - 1, count);
  }
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  // 방문자 브라우저는 매번 확인, Vercel 은 30초 동안 같은 그림 재사용
  res.setHeader("Cache-Control", failed ? "no-store" : "public, max-age=0, s-maxage=30");
  res.end(svg);
};
