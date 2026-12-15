import Link from "next/link";
import { notFound } from "next/navigation";
import { Empty, fmtDate, PageHeader } from "@/components/ui";
import { getCurrentUser } from "@/server/auth/session";
import { getScoreboard } from "@/server/scoring";
import { freezeTime, getSettings } from "@/server/settings";

export const metadata = { title: "Scoreboard" };
export const dynamic = "force-dynamic";

export default async function ScoreboardPage() {
  const [user, s] = await Promise.all([getCurrentUser(), getSettings()]);
  if (!s.scoreboardPublic && !user) notFound();
  const isAdmin = user?.role === "admin";
  const frozenAt = freezeTime(s);
  const frozen = !!frozenAt && new Date() > frozenAt;
  // Admins always see the live board; everyone else sees it as of the freeze.
  const board = await getScoreboard({ until: isAdmin ? null : frozenAt, includeHidden: isAdmin });
  const top = board[0]?.score ?? 0;

  return (
    <div>
      <PageHeader
        title="Scoreboard"
        subtitle={
          frozen
            ? isAdmin
              ? `Frozen for players since ${fmtDate(frozenAt)}. You are seeing the live board.`
              : `Frozen since ${fmtDate(frozenAt)}. Final results are revealed after the event.`
            : "Ranked by points; ties go to whoever got there first."
        }
      />
      {board.length === 0 ? (
        <Empty>No players yet.</Empty>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="table">
            <thead>
              <tr>
                <th className="w-16">Rank</th>
                <th>Player</th>
                <th className="hidden sm:table-cell">Progress</th>
                <th className="text-right">Solves</th>
                <th className="text-right">Points</th>
              </tr>
            </thead>
            <tbody>
              {board.map((r) => (
                <tr key={r.userId} className={r.userId === user?.id ? "bg-accent/10" : ""}>
                  <td className="font-mono">
                    {r.rank <= 3 && r.score > 0 ? ["🥇", "🥈", "🥉"][r.rank - 1] : `#${r.rank}`}
                  </td>
                  <td>
                    <Link href={`/users/${r.userId}`} className="hover:text-accent-2">{r.displayName || r.username}</Link>
                    {r.userId === user?.id && <span className="ml-2 text-xs text-accent-2">you</span>}
                  </td>
                  <td className="hidden w-1/3 sm:table-cell">
                    <div className="h-2 overflow-hidden rounded-full bg-line/60">
                      <div className="h-full rounded-full bg-gradient-to-r from-accent to-ok" style={{ width: `${top > 0 ? Math.max(0, (r.score / top) * 100) : 0}%` }} />
                    </div>
                  </td>
                  <td className="text-right font-mono">{r.solves}</td>
                  <td className="text-right font-mono font-semibold">{r.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
