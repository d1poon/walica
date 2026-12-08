import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOpenGroup } from "@/lib/group-guard";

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
    where: { id: memberId, groupId },
    select: { id: true },
  });
  if (!member) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const hasExpenses = await prisma.expense.findFirst({
    where: { payerId: memberId },
    select: { id: true },
  });
  const hasSplits = await prisma.expenseSplit.findFirst({
    where: { memberId },
    select: { id: true },
  });

  if (hasExpenses || hasSplits) {
    return NextResponse.json(
      { error: "支払いがあるメンバーは削除できません" },
      { status: 400 }
    );
  }

  await prisma.member.delete({ where: { id: memberId } });
  return NextResponse.json({ ok: true });
}
