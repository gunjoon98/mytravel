import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "로그인 | myTrable",
};

export default function LoginPage() {
  return (
    <main className="flex flex-1 flex-col justify-center px-5 pb-24">
      <h1 className="text-3xl font-extrabold tracking-tight text-ink italic">
        my<span className="text-brand">Trable</span>
      </h1>
      <p className="mt-2 text-sm text-muted">초대받은 친구만 사용할 수 있어요.</p>
      <LoginForm />
    </main>
  );
}
