-- 削除の取り消し（ゴミ箱）用。NULL 許容の列追加のみなので、旧バージョンのコードはこの列を無視して動き続ける
ALTER TABLE "Member" ADD COLUMN "deletedAt" TIMESTAMP(3);
ALTER TABLE "Expense" ADD COLUMN "deletedAt" TIMESTAMP(3);
