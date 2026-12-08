import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOpenGroup } from "@/lib/group-guard";
import { isMemberInActiveExpense } from "@/lib/trash";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ groupId: string; memberId: string }> }
) {
  const { groupId, memberId } = await params;

  const guard = await requireOpenGroup(groupId);
  if (!guard.ok) return guard.response;

  // メンバーが URL の groupId に属していることを確認する。
  // 確認しないと member の ID だけで他グループのメンバーを削除できてしまう（IDOR）
  const member = await prisma.member.findFirst({
    where: { id: memberId, groupId, deletedAt: null },
    select: { id: true },
  });
  if (!member) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  // ゴミ箱の支出にだけ関わっているメンバーは削除してよい（支出を戻すときに一緒に戻る）
  if (await isMemberInActiveExpense(groupId, memberId)) {
    return NextResponse.json(
      { error: "支払いがあるメンバーは削除できません" },
      { status: 400 }
    );
  }

  // 完全には消さずゴミ箱に入れる
  await prisma.member.update({
    where: { id: memberId },
    data: { deletedAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}
