import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOpenGroup } from "@/lib/group-guard";
import { trashCutoff } from "@/lib/trash";

/** ゴミ箱のメンバーを元に戻す */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ groupId: string; memberId: string }> }
) {
  const { groupId, memberId } = await params;

  const guard = await requireOpenGroup(groupId);
  if (!guard.ok) return guard.response;

  // URL の groupId に属し、保存期間内のゴミ箱にあるものだけを対象にする
  const result = await prisma.member.updateMany({
    where: { id: memberId, groupId, deletedAt: { gte: trashCutoff() } },
    data: { deletedAt: null },
  });
  if (result.count === 0) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
