import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseExpenseInput } from "@/lib/expense-input";
import { requireOpenGroup } from "@/lib/group-guard";

/**
 * 支出が URL の groupId に属していることを確認する。
 *
 * これを確認しないと、expense の ID だけを知っていれば
 * 他グループの支出を削除・改ざんできてしまう（IDOR）。
 * URL の groupId は capability token なので、必ず突き合わせる。
 */
async function findExpenseInGroup(groupId: string, expenseId: string) {
  return prisma.expense.findFirst({
    where: { id: expenseId, groupId },
    select: { id: true },
  });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ groupId: string; expenseId: string }> }
) {
  const { groupId, expenseId } = await params;

  const guard = await requireOpenGroup(groupId);
  if (!guard.ok) return guard.response;

  const expense = await findExpenseInGroup(groupId, expenseId);
  if (!expense) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  // split を消してから expense を消す。途中で失敗して split だけ残らないよう 1 トランザクションにする
  await prisma.$transaction([
    prisma.expenseSplit.deleteMany({ where: { expenseId } }),
    prisma.expense.delete({ where: { id: expenseId } }),
  ]);

  return NextResponse.json({ ok: true });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ groupId: string; expenseId: string }> }
) {
  const { groupId, expenseId } = await params;

  const guard = await requireOpenGroup(groupId);
  if (!guard.ok) return guard.response;

  const existing = await findExpenseInGroup(groupId, expenseId);
  if (!existing) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const parsed = await parseExpenseInput(groupId, body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }
  const { description, amount, payerId, splits } = parsed.value;

  // 旧 split の削除と更新を 1 トランザクションにする。
  // 分けると、update が失敗したとき split が消えたままの支出が残る
  const [, expense] = await prisma.$transaction([
    prisma.expenseSplit.deleteMany({ where: { expenseId } }),
    prisma.expense.update({
      where: { id: expenseId },
      data: {
        description,
        amount,
        payerId,
        splits: { create: splits },
      },
      include: { payer: true, splits: true },
    }),
  ]);

  return NextResponse.json(expense);
}
