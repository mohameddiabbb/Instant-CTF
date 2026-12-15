import type { LabView } from "@/server/infra/adapter";
import { LabButtons } from "./challenge-client";

const tone: Record<string, string> = {
  online: "bg-ok",
  offline: "bg-danger",
  unknown: "bg-accent",
  "not-configured": "bg-muted",
};
const label: Record<string, string> = {
  online: "Lab online",
  offline: "Lab offline",
  unknown: "Lab",
  "not-configured": "Lab address not published yet",
};

export function LabStatus({ lab, slug, name }: { lab: LabView; slug?: string; name?: string }) {
  return (
    <div className="card space-y-3">
      <div className="flex items-center gap-2">
        <span className={`h-2.5 w-2.5 rounded-full ${tone[lab.status]}`} aria-hidden="true" />
        <span className="text-sm font-semibold">{label[lab.status]}</span>
        {name && <span className="text-xs text-muted">· {name}</span>}
      </div>
      {lab.url && (
        <div>
          <div className="label">Target</div>
          <a href={lab.url} target="_blank" rel="noopener noreferrer nofollow" className="link break-all font-mono text-sm">{lab.url}</a>
        </div>
      )}
      {lab.status === "offline" && !lab.canLaunch && (
        <p className="text-xs text-muted">The lab runs outside this platform. You can still read challenges and submit flags; tell your instructor it looks down.</p>
      )}
      {lab.status === "not-configured" && (
        <p className="text-xs text-muted">Your instructor will announce where the lab is.</p>
      )}
      {lab.expiresAt && <p className="text-xs text-muted">Your lab stops automatically at {new Date(lab.expiresAt).toUTCString()}.</p>}
      {slug && (lab.canLaunch || lab.canReset) && <LabButtons slug={slug} canLaunch={lab.canLaunch} canReset={lab.canReset} />}
    </div>
  );
}
