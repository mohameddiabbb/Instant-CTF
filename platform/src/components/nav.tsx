import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { displayNameOf, getCurrentUser } from "@/server/auth/session";
import { getSettings } from "@/server/settings";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${className}`}>
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
        <rect x="1" y="1" width="30" height="30" rx="8" fill="#141c2b" stroke="#5b8cff" strokeWidth="2" />
        <path d="M11 24V8m0 1h10l-2.5 4L21 17H11" fill="none" stroke="#5b8cff" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <span>
        Instant<span className="font-normal text-accent">CTF</span>
      </span>
    </span>
  );
}

export async function Nav() {
  const [user, settings] = await Promise.all([getCurrentUser(), getSettings()]);
  const links = user
    ? [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/challenges", label: "Challenges" },
        { href: "/scoreboard", label: "Scoreboard" },
        { href: "/profile", label: "Profile" },
        ...(user.role === "admin" ? [{ href: "/admin", label: "Admin" }] : []),
      ]
    : settings.scoreboardPublic
      ? [{ href: "/scoreboard", label: "Scoreboard" }]
      : [];
  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-bg/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" aria-label={`${settings.ctfName} home`}>
          <Logo className="text-lg" />
        </Link>
        <nav className="order-3 flex w-full gap-1 overflow-x-auto text-sm [scrollbar-width:none] sm:order-none sm:w-auto">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="whitespace-nowrap rounded-md px-3 py-1.5 text-muted hover:bg-panel-2 hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 text-sm">
          {user ? (
            <>
              <span className="hidden text-muted sm:inline">
                {displayNameOf(user)}
                {user.role === "admin" && <span className="ml-1 text-warn">(admin)</span>}
              </span>
              <form action={logoutAction}>
                <button className="btn-ghost py-1.5" type="submit">Log out</button>
              </form>
            </>
          ) : (
            <>
              {settings.registrationOpen && <Link href="/register" className="btn-ghost py-1.5">Register</Link>}
              <Link href="/login" className="btn py-1.5">Log in</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
