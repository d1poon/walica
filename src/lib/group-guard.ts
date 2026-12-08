import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * グループの存在と「まだ精算を締めていないこと」を確認する。
 *
 * 締め（closedAt）後も支出やメンバーを書き換えられると、
 * 参加者が確認し終えた精算結果が後から変わってしまう。
 * 書き込み系のルートはすべてこのガードを通す。
 */
export async function requireOpenGroup(
  groupId: string
): Promise<{ ok: true } | { ok: false; response: NextResponse }> {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: { id: true, closedAt: true },
  });

  if (!group) {
    return {
      ok: false,
      response: NextResponse.json({ error: "not found" }, { status: 404 }),
    };
  }

  if (group.closedAt) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "このグループは精算済みのため変更できません" },
        { status: 409 }
      ),
    };
  }

  return { ok: true };
}
