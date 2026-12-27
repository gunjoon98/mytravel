import type { Place } from "@/components/trip/types";

// 구글 지도에서 복사한 일본 주소를 번지 단위 좌표로 바꿈 (둘 다 무료, 키 불필요)
// 우편번호 → 일본어 동네 이름: https://zipcloud.ibsnet.co.jp/doc/api
// 일본어 주소 → 좌표: 일본 국토지리원 주소 검색
const ZIPCLOUD = "https://zipcloud.ibsnet.co.jp/api/search";
const GSI = "https://msearch.gsi.go.jp/address-search/AddressSearch";
const MAX_TOWNS = 5;

export type ParsedAddress = {
  /** 숫자 7자리 */
  zip?: string;
  /** 우편번호가 없을 때 그대로 검색할 일본어 주소 */
  japanese?: string;
  /** "2-3-1" 꼴의 번지 */
  block?: string;
  /** 주소에 함께 적힌 가게·건물 이름 */
  name?: string;
};

const KANJI_DIGITS = "一二三四五六七八九";

/** 十二 → 12. 丁目에 쓰이는 99 이하만 다룸 */
function kanjiNumber(s: string): string {
  const digit = (c: string) => KANJI_DIGITS.indexOf(c) + 1;
  const ten = s.indexOf("十");
  if (ten < 0) return [...s].map(digit).join("");
  return String((digit(s[ten - 1] ?? "") || 1) * 10 + digit(s[ten + 1] ?? ""));
}

/** 전각 문자와 "2 Chome−3−1", "二丁目3番1号" 같은 표기를 "2-3-1"로 통일 */
function normalize(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/([一二三四五六七八九十]+)丁目/g, (_, n: string) => `${kanjiNumber(n)}丁目`)
    .replace(/(\d+)\s*-?\s*(?:chome|丁目)\s*[−–—‐‑ー-]?\s*(?=\d)/gi, "$1-")
    .replace(/(\d+)\s*-?\s*(?:chome|丁目)/gi, "$1 ")
    .replace(/(\d+)\s*番地?\s*の?\s*(?=\d)/g, "$1-")
    .replace(/(\d+)\s*(?:番地|番|号(?!室))/g, "$1 ")
    .replace(/(\d)\s*[−–—‐‑ー-]\s*(?=\d)/g, "$1-")
    .replace(/\s+/g, " ")
    .trim();
}

/** 이름 앞뒤의 구두점과 나라 이름을 뗌 */
function cleanName(s: string): string | undefined {
  const name = s
    .replace(/^[\s,、]+|[\s,、]+$/g, "")
    .replace(/^(?:일본|日本|japan)(?=$|[\s,、])[\s,、]*/i, "")
    .replace(/(?:^|[\s,、]+)(?:일본|日本|japan)$/i, "")
    .trim();
  // "1F"처럼 층만 남으면 이름으로 쓰지 않음
  return !name || /^(?:B?\d+\s*(?:F|階|층)?)$/i.test(name) ? undefined : name;
}

function findBlock(s: string): { block: string; start: number; end: number } | null {
  const m = /(?<![\d-])\d+(?:-\d+)+(?![\d-])/.exec(s) ?? /(?<=^|[\s,])\d+(?=$|[\s,])/.exec(s);
  return m && { block: m[0], start: m.index, end: m.index + m[0].length };
}

/** 주소로 보이지 않으면 null */
export function parseAddress(input: string): ParsedAddress | null {
  const zip = /〒\s*(\d{3})-?(\d{4})(?!\d)|(?<![\d-])(\d{3})-(\d{4})(?![\d-])/.exec(
    input.normalize("NFKC").replace(/(\d{3})\s*[−–—‐‑ー]\s*(?=\d{4})/g, "$1-"),
  );
  if (zip) {
    const before = normalize(zip.input.slice(0, zip.index));
    const after = normalize(zip.input.slice(zip.index + zip[0].length));
    const code = (zip[1] ?? zip[3]) + (zip[2] ?? zip[4]);

    const tail = findBlock(after);
    if (tail) return { zip: code, block: tail.block, name: cleanName(before) ?? cleanName(after.slice(tail.end)) };
    // "4-9 Nihonbashikobunacho, Chuo City, Tokyo 103-0024, Japan"
    const head = findBlock(before);
    return { zip: code, block: head?.block, name: head ? cleanName(before.slice(0, head.start)) : undefined };
  }

  const text = normalize(input);
  const prefecture = /東京都|北海道|(?:京都|大阪)府|(?:神奈川|和歌山|鹿児島|\p{Script=Han}{2})県/u.exec(text);
  const start = prefecture?.index ?? 0;
  const address = text.slice(start);
  const found = findBlock(address);
  // 도도부현이 없으면 동네와 번지가 붙어 있는 경우만 주소로 봄: 日本橋小舟町4-9
  if (!found || (!prefecture && !/^\p{Script=Han}[^\s\d]*[市区町村][^\s\d]*\d+-\d/u.test(address))) return null;
  return {
    japanese: address.slice(0, found.end),
    block: found.block,
    name: cleanName(text.slice(0, start)) ?? cleanName(address.slice(found.end)),
  };
}

type ZipResult = { address1: string; address2: string; address3: string };
type GsiResult = { properties: { title: string }; geometry: { coordinates: [number, number] } };

async function getJson<T>(url: string, params: Record<string, string>): Promise<T> {
  const res = await fetch(`${url}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

async function geocode(address: string, parsed: ParsedAddress, area?: ZipResult): Promise<Place | null> {
  const hits = await getJson<GsiResult[]>(GSI, { q: address });
  // 비슷한 이름의 다른 지역은 제외. 국토지리원 주소에는 郡이 빠져 있음
  const prefix = area && area.address1 + area.address2.replace(/^.+?郡(?=.+[町村]$)/, "");
  const hit = hits.find((h) => !prefix || h.properties.title.startsWith(prefix));
  if (!hit) return null;

  const title = hit.properties.title.normalize("NFKC");
  // 번지가 없으면 동네나 구역의 위치를 돌려주므로, 찾은 곳까지만 정확하다고 봄
  const exact = !!parsed.block && findBlock(normalize(title).replace(/(\d[\d-]*)$/, " $1"))?.block === parsed.block;
  const [lon, lat] = hit.geometry.coordinates;
  return {
    id: `gsi:${title}|${parsed.name ?? ""}`,
    name: parsed.name ?? title.replace(prefix ?? "", ""),
    address: title,
    category: exact ? "주소" : "대략적인 위치",
    lat,
    lon,
  };
}

export async function findAddress(parsed: ParsedAddress): Promise<Place[]> {
  if (!parsed.zip) {
    const place = parsed.japanese ? await geocode(parsed.japanese, parsed) : null;
    return place ? [place] : [];
  }
  const { results } = await getJson<{ results: ZipResult[] | null }>(ZIPCLOUD, { zipcode: parsed.zip });
  const found = await Promise.all(
    (results ?? []).slice(0, MAX_TOWNS).map((area) => {
      // "（１〜１９丁目）", "以下に掲載がない場合"은 동네 이름이 아님
      const town = area.address3.replace(/[（(].*$|以下に掲載がない場合/g, "");
      return geocode(area.address1 + area.address2 + town + (parsed.block ?? ""), parsed, area);
    }),
  );
  const places = found.filter((p) => p !== null);
  // 한 우편번호에 동네가 여럿이면 번지까지 맞는 곳을 먼저
  const unique = [...new Map(places.map((p) => [p.id, p])).values()];
  return unique.sort((a, b) => Number(b.category === "주소") - Number(a.category === "주소"));
}
