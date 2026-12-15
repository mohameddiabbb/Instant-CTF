// Flags come only from environment variables (set in the lab's own Vercel
// project), so the public repository never contains them.
export function flag(id) {
  const v = process.env[`FLAG_${id}`];
  return v && v.trim() ? v.trim() : `INSTANT{${id.toLowerCase()}_flag_not_configured}`;
}
