"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { LoaderIcon, BookOpenIcon } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { AddBookModal } from "@/components/lector/add-book-modal";
import { FinishBookModal } from "@/components/lector/finish-book-modal";
import { createClient } from "@/lib/supabase/client";
import type { UserBookWithBook, ReadingStatus } from "@/types";

const STATUS_LABELS: Record<ReadingStatus, string> = {
  want: "読みたい",
  reading: "読書中",
  done: "読了",
};

const STATUS_ORDER: ReadingStatus[] = ["want", "reading", "done"];

export default function BookshelfPage() {
  const [books, setBooks] = useState<UserBookWithBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ReadingStatus>("want");
  const [finishTarget, setFinishTarget] = useState<UserBookWithBook | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchBooks = useCallback(async () => {
    setLoading(true);
    setError(null);
    const supabase = createClient();

    const { data, error: fetchError } = await supabase
      .from("user_books")
      .select(
        `
        *,
        book:books(*)
      `
      )
      .order("created_at", { ascending: false });

    setLoading(false);

    if (fetchError) {
      setError("本棚の読み込みに失敗しました。");
      return;
    }

    setBooks(data as UserBookWithBook[]);
  }, []);

  useEffect(() => {
    // データ取得関数の呼び出し（外部システム=Supabaseとの同期が目的）
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchBooks();
  }, [fetchBooks]);

  async function handleStatusChange(userBook: UserBookWithBook, newStatus: ReadingStatus) {
    if (newStatus === "done") {
      // 読了モーダルを表示
      setFinishTarget(userBook);
      return;
    }

    setUpdatingId(userBook.id);
    const supabase = createClient();

    const updateData: Record<string, unknown> = { status: newStatus };
    if (newStatus === "reading" && !userBook.started_at) {
      updateData.started_at = new Date().toISOString();
    }

    const { error: updateError } = await supabase
      .from("user_books")
      .update(updateData)
      .eq("id", userBook.id);

    setUpdatingId(null);

    if (updateError) {
      setError("ステータスの更新に失敗しました。");
      return;
    }

    // ローカル状態を更新
    setBooks((prev) =>
      prev.map((b) =>
        b.id === userBook.id ? { ...b, ...updateData } : b
      )
    );
  }

  const booksByStatus = books.reduce<Record<ReadingStatus, UserBookWithBook[]>>(
    (acc, book) => {
      acc[book.status] = [...(acc[book.status] || []), book];
      return acc;
    },
    { want: [], reading: [], done: [] }
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">本棚</h1>
        <p className="text-muted-foreground mt-1">あなたの読書記録</p>
      </div>

      {/* エラー表示 */}
      {error && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* ローディング */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <LoaderIcon className="animate-spin size-5 text-muted-foreground" />
        </div>
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as ReadingStatus)}
        >
          <TabsList>
            {STATUS_ORDER.map((status) => (
              <TabsTrigger key={status} value={status}>
                {STATUS_LABELS[status]}
                <span className="ml-1.5 text-xs text-muted-foreground">
                  {booksByStatus[status].length}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>

          {STATUS_ORDER.map((status) => (
            <TabsContent key={status} value={status} className="mt-6">
              <BookGrid
                books={booksByStatus[status]}
                currentStatus={status}
                updatingId={updatingId}
                onStatusChange={handleStatusChange}
              />
            </TabsContent>
          ))}
        </Tabs>
      )}

      {/* 読了モーダル */}
      {finishTarget && (
        <FinishBookModal
          userBook={finishTarget}
          open={!!finishTarget}
          onOpenChange={(isOpen) => {
            if (!isOpen) setFinishTarget(null);
          }}
          onSaved={() => {
            setFinishTarget(null);
            fetchBooks();
          }}
        />
      )}

      {/* フローティング追加ボタン */}
      <AddBookModal onBookAdded={fetchBooks} />
    </div>
  );
}

// 書籍グリッドコンポーネント
function BookGrid({
  books,
  currentStatus,
  updatingId,
  onStatusChange,
}: {
  books: UserBookWithBook[];
  currentStatus: ReadingStatus;
  updatingId: string | null;
  onStatusChange: (book: UserBookWithBook, status: ReadingStatus) => void;
}) {
  if (books.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <BookOpenIcon className="size-10 text-muted-foreground/40 mb-3" />
        <p className="text-sm text-muted-foreground">
          {currentStatus === "want" && "読みたい本を追加してみましょう。"}
          {currentStatus === "reading" && "現在読んでいる本はありません。"}
          {currentStatus === "done" && "まだ読了した本はありません。"}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 gap-4">
      {books.map((userBook) => (
        <BookCard
          key={userBook.id}
          userBook={userBook}
          currentStatus={currentStatus}
          isUpdating={updatingId === userBook.id}
          onStatusChange={onStatusChange}
        />
      ))}
    </div>
  );
}

// 書籍カードコンポーネント
function BookCard({
  userBook,
  currentStatus,
  isUpdating,
  onStatusChange,
}: {
  userBook: UserBookWithBook;
  currentStatus: ReadingStatus;
  isUpdating: boolean;
  onStatusChange: (book: UserBookWithBook, status: ReadingStatus) => void;
}) {
  const { book } = userBook;

  // ステータス変更の次の候補
  const nextStatus: Record<ReadingStatus, ReadingStatus | null> = {
    want: "reading",
    reading: "done",
    done: null,
  };
  const next = nextStatus[currentStatus];

  const nextLabel: Record<ReadingStatus, string> = {
    want: "読書開始",
    reading: "読了",
    done: "",
  };

  return (
    <div className="group flex flex-col gap-2">
      {/* 表紙 */}
      <div className="relative aspect-[2/3] overflow-hidden rounded-md bg-muted ring-1 ring-border/50 shadow-sm">
        {book.cover_url ? (
          <Image
            src={book.cover_url}
            alt={book.title}
            fill
            className="object-cover transition-transform group-hover:scale-105"
            unoptimized
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-2 text-center">
            <p className="text-[10px] text-muted-foreground leading-tight line-clamp-4">
              {book.title}
            </p>
          </div>
        )}
        {isUpdating && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60">
            <LoaderIcon className="animate-spin size-5 text-foreground" />
          </div>
        )}
      </div>

      {/* 書籍情報 */}
      <div className="space-y-1">
        <p className="text-xs font-medium leading-snug line-clamp-2">
          {book.title}
        </p>
        <p className="text-[10px] text-muted-foreground truncate">
          {book.author}
        </p>
        {/* 評価（読了のみ） */}
        {currentStatus === "done" && userBook.rating && (
          <div className="flex gap-0.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <span
                key={star}
                className={
                  star <= (userBook.rating ?? 0)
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

      {/* ステータス変更ボタン */}
      {next && (
        <Button
          size="xs"
          variant="outline"
          className="w-full text-[10px]"
          disabled={isUpdating}
          onClick={() => onStatusChange(userBook, next)}
        >
          {nextLabel[currentStatus]}
        </Button>
      )}
    </div>
  );
}
