"use client";

import { signOut } from "@/lib/supabase/client";
import { dismissAll, retryAll, useProblem, type Problem } from "./store";

const MESSAGES: Record<Problem, { text: string; action: string; run: () => void }> = {
  load: { text: "여행을 불러오지 못했어요.", action: "다시 시도", run: retryAll },
  save: { text: "저장하지 못해 되돌렸어요.", action: "다시 저장", run: retryAll },
  gone: { text: "다른 친구가 이미 삭제했어요.", action: "확인", run: dismissAll },
  denied: { text: "사용 권한이 없어요.", action: "다시 로그인", run: signOut },
};

/** 불러오기·저장에 실패했을 때 화면 위에 뜨는 안내 */
export function SyncBanner() {
  const problem = useProblem();
  if (!problem) return null;
  const { text, action, run } = MESSAGES[problem];
  return (
    <div
      role="alert"
      className="fixed inset-x-0 top-0 z-40 mx-auto flex w-full max-w-[480px] items-center gap-3 bg-ink px-5 py-2 text-sm text-white"
    >
      <p className="flex-1">{text}</p>
      <button type="button" onClick={run} className="h-11 shrink-0 font-bold underline underline-offset-4">
        {action}
      </button>
    </div>
  );
}
