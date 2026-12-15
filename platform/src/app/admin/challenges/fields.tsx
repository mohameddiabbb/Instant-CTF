import type { Challenge, Environment } from "@/db/schema";
import { Field } from "@/components/ui";

export function ChallengeFields({ c, envs }: { c?: Partial<Challenge>; envs: Pick<Environment, "id" | "name">[] }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Identifier" hint="Stable ID, e.g. W1, N3, ROOT. Used in URLs.">
          <input name="slug" className="input font-mono" defaultValue={c?.slug ?? ""} required maxLength={32} />
        </Field>
        <Field label="Name"><input name="name" className="input" defaultValue={c?.name ?? ""} required maxLength={80} /></Field>
        <Field label="Category"><input name="category" className="input" defaultValue={c?.category ?? "Web"} required maxLength={40} list="cats" /></Field>
        <datalist id="cats"><option value="Web" /><option value="Network" /><option value="Server" /></datalist>
        <Field label="Points"><input name="value" type="number" min={0} className="input" defaultValue={c?.value ?? 100} required /></Field>
        <Field label="Difficulty">
          <select name="difficulty" className="input" defaultValue={c?.difficulty ?? "beginner"}>
            <option value="beginner">Beginner</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </select>
        </Field>
        <Field label="Visibility">
          <select name="state" className="input" defaultValue={c?.state ?? "hidden"}>
            <option value="visible">Visible to students</option><option value="hidden">Hidden</option>
          </select>
        </Field>
        <Field label="Lab">
          <select name="environmentId" className="input" defaultValue={c?.environmentId ? String(c.environmentId) : ""}>
            <option value="">No lab</option>
            {envs.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </Field>
        <Field label="Sort order"><input name="sortOrder" type="number" min={0} className="input" defaultValue={c?.sortOrder ?? 0} /></Field>
      </div>
      <Field label="Description (students see this)" hint="Plain text. {target} is replaced with the lab address. Do not name the vulnerability.">
        <textarea name="description" rows={6} className="input" defaultValue={c?.description ?? "\n\nTarget: {target}"} />
      </Field>
      <Field label="Instructor notes (admins only)" hint="Vulnerability class, learning objective, debrief notes. Never shown to students.">
        <textarea name="instructorNotes" rows={3} className="input" defaultValue={c?.instructorNotes ?? ""} />
      </Field>
    </>
  );
}
