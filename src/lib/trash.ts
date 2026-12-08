import { prisma } from "@/lib/prisma";

/**
 * ゴミ箱（論理削除）の共通処理。
 *
 * walica は URL を知っている人なら誰でも削除できる。
 * Neon の無料枠は 6 時間分しか DB を巻き戻せないため、
 * 誤操作や荒らしで消えたデータをアプリ側で戻せるようにしている。
 *
 * 守っている不変条件:
 *   - 有効な支出は、有効なメンバーだけを支払者・分担者に持つ
 *     （メンバー削除は有効な支出に関わっていないときだけ許可し、
 *       支出を戻すときは関わるメンバーも一緒に戻す）
 */

/** ゴミ箱に残しておく日数。これを過ぎると完全に削除する */
export const TRASH_RETENTION_DAYS = 30;

/** これより前にゴミ箱に入ったものは期限切れ */
export function trashCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() - TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

/**
 * 期限切れのゴミ箱の中身を完全に削除する。
 * グループを開いたときに呼ぶので、定期実行の仕組みはいらない。
 */
export async function purgeExpiredTrash(groupId: string): Promise<void> {
  const cutoff = trashCutoff();

  const expired = await prisma.expense.findMany({
    where: { groupId, deletedAt: { lt: cutoff } },
    select: { id: true },
  });
  const expiredIds = expired.map((e) => e.id);

  await prisma.$transaction([
    prisma.expenseSplit.deleteMany({ where: { expenseId: { in: expiredIds } } }),
    prisma.expense.deleteMany({ where: { id: { in: expiredIds } } }),
    // 支出から参照されているメンバーは外部キーで消せないので、参照が無いものだけ消す。
    // 参照しているのはゴミ箱の支出だけなので、それが期限切れになった後の回で消える
    prisma.member.deleteMany({
      where: {
        groupId,
        deletedAt: { lt: cutoff },
        paidExpenses: { none: {} },
        splits: { none: {} },
      },
    }),
  ]);
}

/** メンバーが有効な支出（支払者または分担者）に関わっているか */
export async function isMemberInActiveExpense(
  groupId: string,
  memberId: string
): Promise<boolean> {
  const found = await prisma.expense.findFirst({
    where: {
      groupId,
      deletedAt: null,
      OR: [{ payerId: memberId }, { splits: { some: { memberId } } }],
    },
    select: { id: true },
  });
  return found !== null;
}
