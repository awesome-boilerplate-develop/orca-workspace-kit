import type { WorkSourceConnection } from '../../../../../shared/workflow/workspace-setup-work-source'
import { workSourceProvider } from '../project-setup/work-source/work-source-providers'
import type { WorkSourceContext } from '../project-setup/work-source/work-source-provider'

export type BoardAccountResolution =
  | { kind: 'found'; accountId: string }
  | { kind: 'expired' }
  | { kind: 'failed'; message: string }

/**
 * The saved connection names an account by url and sign-in name only; the adapters key on their own account id,
 * so the machine's accounts are listed and the saved one matched, as the settings page does.
 */
export async function resolveBoardAccount(
  connection: WorkSourceConnection,
  ctx: WorkSourceContext
): Promise<BoardAccountResolution> {
  const provider = workSourceProvider(connection.provider)
  const listed = await provider.listAccounts(ctx)
  if (!listed.ok) {
    return { kind: 'failed', message: listed.error }
  }
  const found = listed.value.find(
    (account) =>
      (account.url ?? '') === (connection.url ?? '') &&
      (account.account ?? '') === (connection.account ?? '')
  )
  if (!found || found.expired) {
    return { kind: 'expired' }
  }
  const verified = await provider.verify(found, ctx)
  return verified.ok ? { kind: 'found', accountId: found.id } : { kind: 'expired' }
}
