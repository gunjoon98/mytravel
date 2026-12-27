import { LogoutButton } from "@/components/auth/LogoutButton";
import { TripList } from "@/components/trip/TripList";

export default function Home() {
  return (
    <>
      <header className="flex h-14 items-center justify-between border-b border-line px-5">
        <p className="text-xl font-extrabold tracking-tight text-ink italic">
          my<span className="text-brand">Trable</span>
        </p>
        <LogoutButton />
      </header>
      <TripList />
    </>
  );
}
