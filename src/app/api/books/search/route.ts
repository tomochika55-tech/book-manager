import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Book } from "@/types";

// ISBN判定（10桁・13桁の数字、ハイフンを除去して確認）
function isIsbn(query: string): boolean {
  const normalized = query.replace(/[-\s]/g, "");
  return /^\d{10}$/.test(normalized) || /^\d{13}$/.test(normalized);
}

// openBD APIからISBN検索
async function searchByIsbn(isbn: string): Promise<Book[]> {
  const normalized = isbn.replace(/[-\s]/g, "");
  const url = `https://api.openbd.jp/v1/get?isbn=${normalized}`;

  const res = await fetch(url, { next: { revalidate: 3600 } });
  if (!res.ok) return [];

  const data = await res.json();
  if (!data || !Array.isArray(data) || !data[0]) return [];

  const item = data[0];
  const summary = item.summary ?? {};
  const onix = item.onix ?? {};

  // 表紙画像URL（openBDから取得）
  const coverUrl =
    onix?.DescriptiveDetail?.TitleDetail?.TitleElement?.TitleText?.collateraldetail
      ? undefined
      : summary.cover || undefined;

  const book: Book = {
    id: crypto.randomUUID(),
    isbn: summary.isbn || normalized,
    title: summary.title || "不明",
    author: summary.author || "",
    publisher: summary.publisher || null,
    cover_url: coverUrl ?? null,
    genre: null,
    page_count: null,
    created_at: new Date().toISOString(),
  };

  return [book];
}

// 国立国会図書館サーチAPIからタイトル検索（OpenSearch形式・XML）
async function searchByTitle(title: string): Promise<Book[]> {
  const encoded = encodeURIComponent(title);
  const url = `https://ndlsearch.ndl.go.jp/api/opensearch?title=${encoded}&cnt=10`;

  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) return [];

  const xml = await res.text();

  // XMLをシンプルに正規表現でパース（外部パーサー不使用）
  const items = xml.match(/<item>([\s\S]*?)<\/item>/g) ?? [];

  const books: Book[] = items.slice(0, 10).map((item) => {
    const titleMatch = item.match(/<title>([\s\S]*?)<\/title>/);
    const authorMatch = item.match(/<dc:creator>([\s\S]*?)<\/dc:creator>/);
    const publisherMatch = item.match(/<dc:publisher>([\s\S]*?)<\/dc:publisher>/);
    const isbnMatch = item.match(/<dc:identifier[^>]*xsi:type="dcndl:ISBN"[^>]*>([\s\S]*?)<\/dc:identifier>/);
    // サムネイルは NDL が提供していないため、ISBN があれば openBD の表紙URLを生成
    const isbnRaw = isbnMatch?.[1]?.trim().replace(/[-\s]/g, "") ?? null;
    const coverUrl = isbnRaw
      ? `https://cover.openbd.jp/${isbnRaw}.jpg`
      : null;

    return {
      id: crypto.randomUUID(),
      isbn: isbnRaw,
      title: (titleMatch?.[1] ?? "不明").replace(/<[^>]+>/g, "").trim(),
      author: (authorMatch?.[1] ?? "").replace(/<[^>]+>/g, "").trim(),
      publisher: (publisherMatch?.[1] ?? null)?.replace(/<[^>]+>/g, "").trim() || null,
      cover_url: coverUrl,
      genre: null,
      page_count: null,
      created_at: new Date().toISOString(),
    } satisfies Book;
  });

  return books;
}

// Supabase の books テーブルにキャッシュ保存（upsert）
async function cacheBooks(books: Book[]): Promise<void> {
  if (books.length === 0) return;
  const supabase = await createClient();

  // ISBNが存在するものだけupsert。重複はISBNで判定。
  const booksWithIsbn = books.filter((b) => b.isbn);
  const booksWithoutIsbn = books.filter((b) => !b.isbn);

  // DBに保存するフィールドのみ抽出（id と created_at は DB 自動生成）
  function toInsertRow(b: Book) {
    return {
      isbn: b.isbn,
      title: b.title,
      author: b.author,
      publisher: b.publisher,
      cover_url: b.cover_url,
      genre: b.genre,
      page_count: b.page_count,
    };
  }

  if (booksWithIsbn.length > 0) {
    await supabase.from("books").upsert(
      booksWithIsbn.map(toInsertRow),
      { onConflict: "isbn", ignoreDuplicates: true }
    );
  }

  if (booksWithoutIsbn.length > 0) {
    await supabase.from("books").insert(
      booksWithoutIsbn.map(toInsertRow)
    );
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const q = searchParams.get("q")?.trim() ?? "";

  if (!q) {
    return Response.json({ error: "クエリパラメータ q が必要です。" }, { status: 400 });
  }

  try {
    let books: Book[];

    if (isIsbn(q)) {
      books = await searchByIsbn(q);
    } else {
      books = await searchByTitle(q);
    }

    // バックグラウンドでキャッシュ保存（レスポンスをブロックしない）
    cacheBooks(books).catch((err) =>
      console.error("books キャッシュ保存エラー:", err)
    );

    return Response.json(books);
  } catch (error) {
    console.error("書籍検索エラー:", error);
    return Response.json(
      { error: "書籍の検索に失敗しました。" },
      { status: 500 }
    );
  }
}
