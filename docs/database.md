# データベース運用メモ

## 前提

- Neon PostgreSQL（Free プラン）。walica 専用
  （2026-12-11 まで janken と共有していたが、janken は削除済み）
- Free プランの巻き戻し（PITR）は 6 時間まで。誤削除対策はアプリ側のゴミ箱（30 日）で行う

## 接続ユーザー（ロール）

| 用途 | ロール | 権限 | 置き場所 |
|---|---|---|---|
| アプリ本番 / Preview | `walica_app` | `Group` `Member` `Expense` `ExpenseSplit` の SELECT/INSERT/UPDATE/DELETE のみ | Vercel の `DATABASE_URL`（Production / Preview） |
| マイグレーション | `neondb_owner` | 全権限 | ローカル `.env` のみ（Vercel には置かない） |

`walica_app` ではテーブル作成・削除・列追加・TRUNCATE、`_prisma_migrations` の
読み書きはすべて拒否される。

## 絶対にやらないこと

- `prisma migrate dev` / `prisma migrate reset`
  → マイグレーション履歴にずれ（失敗した記録、`Group.closedAt` の精度差）があり、
  reset を求められて**全データが消える**おそれがある
- `prisma db push`
  → 履歴を残さずにスキーマを変えるので、以後の手順と食い違う

## マイグレーション手順

1. `prisma/migrations/<timestamp>_<name>/migration.sql` を手で書く
2. 所有者ロール（ローカル `.env`）で適用して、適用済みとして記録する

   ```sh
   npx prisma db execute --file prisma/migrations/<dir>/migration.sql
   npx prisma migrate resolve --applied <dir>
   ```

3. **新しいテーブルを作ったときは、同じ SQL の中で `walica_app` に権限を付ける**。
   付け忘れると本番で `permission denied for table ...` になる

   ```sql
   GRANT SELECT, INSERT, UPDATE, DELETE ON "NewTable" TO walica_app;
   ```

   列の追加だけなら権限の追加は不要

## ロールのパスワードを変える / 元に戻す

- パスワード変更: 所有者ロールで `ALTER ROLE walica_app PASSWORD '...'` を実行し、
  Vercel の `DATABASE_URL`（Production と Preview）を入れ替えて再デプロイする
- 切り戻し: Vercel の `DATABASE_URL` を所有者ロールの URL に戻して再デプロイする
