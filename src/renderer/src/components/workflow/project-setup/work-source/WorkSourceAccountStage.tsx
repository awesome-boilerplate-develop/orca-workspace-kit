import type React from 'react'
import { useEffect, useId, useState } from 'react'
import { Plus } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { cn } from '@/lib/class-names'
import { parseRemoteLocation } from '../../../../../../shared/workflow/workspace-setup-work-source-remotes'
import type { WorkSourceChosenAccount } from '../../../../../../shared/workflow/workspace-setup-work-source'
import { WorkSourceAddAccountForm } from './WorkSourceAddAccountForm'
import { WorkSourceFailureCommand } from './WorkSourceFailureCommand'
import type { WorkSourceAccountsState } from './use-work-source-accounts'
import type {
  WorkSourceAccountOption,
  WorkSourceContext,
  WorkSourceProvider,
  WorkSourceRemoteHint
} from './work-source-provider'

function matchesRemote(
  account: WorkSourceAccountOption,
  ctx: WorkSourceContext,
  hint: WorkSourceRemoteHint | null
): boolean {
  if (hint?.accountIds.includes(account.id)) {
    return true
  }
  return ctx.remotes.some((remote) => {
    const location = parseRemoteLocation(remote)
    if (!location) {
      return false
    }
    if (account.host) {
      return account.host === location.host
    }
    return account.url
      ? location.path.length > 0 &&
          account.url.includes(location.path.split('/')[0]) &&
          account.url.includes(location.host)
      : false
  })
}

/** 3.7 step 1: saved accounts of the provider (machine-wide) and the add-account form. */
export function WorkSourceAccountStage({
  provider,
  ctx,
  accounts,
  chosen,
  hint,
  onContinue,
  onOpenTerminal
}: {
  provider: WorkSourceProvider
  ctx: WorkSourceContext
  accounts: { state: WorkSourceAccountsState; reload: () => Promise<WorkSourceAccountOption[]> }
  chosen: WorkSourceChosenAccount | null
  hint: WorkSourceRemoteHint | null
  /** Verified: the step moves on to the board. */
  onContinue: (account: WorkSourceAccountOption) => void
  onOpenTerminal: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const listId = useId()
  const errorId = useId()
  const { state } = accounts
  const list = state.status === 'ready' ? state.accounts : []
  const [adding, setAdding] = useState(false)
  const [picked, setPicked] = useState<string | null>(chosen?.id ?? null)
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set())
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState<{ message: string; command?: string } | null>(null)
  // The account matching a repository remote is chosen first (3.7), else the only one.
  useEffect(() => {
    if (state.status !== 'ready' || state.accounts.some((account) => account.id === picked)) {
      return
    }
    const match = state.accounts.find((account) => matchesRemote(account, ctx, hint))
    setPicked((match ?? (state.accounts.length === 1 ? state.accounts[0] : null))?.id ?? null)
  }, [state, picked, ctx, hint])
  const addNoun = provider.accountNoun
  const remoteHost = ctx.remotes
    .map((remote) => parseRemoteLocation(remote)?.host)
    .find((host): host is string => host !== undefined)
  const verify = async (account: WorkSourceAccountOption): Promise<void> => {
    setVerifying(true)
    setError(null)
    const result = await provider.verify(account, ctx)
    setVerifying(false)
    if (result.ok) {
      onContinue(account)
    } else {
      setError({ message: result.error, command: result.command })
    }
  }
  if (state.status === 'loading') {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <LoadingSpinner />
        {t('workflow.setup.workSource.loading', 'Loading…')}
      </p>
    )
  }
  if (adding || (list.length === 0 && state.status === 'ready')) {
    return (
      <WorkSourceAddAccountForm
        provider={provider}
        ctx={ctx}
        remoteHost={remoteHost ?? null}
        formHint={hint?.formValues ?? {}}
        onBack={list.length > 0 ? () => setAdding(false) : null}
        onOpenTerminal={onOpenTerminal}
        onSaved={(account) => {
          setFresh((current) => new Set(current).add(account.id))
          setAdding(false)
          void accounts.reload().then(() => verify(account))
        }}
      />
    )
  }
  const selected = list.find((account) => account.id === picked) ?? null
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h3 id={listId} className="text-sm font-medium">
          {t('workflow.setup.workSource.savedAccounts', 'Saved {{provider}} accounts', {
            provider: provider.name
          })}
        </h3>
        <p className="text-xs text-muted-foreground">
          {t(
            'workflow.setup.workSource.pickAccount',
            'Pick the account this workspace uses, or add another.'
          )}
        </p>
      </div>
      {state.status === 'error' ? (
        <p role="alert" className="text-xs text-destructive">
          {state.error}
        </p>
      ) : null}
      <div role="radiogroup" aria-labelledby={listId} className="flex flex-col gap-2">
        {list.map((account) => (
          <label
            key={account.id}
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-lg border border-border px-3 py-2.5 text-sm',
              account.id === picked && 'border-foreground/60 bg-accent'
            )}
          >
            <input
              type="radio"
              name={listId}
              className="mt-1"
              checked={account.id === picked}
              onChange={() => {
                setPicked(account.id)
                setError(null)
              }}
            />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-2 font-medium">
                {account.label}
                {matchesRemote(account, ctx, hint) ? (
                  <Badge variant="outline">
                    {t('workflow.setup.workSource.matchesRemote', 'Matches the repository remote')}
                  </Badge>
                ) : null}
                {fresh.has(account.id) ? (
                  <Badge variant="outline">
                    {t('workflow.setup.workSource.justAdded', 'Just added')}
                  </Badge>
                ) : null}
                {account.expired ? (
                  <Badge variant="warning">
                    {t('workflow.setup.workSource.expired', 'Sign-in expired')}
                  </Badge>
                ) : null}
              </span>
              <span className="text-xs text-muted-foreground">{account.detail}</span>
            </span>
          </label>
        ))}
        <Button
          type="button"
          variant="outline"
          className="justify-start"
          onClick={() => setAdding(true)}
        >
          <Plus aria-hidden />
          {t('workflow.setup.workSource.addAnother', 'Add another {{noun}}…', { noun: addNoun })}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {t(
          'workflow.setup.workSource.accountsNote',
          'Accounts are saved on this computer for all workspaces. This workspace saves which account it uses and what it reads; other workspaces keep their own choice.'
        )}
      </p>
      <div>
        <Button
          type="button"
          disabled={!selected || verifying}
          aria-describedby={error ? errorId : undefined}
          onClick={() => selected && void verify(selected)}
        >
          {verifying ? <LoadingSpinner /> : null}
          {verifying
            ? t('workflow.setup.workSource.checking', 'Checking access…')
            : t('workflow.setup.workSource.continueAccount', 'Continue with this account')}
        </Button>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="flex flex-col gap-2 text-xs text-destructive">
          {error.message}
          {error.command ? (
            <WorkSourceFailureCommand
              command={error.command}
              checking={verifying}
              onCheckAgain={() => selected && void verify(selected)}
            />
          ) : null}
        </p>
      ) : null}
    </div>
  )
}
