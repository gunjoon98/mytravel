import { createBrowserClient } from "@supabase/ssr";

/** 브라우저용. 여러 번 불러도 같은 클라이언트를 돌려줌 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}

/** 이 기기에서만 로그아웃. 전체 새로고침으로 메모리에 남은 여행 데이터도 비움 */
export async function signOut() {
  await createClient().auth.signOut({ scope: "local" });
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- 전체 새로고침으로 메모리를 비움
  window.location.assign("/login");
}
