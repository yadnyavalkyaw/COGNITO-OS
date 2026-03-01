import { Sidebar } from "@/components/layout/sidebar";
import { TopBar } from "@/components/layout/top-bar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-auto p-4 lg:p-6">
          <div className="max-w-[1200px] mx-auto">
            {/* 12-column grid wrapper available via grid-cols-12 on children */}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
