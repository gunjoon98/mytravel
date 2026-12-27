import type { Metadata, Viewport } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { SyncBanner } from "@/components/trip/SyncBanner";
import "./globals.css";

export const metadata: Metadata = {
  title: "myTrable",
  description: "나의 일본여행",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="antialiased">
      <body className="font-sans">
        {/* 모바일 전용: 넓은 화면에서도 휴대폰 폭으로 가운데에 */}
        <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-white">
          <SyncBanner />
          {children}
        </div>
      </body>
    </html>
  );
}
