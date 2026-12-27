import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** 세션 갱신과 로그인 화면 안내. 실제 데이터 권한은 DB의 RLS가 지킴 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list, headers) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // 만료된 토큰은 여기서 갱신됨
  const { data } = await supabase.auth.getClaims();
  const { pathname } = request.nextUrl;
  if (data?.claims || pathname === "/login") return response;

  const denied = pathname.startsWith("/api/")
    ? NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 })
    : NextResponse.redirect(new URL("/login", request.url));
  // 만료 세션을 지우는 쿠키도 함께 전달
  response.cookies.getAll().forEach((cookie) => denied.cookies.set(cookie));
  denied.headers.set("Cache-Control", "private, no-store");
  return denied;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
