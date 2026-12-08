import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOpenGroup } from "@/lib/group-guard";
import { trashCutoff } from "@/lib/trash";

/** ゴミ箱の支出を元に戻す */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ groupId: string; expenseId: string }> }
) {
  const { groupId, expenseId } = await params;

  const guard = await requireOpenGroup(groupId);
  if (!guard.ok) return guard.response;

  // URL の groupId に属し、保存期間内のゴミ箱にあるものだけを対象にする
  const expense = await prisma.expense.findFirst({
    where: { id: expenseId, groupId, deletedAt: { gte: trashCutoff() } },
    select: { payerId: true, splits: { select: { memberId: true } } },
  });
  if (!expense) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  // 支払者・分担者がゴミ箱にいれば一緒に戻す。
  // 戻さないと、有効な支出がゴミ箱のメンバーを参照する状態になり精算が合わなくなる
  const memberIds = Array.from(
    new Set([expense.payerId, ...expense.splits.map((s) => s.memberId)])
  );
  const [restoredMembers] = await prisma.$transaction([
    prisma.member.updateMany({
      where: { groupId, id: { in: memberIds }, deletedAt: { not: null } },
      data: { deletedAt: null },
    }),
    prisma.expense.update({
      where: { id: expenseId },
      data: { deletedAt: null },
    }),
  ]);

  return NextResponse.json({ ok: true, restoredMembers: restoredMembers.count });
}
