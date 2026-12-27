import { createClient } from "@/lib/supabase/server";

/** 로그인한 사람의 이름. 불러오지 못하면 표시하지 않음 */
export async function UserName() {
  const supabase = await createClient();
  const { data: name, error } = await supabase.rpc("my_name");
  if (error) console.error("이름을 불러오지 못함:", error.message);
  if (!name) return null;
  return (
    <p className="flex min-w-0 text-sm text-body">
      <span className="truncate font-bold text-ink">{name}</span>
      <span className="shrink-0">님</span>
    </p>
  );
}
