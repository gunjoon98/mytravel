import type { Metadata } from "next";
import { Suspense } from "react";
import { TripDetail } from "@/components/trip/TripDetail";

export const metadata: Metadata = {
  title: "여행 일정 | myTrable",
};

export default function TripPage() {
  // 여행 id는 요청 때 정해지므로 Suspense 안에서 읽음
  return (
    <Suspense>
      <TripDetail />
    </Suspense>
  );
}
