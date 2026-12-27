"use client";

import { useState } from "react";
import { primaryButton } from "@/components/trip/ui";
import { createClient } from "@/lib/supabase/client";

const input =
  "mt-1 h-12 w-full rounded-lg border border-line px-4 outline-none placeholder:text-muted focus:border-brand";

/** 성공하면 null, 실패하면 보여 줄 문구 */
async function signIn(email: string, password: string): Promise<string | null> {
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "invalid_credentials") return "이메일 또는 비밀번호가 맞지 않습니다.";
    if (error.status === 429) return "시도가 너무 많습니다. 잠시 후 다시 로그인하세요.";
    return "로그인하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도하세요.";
  }

  const { data: isMember, error: memberError } = await supabase.rpc("is_member");
  if (isMember === true) return null;
  await supabase.auth.signOut({ scope: "local" });
  return memberError
    ? "권한을 확인하지 못했습니다. 잠시 후 다시 시도하세요."
    : "아직 사용 권한이 없는 계정입니다. 관리자에게 등록을 요청하세요.";
}

export function LoginForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    const message = await signIn(String(form.get("email")).trim(), String(form.get("password"))).catch(
      () => "로그인하지 못했습니다. 잠시 후 다시 시도하세요.",
    );
    if (message === null) {
      // 전체 새로고침으로 이전 사용자의 메모리 데이터를 비움
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- 전체 새로고침으로 메모리를 비움
      window.location.assign("/");
      return;
    }
    setError(message);
    setBusy(false);
  }

  return (
    // method="post": 스크립트가 준비되기 전에 제출해도 비밀번호가 주소에 남지 않게 함
    <form method="post" onSubmit={submit} className="mt-8 flex flex-col gap-4">
      <label className="text-sm font-medium">
        이메일
        <input name="email" type="email" autoComplete="username" required className={input} />
      </label>
      <label className="text-sm font-medium">
        비밀번호
        <input name="password" type="password" autoComplete="current-password" required className={input} />
      </label>
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={primaryButton}>
        {busy ? "로그인 중" : "로그인"}
      </button>
    </form>
  );
}
