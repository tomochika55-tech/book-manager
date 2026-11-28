"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import { PlusIcon, SearchIcon, LoaderIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import type { Book } from "@/types";

interface AddBookModalProps {
  onBookAdded?: () => void;
}

export function AddBookModal({ onBookAdded }: AddBookModalProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Book[]>([]);
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState<string | null>(null); // 追加中のbook.id
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // クエリが変わるたびにデバウンス検索
  const search = useCallback(async (q: string) => {
    if (!q.trim()) {
      setResults([]);
      return;
    }
    setSearching(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/books/search?q=${encodeURIComponent(q.trim())}`
      );
      if (!res.ok) {
        setError("検索に失敗しました。");
        setResults([]);
        return;
      }
      const data: Book[] = await res.json();
      setResults(data);
    } catch {
      setError("ネットワークエラーが発生しました。");
      setResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      search(query);
    }, 300);
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [query, search]);

  // モーダルを閉じたときにリセット
  function handleOpenChange(isOpen: boolean) {
    setOpen(isOpen);
    if (!isOpen) {
      setQuery("");
      setResults([]);
      setError(null);
      setAddedIds(new Set());
    }
  }

  async function handleAdd(book: Book) {
    setAdding(book.id);
    const supabase = createClient();

    try {
      // 認証ユーザーを取得
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setError("ログインが必要です。");
        return;
      }

      // books テーブルに本を保存（ISBNで重複チェック）
      let bookId: string;

      if (book.isbn) {
        // 既存チェック
        const { data: existing } = await supabase
          .from("books")
          .select("id")
          .eq("isbn", book.isbn)
          .maybeSingle();

        if (existing) {
          bookId = existing.id;
        } else {
          const { data: inserted, error: insertError } = await supabase
            .from("books")
            .insert({
              isbn: book.isbn,
              title: book.title,
              author: book.author,
              publisher: book.publisher,
              cover_url: book.cover_url,
              genre: book.genre,
              page_count: book.page_count,
            })
            .select("id")
            .single();

          if (insertError) {
            setError("本の保存に失敗しました。");
            return;
          }
          bookId = inserted.id;
        }
      } else {
        const { data: inserted, error: insertError } = await supabase
          .from("books")
          .insert({
            isbn: book.isbn,
            title: book.title,
            author: book.author,
            publisher: book.publisher,
            cover_url: book.cover_url,
            genre: book.genre,
            page_count: book.page_count,
          })
          .select("id")
          .single();

        if (insertError) {
          setError("本の保存に失敗しました。");
          return;
        }
        bookId = inserted.id;
      }

      // user_books に 'want' で登録
      const { error: userBookError } = await supabase
        .from("user_books")
        .insert({
          user_id: user.id,
          book_id: bookId,
          status: "want",
        });

      if (userBookError) {
        if (userBookError.code === "23505") {
          // 重複登録
          setError("この本はすでに本棚に追加されています。");
        } else {
          setError("読書リストへの登録に失敗しました。");
        }
        return;
      }

      setAddedIds((prev) => new Set([...prev, book.id]));
      onBookAdded?.();
    } finally {
      setAdding(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button className="fixed bottom-6 right-6 z-20 rounded-full shadow-lg gap-2 px-4">
            <PlusIcon />
            本を追加
          </Button>
        }
      />

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>本を追加</DialogTitle>
        </DialogHeader>

        {/* 検索ボックス */}
        <div className="relative">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="タイトルまたはISBNで検索"
            className="pl-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        </div>

        {/* エラー */}
        {error && (
          <p className="text-sm text-destructive">{error}</p>
        )}

        {/* 検索中 */}
        {searching && (
          <div className="flex items-center justify-center py-8">
            <LoaderIcon className="animate-spin size-5 text-muted-foreground" />
          </div>
        )}

        {/* 検索結果 */}
        {!searching && results.length > 0 && (
          <div className="max-h-[60vh] overflow-y-auto -mx-4 px-4 space-y-1">
            {results.map((book) => {
              const isAdded = addedIds.has(book.id);
              const isAdding = adding === book.id;

              return (
                <div
                  key={book.id}
                  className="flex items-center gap-3 rounded-lg p-2 hover:bg-muted/50 transition-colors"
                >
                  {/* 表紙サムネイル */}
                  <div className="relative size-12 flex-shrink-0 overflow-hidden rounded bg-muted">
                    {book.cover_url ? (
                      <Image
                        src={book.cover_url}
                        alt={book.title}
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                        No image
                      </div>
                    )}
                  </div>

                  {/* 書籍情報 */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium leading-snug line-clamp-2">
                      {book.title}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                      {book.author}
                    </p>
                  </div>

                  {/* 追加ボタン */}
                  <Button
                    size="xs"
                    variant={isAdded ? "secondary" : "default"}
                    disabled={isAdded || isAdding}
                    onClick={() => handleAdd(book)}
                    className="flex-shrink-0"
                  >
                    {isAdding ? (
                      <LoaderIcon className="animate-spin size-3" />
                    ) : isAdded ? (
                      "追加済み"
                    ) : (
                      "追加"
                    )}
                  </Button>
                </div>
              );
            })}
          </div>
        )}

        {/* 結果なし */}
        {!searching && query.trim() && results.length === 0 && !error && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            該当する本が見つかりませんでした。
          </p>
        )}

        {/* 未入力 */}
        {!query.trim() && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            タイトルやISBNを入力して検索してください。
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
