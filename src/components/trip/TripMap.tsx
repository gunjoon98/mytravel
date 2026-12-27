"use client";

import "leaflet/dist/leaflet.css";
import "maplibre-gl/dist/maplibre-gl.css";
import L from "leaflet";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { useEffect, useRef } from "react";
import { loadMapStyle } from "./mapStyle";
import {
  BOOKING_LABEL,
  dayColor,
  listColor,
  slotTime,
  type Booking,
  type Entry,
  type Place,
  type PlaceList,
} from "./types";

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

/** 이름이 같은 다른 지점이 나오지 않도록 주소도 함께 검색 */
function searchLink(place: Place): HTMLElement {
  const link = document.createElement("a");
  link.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name} ${place.address}`)}`;
  link.target = "_blank";
  link.rel = "noreferrer";
  link.className = "popup-search";
  link.textContent = "구글 지도에서 검색";
  return link;
}

/** 예약이 필요한 핀의 배지·팝업 문구·title. 필요 없거나 완료했으면 아무것도 붙지 않음 */
const PIN_BADGE = '<i class="pin-badge">!</i>';

function bookingNote(booking?: Booking): HTMLElement[] {
  if (booking !== "needed") return [];
  const note = document.createElement("div");
  note.className = "popup-booking";
  note.textContent = BOOKING_LABEL.needed;
  return [note];
}

function pinTitle(title: string, booking?: Booking): string {
  return booking === "needed" ? `${title} (${BOOKING_LABEL.needed})` : title;
}

/** 장소 이름은 외부 데이터이므로 HTML이 아닌 글자로만 넣음 */
function listPopup(map: L.Map, list: PlaceList, place: Place, onAdd?: (place: Place) => void): HTMLElement {
  const root = document.createElement("div");
  const name = document.createElement("strong");
  name.textContent = place.name;
  const from = document.createElement("div");
  from.textContent = list.name;
  root.append(name, from, ...bookingNote(place.booking));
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
  root.append(searchLink(place));
  return root;
}

export type DayGroup = { day: number; entries: Entry[] };

export default function TripMap({
  groups,
  lists,
  bookingOnly,
  onAddPlace,
}: {
  groups: DayGroup[];
  /** 일정과 함께 표시할 장소 리스트 */
  lists: PlaceList[];
  /** 예약이 필요한 핀만 표시. 일정 번호가 바뀌지 않도록 groups를 거르지 않고 여기서 숨김 */
  bookingOnly: boolean;
  /** 있으면 리스트 장소의 팝업에 '일정에 추가' 버튼이 나옴 */
  onAddPlace?: (place: Place) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const listLayerRef = useRef<L.LayerGroup | null>(null);
  const entryPointsRef = useRef<L.LatLng[]>([]);
  const listPointsRef = useRef<L.LatLng[]>([]);
  /** 마지막으로 그린 리스트별 장소 수. null이면 지도를 막 만든 상태 */
  const drawnRef = useRef<Map<string, number> | null>(null);
  /** 마지막으로 그린 bookingOnly. null이면 지도를 막 만든 상태 */
  const drawnFilterRef = useRef<boolean | null>(null);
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
      drawnFilterRef.current = null;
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
      if (!bookingOnly && points.length > 1) {
        L.polyline(points, { color, weight: 3, opacity: 0.7, dashArray: "7 7" }).addTo(layer);
      }
      entries.forEach((e, i) => {
        const needed = e.booking === "needed";
        if (bookingOnly && !needed) return;
        all.push(points[i]);
        const icon = L.divIcon({
          className: "map-pin",
          html: `<span style="background:${color}"><b>${i + 1}</b></span>${needed ? PIN_BADGE : ""}`,
          iconSize: [28, 28],
          iconAnchor: [14, 33],
          popupAnchor: [0, -32],
        });
        // 장소 이름은 외부 데이터이므로 HTML이 아닌 글자로만 넣음
        const popup = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = e.place.name;
        popup.append(name, ` ${slotTime(e.start)}`, ...bookingNote(e.booking), searchLink(e.place));
        L.marker(points[i], {
          icon,
          title: pinTitle(`${day}일차 ${i + 1}. ${e.place.name}`, e.booking),
          zIndexOffset: needed ? 500 : 0,
        })
          .bindPopup(popup, { closeButton: false })
          .addTo(layer);
      });
    }

    entryPointsRef.current = all;
    // 필터를 켜고 끌 때는 아래 리스트 effect가 리스트 핀까지 한 번에 맞춤
    const filterChanged = drawnFilterRef.current !== null && drawnFilterRef.current !== bookingOnly;
    // 필터가 켜져 있으면 남는 일정 핀이 적어 한 곳만 확대되므로 리스트 핀도 함께 맞춤
    const shown = bookingOnly ? [...all, ...listPointsRef.current] : all;
    if (!filterChanged) fit(map, shown, drawnRef.current === null);
  }, [groups, bookingOnly]);

  // 장소 리스트 핀. 위의 일정 effect 다음에 실행되어야 함
  useEffect(() => {
    const map = mapRef.current;
    const layer = listLayerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const points: L.LatLng[] = [];

    for (const list of lists) {
      for (const place of list.places) {
        const needed = place.booking === "needed";
        if (bookingOnly && !needed) continue;
        const point = L.latLng(place.lat, place.lon);
        points.push(point);
        const icon = L.divIcon({
          className: "list-pin",
          html: `<span style="background:${listColor(list)}"></span>${needed ? PIN_BADGE : ""}`,
          iconSize: [28, 28],
          popupAnchor: [0, -8],
        });
        // 일정 핀이 항상 위에 오도록 뒤로 보냄
        L.marker(point, {
          icon,
          title: pinTitle(`${list.name}: ${place.name}`, place.booking),
          zIndexOffset: needed ? -500 : -1000,
        })
          .bindPopup(() => listPopup(map, list, place, onAddPlaceRef.current), { closeButton: false })
          .addTo(layer);
      }
    }

    listPointsRef.current = points;
    // 리스트를 켜거나 장소를 넣었을 때, 필터를 바꿨을 때만 지도를 맞추고, 끄거나 뺄 때는 그대로 둠
    const drawn = drawnRef.current;
    const grew = lists.some((l) => l.places.length > (drawn?.get(l.id) ?? 0));
    const filterChanged = drawnFilterRef.current !== null && drawnFilterRef.current !== bookingOnly;
    if (grew || filterChanged) fit(map, [...entryPointsRef.current, ...points], drawn === null);
    drawnRef.current = new Map(lists.map((l) => [l.id, l.places.length]));
    drawnFilterRef.current = bookingOnly;
  }, [lists, bookingOnly]);

  return <div ref={containerRef} className="size-full" aria-label="여행 동선 지도" role="region" />;
}
