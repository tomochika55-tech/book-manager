"use client";

import { useState } from "react";
import { StarIcon, LoaderIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { UserBookWithBook } from "@/types";

interface FinishBookModalProps {
  userBook: UserBookWithBook;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}

export function FinishBookModal({
  userBook,
  open,
  onOpenChange,
  onSaved,
}: FinishBookModalProps) {
  const [rating, setRating] = useState<number | null>(null);
  const [memo, setMemo] = useState("");
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleClose() {
    onOpenChange(false);
    // リセット
    setRating(null);
    setMemo("");
    setError(null);
  }

  async function saveFinish(skipReview: boolean) {
    setSaving(true);
    setError(null);
    const supabase = createClient();

    const now = new Date();
    const finishedAt = now.toISOString();

    // 読書日数の計算（started_at がある場合）
    let readingDays: number | null = null;
    if (userBook.started_at) {
      const startedDate = new Date(userBook.started_at);
      readingDays = Math.max(
        1,
        Math.ceil(
          (now.getTime() - startedDate.getTime()) / (1000 * 60 * 60 * 24)
        )
      );
    }

    const updateData: Record<string, unknown> = {
      status: "done",
      finished_at: finishedAt,
      reading_days: readingDays,
    };

    if (!skipReview) {
      if (rating !== null) updateData.rating = rating;
      if (memo.trim()) updateData.memo = memo.trim();
    }

    const { error: updateError } = await supabase
      .from("user_books")
      .update(updateData)
      .eq("id", userBook.id);

    setSaving(false);

    if (updateError) {
      setError("保存に失敗しました。もう一度お試しください。");
      return;
    }

    handleClose();
    onSaved?.();
  }

  const displayStars = hoveredStar ?? rating ?? 0;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>読了しました</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-sm text-muted-foreground line-clamp-1">
            {userBook.book.title}
          </p>

          {/* 星評価 */}
          <div className="space-y-2">
            <p className="text-sm font-medium">評価（任意）</p>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star === rating ? null : star)}
                  onMouseEnter={() => setHoveredStar(star)}
                  onMouseLeave={() => setHoveredStar(null)}
                  className="p-0.5 transition-transform hover:scale-110 focus:outline-none"
                  aria-label={`${star}星`}
                >
                  <StarIcon
                    className={cn(
                      "size-7 transition-colors",
                      displayStars >= star
                        ? "fill-primary text-primary"
                        : "fill-transparent text-muted-foreground/40"
                    )}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* 感想メモ */}
          <div className="space-y-2">
            <label className="text-sm font-medium">感想（任意）</label>
            <Textarea
              placeholder="読んだ感想を自由に..."
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              className="resize-none min-h-[80px]"
              maxLength={500}
            />
            <p className="text-xs text-muted-foreground text-right">
              {memo.length} / 500
            </p>
          </div>

          {/* エラー */}
          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => saveFinish(true)}
            disabled={saving}
          >
            スキップ
          </Button>
          <Button
            onClick={() => saveFinish(false)}
            disabled={saving}
          >
            {saving ? (
              <LoaderIcon className="animate-spin size-4" />
            ) : (
              "保存"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
