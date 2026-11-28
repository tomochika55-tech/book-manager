// ユーザープロフィール
export type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
  updated_at: string;
};

// 書籍マスタ
export type Book = {
  id: string;
  isbn: string | null;
  title: string;
  author: string;
  publisher: string | null;
  cover_url: string | null;
  genre: string | null;
  page_count: number | null;
  created_at: string;
};

// 読書ステータス
export type ReadingStatus = "want" | "reading" | "done";

// ユーザーの読書記録
export type UserBook = {
  id: string;
  user_id: string;
  book_id: string;
  status: ReadingStatus;
  rating: 1 | 2 | 3 | 4 | 5 | null;
  memo: string | null;
  started_at: string | null;
  finished_at: string | null;
  reading_days: number | null;
  created_at: string;
  updated_at: string;
};

// 書籍情報をJOINした読書記録（一覧表示などで利用）
export type UserBookWithBook = UserBook & {
  book: Book;
};

// 読書統計（ダッシュボード用）
export type ReadingStats = {
  total: number;
  want: number;
  reading: number;
  done: number;
  this_year: number;
  total_pages: number;
};
