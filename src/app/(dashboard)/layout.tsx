import Link from "next/link";
import { Separator } from "@/components/ui/separator";
import { LogoutButton } from "@/components/lector/logout-button";

const navItems = [
  { href: "/home", label: "ホーム" },
  { href: "/bookshelf", label: "本棚" },
  { href: "/dashboard", label: "統計" },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      {/* トップナビゲーション */}
      <header className="sticky top-0 z-10 bg-background border-b border-border/50">
        <div className="max-w-5xl mx-auto px-4 flex items-center justify-between h-14">
          <div className="flex items-center gap-8">
            <Link
              href="/home"
              className="text-lg font-semibold tracking-tight"
              style={{ fontFamily: "var(--font-ibm-plex-serif), serif" }}
            >
              Lector
            </Link>
            <nav className="hidden sm:flex items-center gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground rounded-md hover:bg-accent transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* ユーザーメニュー */}
          <LogoutButton />
        </div>
      </header>

      <Separator />

      {/* メインコンテンツ */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8">
        {children}
      </main>
    </div>
  );
}
