import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** Route Handler와 Server Component용. 요청마다 새로 만들어야 함 */
export async function createClient() {
  const store = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll(list) {
          try {
            list.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            // Server Component에서는 쿠키를 쓸 수 없음. 세션 갱신은 proxy가 맡음
          }
        },
      },
    },
  );
}
