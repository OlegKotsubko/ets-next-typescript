# User roles and user management — design

**Date:** 2026-12-31 · **Status:** approved by the user in conversation

## Why
Every account can do everything, including deleting tournaments, and accounts can only be made with a script on the server. Different people run titles, MIDI and data, some of them only for one tournament.

## Decided by the user
- Roles: superadmin, title operator, MIDI operator, data operator. **Several per person**, the same in every tournament they are assigned to.
- Operators see **only assigned tournaments**; a superadmin sees all.
- The Data, Overlays and MIDI tabs and tiles outside a person's roles are **shown disabled** (first agreed as hidden, changed later the same day); their address shows "No access" and the API answers 403.
- **Rundowns and their templates belong to whoever created them** (added later the same day): everyone sees only their own, superadmins included, so two operators can work on one tournament.
- Existing accounts become superadmins when the migration runs.

| | superadmin | title | midi | data |
|---|---|---|---|---|
| Users and all passwords; File Management; tournaments: create, settings, delete | ✓ | | | |
| Rundowns and controller | ✓ | ✓ | | |
| MIDI page | ✓ | | ✓ | |
| Data (entities, media, theme) | ✓ | | | ✓ |
| Reading entities and uploading, as title forms need | ✓ | ✓ | | ✓ |

## Approaches
1. **better-auth's admin plugin (picked).** Roles, blocking and passwords come from the login library already in use; assignment and access checks are ours.
2. Everything ourselves. Full control, but more security code to maintain.

## How
- `users.role` holds a comma-separated list (the plugin's format); `project_members` holds assignments.
- One guard, `authorize(req, area, projectId?)`, in every signed-in route; layouts do the same for pages. Roles are read from the database on each request, so a change applies at once.
- The plugin's own HTTP endpoints are switched off: only our `/api/users` routes reach it, because they add the rules it lacks (you cannot demote yourself, assignments).
- Rundown routes check that the rundown belongs to the tournament in the address, and an overlay to the rundown. Without that, an operator could drive another tournament's show.
- The MIDI sender list shows only people who can run titles in that tournament. Names are required and are not the email.

## Not included
Roles that differ per tournament, email invitations, password recovery by email, an audit log.
