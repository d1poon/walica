/**
 * API 入力値の検証ユーティリティ。
 *
 * walica は URL（nanoid のグループ ID）を知っている人なら誰でも操作できる
 * capability URL モデルで、ログイン認証を持たない。
 * そのため「URL を知っている人が壊せない」ことをサーバ側の検証で担保する必要がある。
 */

/** 支出の説明文の最大長 */
export const MAX_DESCRIPTION_LENGTH = 200;

/** グループ名・メンバー名の最大長 */
export const MAX_NAME_LENGTH = 50;

/** 1 件の支出として受け付ける上限額（1 億円） */
export const MAX_AMOUNT = 100_000_000;

/**
 * 文字列フィールドを trim して長さを検証する。
 * 文字列でない / 空 / 長すぎる場合は null を返す。
 */
export function sanitizeText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > maxLength) return null;
  return trimmed;
}

/**
 * 金額を検証する。有限の正の数で上限内のものだけを許可し、小数第 2 位に丸める。
 * NaN / Infinity / 0 以下 / 上限超過は null を返す。
 *
 * Number(value) は "abc" で NaN、"" で 0、null で 0 を返すため、
 * 元の `Number(amount)` だけでは NaN や負値がそのまま DB に入っていた。
 */
export function sanitizeAmount(value: unknown): number | null {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return null;
  if (num <= 0 || num > MAX_AMOUNT) return null;
  return Math.round(num * 100) / 100;
}

/**
 * 分割額を検証する。0 円を許可する点だけが sanitizeAmount と異なる。
 *
 * カスタム分割では「このメンバーの負担は 0 円」が正当な入力
 * （画面側で合計が請求額に一致することを確認している）ため、
 * 支出の総額と同じルールで弾いてはいけない。
 */
export function sanitizeSplitAmount(value: unknown): number | null {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return null;
  if (num < 0 || num > MAX_AMOUNT) return null;
  return Math.round(num * 100) / 100;
}

/** ID として受け付けられる文字列かを検証する（cuid / nanoid を想定） */
export function sanitizeId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 64) return null;
  return trimmed;
}
