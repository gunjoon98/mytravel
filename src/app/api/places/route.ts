import type { NextRequest } from "next/server";
import type { Place } from "@/components/trip/types";
import { createClient } from "@/lib/supabase/server";
import { findAddress, parseAddress } from "./address";
import { toJapanese } from "./terms";

// 무료 장소 검색: OpenStreetMap Nominatim (키 불필요)
// 이용 정책: 초당 1회 이하, 자동완성 금지, 앱 식별 User-Agent 필수
// https://operations.osmfoundation.org/policies/nominatim/
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "myTrable/0.1 (personal Japan trip planner)";

const CATEGORY_KO: Record<string, string> = {
  restaurant: "음식점",
  fast_food: "음식점",
  food_court: "음식점",
  cafe: "카페",
  bar: "바",
  pub: "바",
  station: "역",
  halt: "역",
  subway_entrance: "역 출구",
  bus_stop: "버스 정류장",
  aerodrome: "공항",
  hotel: "숙소",
  hostel: "숙소",
  guest_house: "숙소",
  motel: "숙소",
  attraction: "관광지",
  viewpoint: "전망 명소",
  tower: "타워",
  museum: "박물관",
  gallery: "미술관",
  theme_park: "테마파크",
  zoo: "동물원",
  aquarium: "수족관",
  place_of_worship: "절·신사",
  shrine: "신사",
  temple: "절",
  castle: "성",
  park: "공원",
  garden: "정원",
  mall: "쇼핑몰",
  department_store: "백화점",
  supermarket: "마트",
  convenience: "편의점",
  marketplace: "시장",
  onsen: "온천",
  hot_spring: "온천",
  locality: "지역",
  neighbourhood: "동네",
  suburb: "지역",
  quarter: "지역",
  city: "도시",
  town: "도시",
};

type NominatimResult = {
  osm_type: string;
  osm_id: number;
  name?: string;
  display_name: string;
  type: string;
  category?: string;
  lat: string;
  lon: string;
};

async function lookup(q: string): Promise<NominatimResult[]> {
  const url = new URL(NOMINATIM);
  url.search = new URLSearchParams({
    q,
    format: "jsonv2",
    limit: "10",
    countrycodes: "jp",
    "accept-language": "ko",
  }).toString();
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

export async function GET(request: NextRequest) {
  // proxy.ts를 거치지 않는 경우에도 외부인이 검색 서버를 쓰지 못하게 함
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) {
    return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }
  const { data: isMember, error: memberError } = await supabase.rpc("is_member");
  if (memberError) {
    return Response.json({ error: "권한을 확인하지 못했습니다. 잠시 후 다시 검색하세요." }, { status: 502 });
  }
  if (!isMember) {
    return Response.json({ error: "사용 권한이 없는 계정입니다." }, { status: 403 });
  }

  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) {
    return Response.json({ error: "검색어를 두 글자 이상 입력하세요." }, { status: 400 });
  }

  const address = parseAddress(q);
  let addressFailed = false;
  if (address) {
    const places = await findAddress(address).catch(() => {
      addressFailed = true;
      return [];
    });
    if (places.length > 0) {
      return Response.json({ places }, { headers: { "Cache-Control": "private, max-age=86400" } });
    }
  }

  const rewrite = toJapanese(q);
  if (rewrite.kind === "needsArea") {
    return Response.json(
      { error: `지역을 함께 입력하세요. 예: 아사쿠사 ${q}` },
      { status: 400 },
    );
  }

  let raw: NominatimResult[];
  try {
    raw = await lookup(q);
    if (raw.length === 0 && rewrite.kind === "query") {
      // 초당 1회 정책을 지키며 일본어 이름으로 한 번 더
      await new Promise((resolve) => setTimeout(resolve, 1100));
      raw = await lookup(rewrite.query);
    }
    // 주소 서버 장애를 "결과 없음"으로 보여주지 않음
    if (raw.length === 0 && addressFailed) throw new Error("address lookup failed");
  } catch {
    return Response.json(
      { error: "장소 검색 서버에 연결하지 못했습니다. 잠시 후 다시 검색하세요." },
      { status: 502 },
    );
  }

  const places: Place[] = raw.map((r) => {
    const parts = r.display_name.split(",").map((s) => s.trim());
    const name = r.name || parts[0];
    const rest = parts[0] === name ? parts.slice(1) : parts;
    return {
      id: `${r.osm_type}${r.osm_id}`,
      name,
      // 국가·우편번호를 뺀 지역 정보를 큰 단위부터 짧게
      address: rest
        .filter((p) => p !== "일본" && !/^\d{3}-?\d{4}$/.test(p))
        .reverse()
        .slice(0, 4)
        .join(" "),
      category: CATEGORY_KO[r.type] ?? CATEGORY_KO[r.category ?? ""] ?? "장소",
      lat: Number(r.lat),
      lon: Number(r.lon),
    };
  });

  return Response.json(
    { places },
    { headers: { "Cache-Control": "private, max-age=86400" } },
  );
}
