import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { purgeExpiredTrash, trashCutoff } from "@/lib/trash";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ groupId: string }> }
) {
  const { groupId } = await params;

  // 期限切れのゴミ箱を片付ける。失敗しても閲覧は止めない
  try {
    await purgeExpiredTrash(groupId);
  } catch (error) {
    console.error("[GET /api/groups] purge failed", error);
  }

  const cutoff = trashCutoff();
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      members: {
        where: { deletedAt: null },
        orderBy: { createdAt: "asc" },
      },
      expenses: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        include: { payer: true, splits: true },
      },
    },
  });
  if (!group) return NextResponse.json({ error: "not found" }, { status: 404 });

  const [trashedMembers, trashedExpenses] = await Promise.all([
    prisma.member.findMany({
      where: { groupId, deletedAt: { gte: cutoff } },
      orderBy: { deletedAt: "desc" },
    }),
    prisma.expense.findMany({
      where: { groupId, deletedAt: { gte: cutoff } },
      orderBy: { deletedAt: "desc" },
      include: { payer: true, splits: true },
    }),
  ]);

  return NextResponse.json({ ...group, trashedMembers, trashedExpenses });
}
