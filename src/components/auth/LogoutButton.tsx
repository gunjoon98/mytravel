"use client";

import { signOut } from "@/lib/supabase/client";

export function LogoutButton() {
  return (
    <button type="button" onClick={signOut} className="-mr-2 h-11 shrink-0 px-2 text-sm text-muted">
      로그아웃
    </button>
  );
}
