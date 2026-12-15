import { saveSettingsAction } from "@/app/actions/admin";
import { ActionForm, DateTimeInput, SubmitButton } from "@/components/forms";
import { Field, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/server/auth/session";
import { getSettings } from "@/server/settings";

export const metadata = { title: "Settings" };

export default async function AdminSettings() {
  await requireAdmin();
  const s = await getSettings();
  return (
    <div>
      <PageHeader title="Event settings" subtitle="Times are entered in your own time zone." />
      <div className="card">
        <ActionForm action={saveSettingsAction}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="CTF name"><input name="ctfName" className="input" defaultValue={s.ctfName} required maxLength={80} /></Field>
            <Field label="Wrong flags allowed per minute"><input name="wrongSubmissionsPerMinute" type="number" min={1} className="input" defaultValue={s.wrongSubmissionsPerMinute} /></Field>
          </div>
          <Field label="Tagline"><input name="tagline" className="input" defaultValue={s.tagline} maxLength={300} /></Field>
          <Field label="Announcement" hint="Shown on the home page and dashboards. Leave empty for none.">
            <textarea name="announcement" rows={3} className="input" defaultValue={s.announcement} maxLength={2000} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Start" hint="Empty: open now"><DateTimeInput name="startAt" defaultValue={s.startAt} /></Field>
            <Field label="End" hint="Empty: no end"><DateTimeInput name="endAt" defaultValue={s.endAt} /></Field>
            <Field label="Freeze scoreboard at" hint="Empty: never"><DateTimeInput name="freezeAt" defaultValue={s.freezeAt} /></Field>
          </div>
          <div className="flex flex-wrap gap-6 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" name="scoreboardPublic" defaultChecked={s.scoreboardPublic} /> Scoreboard visible without logging in (projector)</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="registrationOpen" defaultChecked={s.registrationOpen} /> Open self-registration (off in the original event)</label>
          </div>
          <SubmitButton>Save settings</SubmitButton>
        </ActionForm>
      </div>
    </div>
  );
}
