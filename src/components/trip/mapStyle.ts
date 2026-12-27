import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";

// 무료 벡터 지도(키 불필요). 글자를 브라우저에서 그리므로 언어를 고를 수 있음
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

/** 한국어와 영어를 함께, 없으면 있는 쪽만, 둘 다 없으면 현지어 */
function nameLabel(separator: string): ExpressionSpecification {
  return [
    "let",
    "ko",
    ["coalesce", ["get", "name:ko"], ""],
    "en",
    ["coalesce", ["get", "name:en"], ["get", "name_en"], ["get", "name:latin"], ""],
    [
      "case",
      ["all", ["!=", ["var", "ko"], ""], ["!=", ["var", "en"], ""], ["!=", ["var", "ko"], ["var", "en"]]],
      ["concat", ["var", "ko"], separator, ["var", "en"]],
      ["!=", ["var", "ko"], ""],
      ["var", "ko"],
      ["!=", ["var", "en"], ""],
      ["var", "en"],
      ["coalesce", ["get", "name"], ""],
    ],
  ];
}

export async function loadMapStyle(signal: AbortSignal): Promise<StyleSpecification> {
  const res = await fetch(STYLE_URL, { signal });
  if (!res.ok) throw new Error(`지도 스타일 응답 ${res.status}`);
  const style = (await res.json()) as StyleSpecification;

  for (const layer of style.layers) {
    // 도로 번호(ref)처럼 이름이 아닌 글자는 그대로 둠
    if (layer.type !== "symbol" || !JSON.stringify(layer.layout?.["text-field"] ?? "").includes("name")) continue;
    // 도로·강을 따라가는 글자는 줄을 바꿀 수 없어 한 줄로 이음
    const placement = layer.layout?.["symbol-placement"] ?? "point";
    layer.layout = { ...layer.layout, "text-field": nameLabel(placement === "point" ? "\n" : " ") };
  }
  return style;
}
