// 統計ダッシュボード：読書傾向を可視化（Supabase接続後にRecharts実装）
export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">統計</h1>
        <p className="text-muted-foreground mt-1">読書の傾向を振り返る</p>
      </div>

      {/* コンテンツは Supabase 接続後に実装 */}
      <div className="rounded-lg border border-border/50 bg-card p-8 text-center">
        <p className="text-muted-foreground text-sm">
          Supabaseプロジェクトを接続すると、読書統計が表示されます。
        </p>
      </div>
    </div>
  );
}
