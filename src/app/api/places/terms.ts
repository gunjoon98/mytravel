// OpenStreetMap의 일본 가게는 대부분 일본어로만 등록돼 있어, 자주 찾는 한국어 단어를 일본어로 바꿈

const FOODS: Record<string, string> = {
  라멘: "ラーメン",
  라면: "ラーメン",
  츠케멘: "つけ麺",
  스시: "寿司",
  초밥: "寿司",
  회전초밥: "回転寿司",
  우동: "うどん",
  소바: "そば",
  야키토리: "焼き鳥",
  꼬치: "焼き鳥",
  꼬치구이: "焼き鳥",
  야키니쿠: "焼肉",
  돈카츠: "とんかつ",
  돈까스: "とんかつ",
  규카츠: "牛かつ",
  규동: "牛丼",
  텐동: "天丼",
  덴푸라: "天ぷら",
  튀김: "天ぷら",
  장어: "うなぎ",
  장어덮밥: "うなぎ",
  카레: "カレー",
  오코노미야키: "お好み焼き",
  몬자야키: "もんじゃ",
  타코야키: "たこ焼き",
  샤브샤브: "しゃぶしゃぶ",
  스키야키: "すき焼き",
  이자카야: "居酒屋",
  술집: "居酒屋",
  카페: "カフェ",
  커피: "コーヒー",
  빵집: "ベーカリー",
  음식점: "レストラン",
  맛집: "レストラン",
  식당: "レストラン",
  레스토랑: "レストラン",
};

const CHAINS: Record<string, string> = {
  이치란: "一蘭",
  잇푸도: "一風堂",
  스시로: "スシロー",
  쿠라스시: "くら寿司",
  하마스시: "はま寿司",
  요시노야: "吉野家",
  마츠야: "松屋",
  스키야: "すき家",
  사이제리야: "サイゼリヤ",
  코메다커피: "コメダ珈琲店",
  돈키호테: "ドン・キホーテ",
};

export type Rewrite =
  | { kind: "none" }
  /** 음식 종류만 있어 전국에서 찾게 되는 검색어 */
  | { kind: "needsArea" }
  | { kind: "query"; query: string };

/** "스시로 신주쿠" → "신주쿠 スシロー". 지역을 앞에 두어야 결과가 잘 나옴 */
export function toJapanese(q: string): Rewrite {
  const rest: string[] = [];
  const names = new Set<string>();
  let hasChain = false;

  for (const word of q.split(/\s+/)) {
    if (Object.hasOwn(CHAINS, word)) {
      names.add(CHAINS[word]);
      hasChain = true;
    } else if (Object.hasOwn(FOODS, word)) {
      names.add(FOODS[word]);
    } else {
      rest.push(word);
    }
  }

  if (names.size === 0) return { kind: "none" };
  if (rest.length === 0 && !hasChain) return { kind: "needsArea" };
  return { kind: "query", query: [...rest, ...names].join(" ") };
}
