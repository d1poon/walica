"use client";
import { useState } from "react";

const RETENTION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

type TrashedMember = { id: string; name: string; deletedAt: string };
type TrashedExpense = {
  id: string;
  description: string;
  amount: number;
  deletedAt: string;
  payer: { name: string };
};

type Props = {
  members: TrashedMember[];
  expenses: TrashedExpense[];
  onRestoreMember: (id: string) => Promise<void>;
  onRestoreExpense: (id: string) => Promise<void>;
};

/** 完全に削除されるまでの残り日数（端数は切り上げ、最低 0） */
function daysLeft(deletedAt: string): number {
  const elapsed = Date.now() - new Date(deletedAt).getTime();
  return Math.max(0, Math.ceil(RETENTION_DAYS - elapsed / DAY_MS));
}

/** 削除した支出・メンバーを一覧し、元に戻せるようにする */
export function TrashPanel({ members, expenses, onRestoreMember, onRestoreExpense }: Props) {
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const total = members.length + expenses.length;
  if (total === 0) return null;

  async function restore(id: string, action: (id: string) => Promise<void>) {
    setBusyId(id);
    await action(id);
    setBusyId(null);
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex justify-between items-center px-4 py-3 text-sm text-gray-500"
      >
        <span>ゴミ箱（{total}件）</span>
        <span>{open ? "閉じる" : "開く"}</span>
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-2">
          <p className="text-xs text-gray-400">削除から{RETENTION_DAYS}日たつと完全に削除されます。</p>
          {expenses.map((exp) => (
            <div key={exp.id} className="flex items-center justify-between gap-2 border-t border-gray-100 pt-2">
              <div className="min-w-0">
                <p className="text-sm text-gray-700 truncate">{exp.description}</p>
                <p className="text-xs text-gray-400">
                  ¥{exp.amount.toLocaleString()} · {exp.payer.name}が支払い · あと{daysLeft(exp.deletedAt)}日
                </p>
              </div>
              <button
                onClick={() => restore(exp.id, onRestoreExpense)}
                disabled={busyId !== null}
                className="text-xs text-emerald-600 font-bold whitespace-nowrap disabled:text-gray-300"
              >
                元に戻す
              </button>
            </div>
          ))}
          {members.map((m) => (
            <div key={m.id} className="flex items-center justify-between gap-2 border-t border-gray-100 pt-2">
              <div className="min-w-0">
                <p className="text-sm text-gray-700 truncate">{m.name}（メンバー）</p>
                <p className="text-xs text-gray-400">あと{daysLeft(m.deletedAt)}日</p>
              </div>
              <button
                onClick={() => restore(m.id, onRestoreMember)}
                disabled={busyId !== null}
                className="text-xs text-emerald-600 font-bold whitespace-nowrap disabled:text-gray-300"
              >
                元に戻す
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
