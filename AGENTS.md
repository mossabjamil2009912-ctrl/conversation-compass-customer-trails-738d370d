<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## ACTES import
- Preserve original ACTES routes and Arabic design; the application is imported, not redesigned.
- Keep target TanStack versions and generated Cloud modules; privileged data access uses the managed admin client only in server code, preserving the original access boundaries.
- Migration readiness is tracked in `.lovable/migrate-external-project/ledger.json`; missing external credentials or data exports must remain explicit.
- Imported PDF fonts resolve through their asset pointers, including dynamically selected Cairo fonts, so exports do not depend on removed public font binaries.

- Monitoring export merges match stations by provider identity and readings by station/timestamp, not external sequence IDs, to avoid overwriting independently generated local records.

- Station renames update only the station display name behind the existing staff password guard, preserving provider identity and telemetry links.
- Public monitoring and NOC detail views expose the shared name editor but require the staff password to save; invalidate both lists and the NOC after successful edits.
- The NOC rotates working stations every ten seconds with a session-local settings count of 3–6 (default four); use the same count for pagination and grid slots, resetting the page/timer on changes. Respect pause/reduced motion; freshness governs measurements, not inclusion. Hide card reading timestamps.

- Huawei ordinary-account monitoring is an explicit staff-only manual trial; request-scoped cookies stay on the two approved EU5 Huawei hosts, CAPTCHA/rejection is never retried, and public station views use stored readings without logging into Huawei.
- Huawei readings require provider timestamps and known units; missing channels and unsupported detail tabs stay unavailable rather than inventing measurements.

- Station report presentation isolates RTL labels from LTR values and allows multi-page exports with page numbering and ACTES watermarks; never squeeze growing device lists onto one page.
- The NOC map uses a transparent asset with undistorted terrain and remapped coordinates when cropping transparent margins; governorate-only labels keep Sanaa and Amanat Al Asimah distinct, and do not alter saved localities. Hide the top calendar date and card measurement times.
- Adjust NOC logo, map, meter and card proportions only in the scoped wallboard styles, preserving telemetry logic and rotation.
- The wallboard header uses its own transparent ACTES asset with normal blending so other logo usages remain unchanged.

- NOC map pan/zoom lives in NocMapViewport, transforming terrain and labels together without clipping to the original map box; keep controls above the terrain and compensate pointer deltas for wallboard CSS zoom to preserve touch accuracy.
- Map palette previews use component-local state and image-only filters; keep the original default until the owner chooses, so labels and telemetry remain unchanged.
- Keep the wallboard showcase overflow visible and the map above surrounding content, with unrestricted pan offsets; only the outer screen boundary clips, so moving terrain stays visible across the header and cards.
- Map tools open after a stationary long press (or Enter/Space for keyboard access), never a short tap or drag; cancel pending holds on movement, pointer end and unmount so gestures remain independent.
- Map point colors use independent component-local state and a scoped CSS variable for dots/pulses only; keep terrain palettes and governorate labels unchanged.
- NOC card visibility is stored in station_noc_metadata.hidden and filters only nocWorkingPages; retain all stations in settings and totals, and verify staff credentials in visibility writes to prevent public visitors altering the wallboard.

- NocEditable clones original wallboard grid elements for session-local movement/scaling; slot-based card transforms survive rotation, editing pauses rotation, and controls render outside canvas zoom.
- The instantaneous production meter displays summary.pv only, in MW, with unavailable data shown as a dash; never substitute load.
- Wallboard cards opt into PowerFlow's compact cross layout; keep detail/report geometry unchanged and share measured readings and flow-direction logic.
