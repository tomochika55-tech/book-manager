import type { UserBookWithBook } from "@/types";

/**
 * 積読リスト（status='want'）から「次の1冊」を推薦する
 *
 * スコア = ジャンル偏りスコア(0.5) + 積読期間スコア(0.3) + ランダム(0.2)
 */
export function recommendNextBook(
  wantBooks: UserBookWithBook[],
  recentlyDone: UserBookWithBook[]
): UserBookWithBook | null {
  if (wantBooks.length === 0) return null;
  if (wantBooks.length === 1) return wantBooks[0];

  // --- ジャンル偏りスコア ---
  // 直近10冊の読了ジャンルをカウント
  const recentGenres = recentlyDone
    .slice(0, 10)
    .map((ub) => ub.book.genre)
    .filter((g): g is string => !!g);

  const genreCount = recentGenres.reduce<Record<string, number>>((acc, genre) => {
    acc[genre] = (acc[genre] ?? 0) + 1;
    return acc;
  }, {});

  // 最も少ない読了ジャンルを特定（読了ジャンルがない場合は全員同スコア）
  const minGenreCount =
    Object.values(genreCount).length > 0
      ? Math.min(...Object.values(genreCount))
      : 0;

  // 最大積読期間（スコア正規化用）
  const now = Date.now();
  const maxDays = Math.max(
    ...wantBooks.map((ub) =>
      (now - new Date(ub.created_at).getTime()) / (1000 * 60 * 60 * 24)
    )
  );

  // 各本のスコアを計算
  const scored = wantBooks.map((ub) => {
    // ジャンル偏りスコア（最も少ないジャンルと一致 → 高スコア）
    const genre = ub.book.genre;
    let genreScore = 0;
    if (genre && genreCount[genre] !== undefined) {
      // 読了ジャンルに存在する場合、count が少ないほど高スコア
      const count = genreCount[genre];
      const maxCount = Math.max(...Object.values(genreCount));
      genreScore = maxCount > 0 ? 1 - count / maxCount : 0;
      if (count === minGenreCount) genreScore = 1;
    } else if (genre) {
      // 読了履歴にないジャンル → 新ジャンルとして最高スコア
      genreScore = 1;
    } else {
      // ジャンル不明
      genreScore = 0.5;
    }

    // 積読期間スコア（経過日数が長いほど高スコア）
    const days =
      (now - new Date(ub.created_at).getTime()) / (1000 * 60 * 60 * 24);
    const daysScore = maxDays > 0 ? days / maxDays : 0;

    // ランダムスコア
    const randomScore = Math.random();

    const totalScore =
      genreScore * 0.5 + daysScore * 0.3 + randomScore * 0.2;

    return { userBook: ub, score: totalScore };
  });

  // 最高スコアの本を返す
  scored.sort((a, b) => b.score - a.score);
  return scored[0].userBook;
}
