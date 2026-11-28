"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { LoaderIcon, SparklesIcon, BookOpenIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AddBookModal } from "@/components/lector/add-book-modal";
import { createClient } from "@/lib/supabase/client";
import { recommendNextBook } from "@/lib/recommendation";
import type { UserBookWithBook } from "@/types";

export default function HomePage() {
  const [readingBooks, setReadingBooks] = useState<UserBookWithBook[]>([]);
  const [recentlyDone, setRecentlyDone] = useState<UserBookWithBook[]>([]);
  const [wantBooks, setWantBooks] = useState<UserBookWithBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const supabase = createClient();

    // ユーザー情報とプロフィール取得
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .maybeSingle();
      setDisplayName(profile?.display_name ?? null);
    }

    // 全読書記録を取得（booksをJOIN）
    const { data: allBooks, error: fetchError } = await supabase
      .from("user_books")
      .select(`*, book:books(*)`)
      .order("updated_at", { ascending: false });

    setLoading(false);

    if (fetchError) {
      setError("データの読み込みに失敗しました。");
      return;
    }

    const books = allBooks as UserBookWithBook[];

    setReadingBooks(books.filter((b) => b.status === "reading"));
    setWantBooks(books.filter((b) => b.status === "want"));
    setRecentlyDone(
      books
        .filter((b) => b.status === "done")
        .sort(
          (a, b) =>
            new Date(b.finished_at ?? b.updated_at).getTime() -
            new Date(a.finished_at ?? a.updated_at).getTime()
        )
        .slice(0, 3)
    );
  }, []);

  useEffect(() => {
    // データ取得関数の呼び出し（外部システム=Supabaseとの同期が目的）
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, [fetchData]);

  const recommendation = recommendNextBook(wantBooks, [
    ...recentlyDone,
    ...wantBooks,
  ]);

  return (
    <div className="space-y-10">
      {/* ヘッダー */}
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          {displayName ? `こんにちは、${displayName}さん` : "ホーム"}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">最近の読書記録</p>
      </div>

      {/* エラー */}
      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* ローディング */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <LoaderIcon className="animate-spin size-5 text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* 読書中の本（横スクロールカルーセル） */}
          <section className="space-y-3">
            <h2 className="text-base font-medium text-foreground">読書中</h2>
            {readingBooks.length === 0 ? (
              <div className="flex items-center gap-3 rounded-lg border border-dashed border-border p-4">
                <BookOpenIcon className="size-5 text-muted-foreground/40 flex-shrink-0" />
                <p className="text-sm text-muted-foreground">
                  読書中の本はありません。
                  <Link href="/bookshelf" className="ml-1 text-primary hover:underline">
                    本棚から開始する
                  </Link>
                </p>
              </div>
            ) : (
              <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
                {readingBooks.map((ub) => (
                  <Link
                    key={ub.id}
                    href="/bookshelf"
                    className="flex-shrink-0 w-16 space-y-1.5 group"
                  >
                    <div className="relative aspect-[2/3] w-16 overflow-hidden rounded-md bg-muted ring-1 ring-border/50 shadow-sm">
                      {ub.book.cover_url ? (
                        <Image
                          src={ub.book.cover_url}
                          alt={ub.book.title}
                          fill
                          className="object-cover transition-transform group-hover:scale-105"
                          unoptimized
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center p-1">
                          <p className="text-[8px] text-muted-foreground text-center leading-tight line-clamp-4">
                            {ub.book.title}
                          </p>
                        </div>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* 最近読了した本（3冊） */}
          <section className="space-y-3">
            <h2 className="text-base font-medium text-foreground">最近読了した本</h2>
            {recentlyDone.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                まだ読了した本はありません。
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                {recentlyDone.map((ub) => (
                  <div key={ub.id} className="space-y-2">
                    <div className="relative aspect-[2/3] overflow-hidden rounded-md bg-muted ring-1 ring-border/50 shadow-sm">
                      {ub.book.cover_url ? (
                        <Image
                          src={ub.book.cover_url}
                          alt={ub.book.title}
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <div className="flex h-full flex-col items-center justify-center p-2 text-center">
                          <p className="text-[9px] text-muted-foreground leading-tight line-clamp-4">
                            {ub.book.title}
                          </p>
                        </div>
                      )}
                    </div>
                    {/* 評価 */}
                    {ub.rating && (
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span
                            key={star}
                            className={
                              star <= ub.rating!
                                ? "text-primary text-xs"
                                : "text-muted-foreground/30 text-xs"
                            }
                          >
                            ★
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 次の1冊提案 */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <SparklesIcon className="size-4 text-primary" />
              <h2 className="text-base font-medium text-foreground">次の1冊</h2>
            </div>

            {wantBooks.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center">
                <p className="text-sm text-muted-foreground">
                  積読リストに本を追加すると、次に読む本を提案します。
                </p>
              </div>
            ) : recommendation ? (
              <div className="flex items-center gap-4 rounded-xl border border-border/60 bg-card p-4 shadow-sm">
                {/* 表紙 */}
                <div className="relative size-20 flex-shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-border/50 shadow-sm">
                  {recommendation.book.cover_url ? (
                    <Image
                      src={recommendation.book.cover_url}
                      alt={recommendation.book.title}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-1">
                      <p className="text-[8px] text-muted-foreground text-center leading-tight line-clamp-4">
                        {recommendation.book.title}
                      </p>
                    </div>
                  )}
                </div>

                {/* 情報 */}
                <div className="flex-1 min-w-0 space-y-1">
                  <p className="text-sm font-medium leading-snug line-clamp-2">
                    {recommendation.book.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {recommendation.book.author}
                  </p>
                  {recommendation.book.publisher && (
                    <p className="text-xs text-muted-foreground/60">
                      {recommendation.book.publisher}
                    </p>
                  )}
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  render={<Link href="/bookshelf" />}
                  nativeButton={false}
                >
                  本棚へ
                </Button>
              </div>
            ) : null}
          </section>
        </>
      )}

      {/* フローティング追加ボタン */}
      <AddBookModal onBookAdded={fetchData} />
    </div>
  );
}
