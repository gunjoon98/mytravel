"use client";

import "leaflet/dist/leaflet.css";
import "maplibre-gl/dist/maplibre-gl.css";
import L from "leaflet";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { useEffect, useRef } from "react";
import { loadMapStyle } from "./mapStyle";
import { dayColor, listColor, slotTime, type Entry, type Place, type PlaceList } from "./types";

// 아무 일정도 없을 때 보여줄 곳: 도쿄
const DEFAULT_CENTER: L.LatLngExpression = [35.6812, 139.7671];

function hasWebGL(): boolean {
  return document.createElement("canvas").getContext("webgl2") !== null;
}

/** 한국어·영어 지도를 깔고, 쓸 수 없으면 현지어로만 나오는 이미지 지도로 대신함 */
async function addBaseMap(map: L.Map, signal: AbortSignal) {
  try {
    if (!hasWebGL()) throw new Error("WebGL을 쓸 수 없음");
    const style = await loadMapStyle(signal);
    if (signal.aborted) return;
    // 저작권 표시는 지도 데이터에 적힌 것을 플러그인이 넣어 줌
    maplibreGL({ style }).addTo(map);
  } catch (error) {
    if (signal.aborted) return;
    console.warn("한국어 지도를 불러오지 못해 기본 지도를 씀", error);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
  }
}

function fit(map: L.Map, points: L.LatLng[], instant: boolean) {
  if (points.length === 0) return;
  map.fitBounds(L.latLngBounds(points), {
    paddingTopLeft: [32, 48],
    paddingBottomRight: [32, 36],
    maxZoom: 15,
    // 처음에는 일정·리스트 순서로 연달아 맞추는데, 움직이는 중에는 다음 이동이 무시됨
    ...(instant && { animate: false }),
  });
}

/** 장소 이름은 외부 데이터이므로 HTML이 아닌 글자로만 넣음 */
function listPopup(map: L.Map, list: PlaceList, place: Place, onAdd?: (place: Place) => void): HTMLElement {
  const root = document.createElement("div");
  const name = document.createElement("strong");
  name.textContent = place.name;
  const from = document.createElement("div");
  from.textContent = list.name;
  root.append(name, from);
  if (onAdd) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "popup-add";
    button.textContent = "일정에 추가";
    button.addEventListener("click", () => {
      map.closePopup();
      onAdd(place);
    });
    root.append(button);
  }
  return root;
}

export type DayGroup = { day: number; entries: Entry[] };

export default function TripMap({
  groups,
  lists,
  onAddPlace,
}: {
  groups: DayGroup[];
  /** 일정과 함께 표시할 장소 리스트 */
  lists: PlaceList[];
  /** 있으면 리스트 장소의 팝업에 '일정에 추가' 버튼이 나옴 */
  onAddPlace?: (place: Place) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const listLayerRef = useRef<L.LayerGroup | null>(null);
  const entryPointsRef = useRef<L.LatLng[]>([]);
  /** 마지막으로 그린 리스트별 장소 수. null이면 지도를 막 만든 상태 */
  const drawnRef = useRef<Map<string, number> | null>(null);
  const onAddPlaceRef = useRef(onAddPlace);

  useEffect(() => {
    onAddPlaceRef.current = onAddPlace;
  });

  // 지도는 한 번만 만들고, 화면을 떠날 때 정리
  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, {
      center: DEFAULT_CENTER,
      zoom: 11,
      maxZoom: 19,
      zoomControl: false,
      attributionControl: false,
    });
    // 아래쪽은 일정 패널이 덮으므로 저작권 표시는 위에 둠
    L.control.attribution({ position: "topright", prefix: false }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    listLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const abort = new AbortController();
    void addBaseMap(map, abort.signal);

    return () => {
      abort.abort();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      listLayerRef.current = null;
      drawnRef.current = null;
    };
  }, []);

  // 일정이나 보는 날짜가 바뀌면 핀과 선을 다시 그림
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const all: L.LatLng[] = [];

    for (const { day, entries } of groups) {
      const color = dayColor(day);
      const points = entries.map((e) => L.latLng(e.place.lat, e.place.lon));
      all.push(...points);
      if (points.length > 1) {
        L.polyline(points, { color, weight: 3, opacity: 0.7, dashArray: "7 7" }).addTo(layer);
      }
      entries.forEach((e, i) => {
        const icon = L.divIcon({
          className: "map-pin",
          html: `<span style="background:${color}"><b>${i + 1}</b></span>`,
          iconSize: [28, 28],
          iconAnchor: [14, 33],
          popupAnchor: [0, -32],
        });
        // 장소 이름은 외부 데이터이므로 HTML이 아닌 글자로만 넣음
        const popup = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = e.place.name;
        popup.append(name, ` ${slotTime(e.start)}`);
        L.marker(points[i], { icon, title: `${day}일차 ${i + 1}. ${e.place.name}` })
          .bindPopup(popup, { closeButton: false })
          .addTo(layer);
      });
    }

    entryPointsRef.current = all;
    fit(map, all, drawnRef.current === null);
  }, [groups]);

  // 장소 리스트 핀. 위의 일정 effect 다음에 실행되어야 함
  useEffect(() => {
    const map = mapRef.current;
    const layer = listLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const points: L.LatLng[] = [];

    for (const list of lists) {
      for (const place of list.places) {
        const point = L.latLng(place.lat, place.lon);
        points.push(point);
        const icon = L.divIcon({
          className: "list-pin",
          html: `<span style="background:${listColor(list)}"></span>`,
          iconSize: [28, 28],
          popupAnchor: [0, -8],
        });
        // 일정 핀이 항상 위에 오도록 뒤로 보냄
        L.marker(point, { icon, title: `${list.name}: ${place.name}`, zIndexOffset: -1000 })
          .bindPopup(() => listPopup(map, list, place, onAddPlaceRef.current), { closeButton: false })
          .addTo(layer);
      }
    }

    // 리스트를 켜거나 장소를 넣었을 때만 지도를 맞추고, 끄거나 뺄 때는 그대로 둠
    const drawn = drawnRef.current;
    const grew = lists.some((l) => l.places.length > (drawn?.get(l.id) ?? 0));
    if (grew) fit(map, [...entryPointsRef.current, ...points], drawn === null);
    drawnRef.current = new Map(lists.map((l) => [l.id, l.places.length]));
  }, [lists]);

  return <div ref={containerRef} className="size-full" aria-label="여행 동선 지도" role="region" />;
}
