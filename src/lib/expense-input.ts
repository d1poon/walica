import { prisma } from "@/lib/prisma";
import {
  MAX_DESCRIPTION_LENGTH,
  sanitizeAmount,
  sanitizeId,
  sanitizeSplitAmount,
  sanitizeText,
} from "@/lib/validation";

export type ExpenseSplitInput = { memberId: string; amount: number };

export type ExpenseInput = {
  description: string;
  amount: number;
  payerId: string;
  splits: ExpenseSplitInput[];
};

export type ParseResult =
  | { ok: true; value: ExpenseInput }
  | { ok: false; error: string; status: number };

/**
 * 支出の作成・更新リクエストを検証する。
 *
 * 重要: payerId と splits の memberId が **そのグループに所属しているか** を必ず確認する。
 * これを確認しないと、別グループのメンバー ID を差し込んでグループを跨いだ
 * データを作れてしまう（グループ ID は URL から自明なので検証はサーバ側にしか置けない）。
 */
export async function parseExpenseInput(
  groupId: string,
  body: unknown
): Promise<ParseResult> {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "invalid body", status: 400 };
  }
  const { description, amount, payerId, splitMemberIds, splitAmounts } =
    body as Record<string, unknown>;

  const cleanDescription = sanitizeText(description, MAX_DESCRIPTION_LENGTH);
  if (!cleanDescription) {
    return { ok: false, error: "description が不正です", status: 400 };
  }

  const cleanAmount = sanitizeAmount(amount);
  if (cleanAmount === null) {
    return { ok: false, error: "amount が不正です", status: 400 };
  }

  const cleanPayerId = sanitizeId(payerId);
  if (!cleanPayerId) {
    return { ok: false, error: "payerId が不正です", status: 400 };
  }

  const splits = buildSplits(cleanAmount, splitMemberIds, splitAmounts);
  if (!splits) {
    return { ok: false, error: "split 情報が不正です", status: 400 };
  }

  // payer と split 対象の全メンバーがこのグループの有効なメンバーかを 1 クエリで確認する。
  // ゴミ箱のメンバーを許すと、有効な支出がゴミ箱のメンバーを参照する状態ができてしまう
  const referencedIds = Array.from(
    new Set([cleanPayerId, ...splits.map((s) => s.memberId)])
  );
  const members = await prisma.member.findMany({
    where: { groupId, deletedAt: null, id: { in: referencedIds } },
    select: { id: true },
  });
  if (members.length !== referencedIds.length) {
    return {
      ok: false,
      error: "このグループに存在しないメンバーが含まれています",
      status: 400,
    };
  }

  return {
    ok: true,
    value: {
      description: cleanDescription,
      amount: cleanAmount,
      payerId: cleanPayerId,
      splits,
    },
  };
}

/**
 * splitAmounts（個別指定）が渡されていればそれを使い、
 * なければ splitMemberIds で均等割りする。どちらも無ければ null。
 */
function buildSplits(
  amount: number,
  splitMemberIds: unknown,
  splitAmounts: unknown
): ExpenseSplitInput[] | null {
  if (
    typeof splitAmounts === "object" &&
    splitAmounts !== null &&
    Object.keys(splitAmounts).length > 0
  ) {
    const splits: ExpenseSplitInput[] = [];
    for (const [memberId, raw] of Object.entries(
      splitAmounts as Record<string, unknown>
    )) {
      const cleanMemberId = sanitizeId(memberId);
      const cleanAmount = sanitizeSplitAmount(raw);
      if (!cleanMemberId || cleanAmount === null) return null;
      splits.push({ memberId: cleanMemberId, amount: cleanAmount });
    }
    return splits;
  }

  if (Array.isArray(splitMemberIds) && splitMemberIds.length > 0) {
    const ids: string[] = [];
    for (const raw of splitMemberIds) {
      const cleanMemberId = sanitizeId(raw);
      if (!cleanMemberId) return null;
      ids.push(cleanMemberId);
    }
    const splitAmount = amount / ids.length;
    return ids.map((memberId) => ({ memberId, amount: splitAmount }));
  }

  return null;
}
