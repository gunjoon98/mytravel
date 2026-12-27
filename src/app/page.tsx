import { Suspense } from "react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { UserName } from "@/components/auth/UserName";
import { TripList } from "@/components/trip/TripList";

export default function Home() {
  return (
    <>
      <header className="flex h-14 items-center justify-between gap-4 border-b border-line px-5">
        <p className="text-xl font-extrabold tracking-tight text-ink italic">
          my<span className="text-brand">Travel</span>
        </p>
        <div className="flex min-w-0 items-center gap-2">
          {/* 이름은 요청 때 정해지므로 Suspense 안에서 읽음 */}
          <Suspense>
            <UserName />
          </Suspense>
          <LogoutButton />
        </div>
      </header>
      <TripList />
    </>
  );
}
