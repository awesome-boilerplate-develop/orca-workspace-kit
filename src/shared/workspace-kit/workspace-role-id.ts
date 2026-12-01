// Role ids that can travel on a command line as they are (spec 3.12): the setup prompt's `--roles` and the CLI's
// parse of it share this grammar, so a role read from a workspace file can never change the command an agent runs.

const WORKSPACE_ROLE_ID = /^[A-Za-z0-9][A-Za-z0-9-]{0,63}$/

export function isWorkspaceRoleId(value: string): boolean {
  return WORKSPACE_ROLE_ID.test(value)
}

/** The `--roles` value for this catalog, or null when a role is not a plain id (older catalogs stay usable as data). */
export function encodeWorkspaceRoleList(roles: readonly string[]): string | null {
  return roles.length > 0 && roles.every(isWorkspaceRoleId) ? roles.join(',') : null
}

export type WorkspaceRoleListParse =
  | { ok: true; roles: string[] }
  | { ok: false; invalid: string | null }

/** The CLI's reading of `--roles`: comma-separated ids; `invalid` names the first one outside the grammar. */
export function parseWorkspaceRoleList(value: string): WorkspaceRoleListParse {
  const roles = value
    .split(',')
    .map((role) => role.trim())
    .filter((role) => role.length > 0)
  if (roles.length === 0) {
    return { ok: false, invalid: null }
  }
  const invalid = roles.find((role) => !isWorkspaceRoleId(role))
  return invalid === undefined ? { ok: true, roles } : { ok: false, invalid }
}
