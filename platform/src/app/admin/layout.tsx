import Link from "next/link";
import { requireAdmin } from "@/server/auth/session";

const tabs = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Students" },
  { href: "/admin/challenges", label: "Challenges" },
  { href: "/admin/submissions", label: "Submissions" },
  { href: "/admin/environments", label: "Labs" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/audit", label: "Audit log" },
];

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="grid gap-6 lg:grid-cols-[200px_1fr]">
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-warn">Admin</div>
        <nav className="flex gap-1 overflow-x-auto [scrollbar-width:none] lg:flex-col">
          {tabs.map((t) => (
            <Link key={t.href} href={t.href} className="whitespace-nowrap rounded-md px-3 py-2 text-sm text-muted hover:bg-panel-2 hover:text-ink">
              {t.label}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
