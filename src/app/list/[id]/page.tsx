import type { Metadata } from "next";
import { Suspense } from "react";
import { PlaceListDetail } from "@/components/trip/PlaceListDetail";

export const metadata: Metadata = {
  title: "장소 리스트 | myTravel",
};

export default function PlaceListPage() {
  // 리스트 id는 요청 때 정해지므로 Suspense 안에서 읽음
  return (
    <Suspense>
      <PlaceListDetail />
    </Suspense>
  );
}
