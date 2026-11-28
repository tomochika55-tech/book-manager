import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* ナビゲーション */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-border/50">
        <span
          className="text-xl font-semibold tracking-tight"
          style={{ fontFamily: "var(--font-ibm-plex-serif), serif" }}
        >
          Lector
        </span>
        <Link
          href="/login"
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          ログイン
        </Link>
      </header>

      {/* メインコンテンツ */}
      <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <div className="max-w-2xl mx-auto space-y-8">
          {/* ロゴ・サービス名 */}
          <div className="space-y-3">
            <h1
              className="text-6xl font-semibold tracking-tight text-foreground sm:text-7xl"
              style={{ fontFamily: "var(--font-ibm-plex-serif), serif" }}
            >
              Lector
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed max-w-md mx-auto">
              読んだ本を記録し、次の一冊を見つける
            </p>
          </div>

          {/* CTAボタン */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              render={<Link href="/signup" />}
              nativeButton={false}
              size="lg"
              className="w-full sm:w-auto px-8"
            >
              はじめる
            </Button>
            <Button
              render={<Link href="/login" />}
              nativeButton={false}
              variant="outline"
              size="lg"
              className="w-full sm:w-auto px-8"
            >
              ログイン
            </Button>
          </div>
        </div>
      </main>

      {/* フッター */}
      <footer className="py-6 text-center">
        <p className="text-xs text-muted-foreground">
          &copy; {new Date().getFullYear()} Lector
        </p>
      </footer>
    </div>
  );
}
