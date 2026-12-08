import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseExpenseInput } from "@/lib/expense-input";
import { requireOpenGroup } from "@/lib/group-guard";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ groupId: string }> }
) {
  const { groupId } = await params;

  const guard = await requireOpenGroup(groupId);
  if (!guard.ok) return guard.response;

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

  const expense = await prisma.expense.create({
    data: {
      description,
      amount,
      groupId,
      payerId,
      splits: { create: splits },
    },
    include: { payer: true, splits: true },
  });

  return NextResponse.json(expense);
}
