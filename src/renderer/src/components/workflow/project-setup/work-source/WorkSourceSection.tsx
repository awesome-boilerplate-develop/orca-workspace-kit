import type React from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { Badge } from '@/components/ui/badge'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { includedDraftRepos } from '../../../../../../shared/workflow/workspace-setup-draft'
import {
  emptyWorkSourceFlow,
  resumedWorkSourceEdit,
  skippedWorkSourceFlow,
  workSourceFromFlow,
  type WorkSourceChosenAccount,
  type WorkSourceConnection,
  type WorkSourceFlow
} from '../../../../../../shared/workflow/workspace-setup-work-source'
import { detectWorkSource } from '../../../../../../shared/workflow/workspace-setup-work-source-remotes'
import type {
  WorkSourceProviderId,
  WorkSourceScope
} from '../../../../../../shared/workspace-kit/workspace-instructions-config'
import type { WorkspaceSetupSectionProps } from '../sections/setup-section-props'
import { workSourceContextOf } from './work-source-context'
import { WORK_SOURCE_PROVIDER_LIST, workSourceProvider } from './work-source-providers'
import { useWorkSourceAccounts } from './use-work-source-accounts'
import { useWorkSourceHint } from './use-work-source-hint'
import { WorkSourceAccountStage } from './WorkSourceAccountStage'
import { GitHubProjectReady } from './GitHubProjectReady'
import { GitHubProjectStage } from './GitHubProjectStage'
import { WorkSourceReady } from './WorkSourceReady'
import { WorkSourceScopeStage } from './WorkSourceScopeStage'
import { WorkSourceStepper } from './WorkSourceStepper'

type Value = { workSource: WorkSourceConnection | null; flow: WorkSourceFlow | null | undefined }

/** 3.7 Work Source: skip or connect one account of one provider and choose the scopes this workspace reads. */
export function WorkSourceSection({
  value,
  onEdit,
  context,
  onOpenTerminal
}: WorkspaceSetupSectionProps<Value> & { onOpenTerminal: () => void }): React.JSX.Element {
  const t = useTranslate()
  const { flow } = value
  const repos = includedDraftRepos(context.draft)
  const detected = detectWorkSource(
    repos.map((repo) => ({
      name: repo.path === '.' ? context.root.name : repo.path,
      remoteUrl: repo.remoteUrl
    }))
  )
  const ctx = workSourceContextOf(context)
  const mode = flow?.mode ?? 'connect'
  const providerId: WorkSourceProviderId | null = flow?.provider ?? detected?.provider ?? null
  const provider = providerId ? workSourceProvider(providerId) : null
  const accounts = useWorkSourceAccounts(mode === 'connect' ? provider : null, ctx)
  const hint = useWorkSourceHint(mode === 'connect' ? provider : null, ctx)
  const current = flow ?? emptyWorkSourceFlow(providerId)
  const write = (next: WorkSourceFlow, confirmed = false): void =>
    onEdit({
      kind: 'work-source',
      workSource: confirmed ? workSourceFromFlow(next) : null,
      flow: next
    })
  const chooseProvider = (id: WorkSourceProviderId): void => {
    if (id !== providerId) {
      write(emptyWorkSourceFlow(id))
    } else if (!flow) {
      write(emptyWorkSourceFlow(id))
    }
  }
  const chooseAccount = (account: WorkSourceChosenAccount): void =>
    write({
      ...current,
      provider: providerId,
      stage: 'scope',
      account,
      scopes: current.scopes.length > 0 ? current.scopes : [{}]
    })
  const setScopes = (scopes: WorkSourceScope[]): void => write({ ...current, scopes })
  const markComplete = (complete: boolean): void => {
    const connection = complete ? workSourceFromFlow(current) : null
    const saved = value.workSource
    if (JSON.stringify(connection) === JSON.stringify(saved)) {
      return
    }
    const stale =
      saved !== null && JSON.stringify(workSourceFromFlow(current)) !== JSON.stringify(saved)
    if (complete || stale) {
      write(current, complete)
    }
  }
  const confirmScopes = (): void => write({ ...current, stage: 'ready' }, true)
  const backToScope = (): void => write({ ...current, stage: 'scope' })
  const backToAccount = (): void => write({ ...current, stage: 'account' })
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {t(
          'workflow.setup.workSource.lead',
          'Connect where your team tracks work. Aurox only reads it: stories and tasks show up in Tasks, and later steps can start from a ticket. Sign-ins stay on this computer and are never written to the workspace.'
        )}
      </p>
      {detected ? (
        <p className="flex flex-wrap items-center gap-2 text-sm" data-work-source-detected>
          <Badge variant="outline">{t('workflow.setup.workSource.detected', 'Detected')}</Badge>
          <span className="min-w-0 break-words">
            {t(
              'workflow.setup.workSource.detectedReason',
              '{{provider}} · the remote of {{repos}} is {{remote}}',
              {
                provider: workSourceProvider(detected.provider).name,
                repos: detected.repos.join(', '),
                remote: detected.remote
              }
            )}
          </span>
        </p>
      ) : null}
      <ToggleGroup
        type="single"
        variant="segmented-pill"
        aria-label={t('workflow.setup.workSource.modeLabel', 'Work source')}
        value={mode}
        onValueChange={(next) => {
          if (next === 'skip') {
            onEdit({ kind: 'work-source', workSource: null, flow: skippedWorkSourceFlow(flow) })
          } else if (next === 'connect') {
            onEdit({ kind: 'work-source', ...resumedWorkSourceEdit(flow) })
          }
        }}
      >
        <ToggleGroupItem value="skip">
          {t('workflow.setup.workSource.skip', 'Skip · connect later')}
        </ToggleGroupItem>
        <ToggleGroupItem value="connect">
          {t('workflow.setup.workSource.connect', 'Connect board')}
        </ToggleGroupItem>
      </ToggleGroup>
      {mode === 'skip' ? (
        <p className="text-sm text-status-warning-text">
          {t(
            'workflow.setup.workSource.skippedNote',
            'Skipped. You can connect a board later from Project Setup → Work Source; nothing about boards is written.'
          )}
        </p>
      ) : (
        <>
          <RadioGroup
            layout="default"
            className="grid-cols-[repeat(auto-fill,minmax(9rem,1fr))]"
            aria-label={t('workflow.setup.workSource.providerLabel', 'Provider')}
            value={providerId ?? ''}
            onValueChange={(id) => {
              const entry = WORK_SOURCE_PROVIDER_LIST.find((candidate) => candidate.id === id)
              if (entry) {
                chooseProvider(entry.id)
              }
            }}
          >
            {WORK_SOURCE_PROVIDER_LIST.map((entry) => (
              <RadioGroupItem
                key={entry.id}
                value={entry.id}
                variant="card"
                data-work-source-provider={entry.id}
              >
                <span className="flex flex-col gap-1">
                  <span className="text-sm font-medium">{entry.name}</span>
                  {detected?.provider === entry.id ? (
                    <span className="text-xs text-status-success">
                      {t('workflow.setup.workSource.detected', 'Detected')}
                    </span>
                  ) : null}
                </span>
              </RadioGroupItem>
            ))}
          </RadioGroup>
          {provider ? (
            <div
              className="flex flex-col gap-3 rounded-lg border border-border p-4"
              data-work-source-stage={current.stage}
            >
              <WorkSourceStepper stage={current.stage} />
              {current.stage === 'account' || !current.account ? (
                <WorkSourceAccountStage
                  key={provider.id}
                  provider={provider}
                  ctx={ctx}
                  accounts={accounts}
                  chosen={current.account}
                  hint={hint}
                  onContinue={chooseAccount}
                  onOpenTerminal={onOpenTerminal}
                />
              ) : current.stage === 'scope' && provider.id === 'github' ? (
                <GitHubProjectStage
                  account={current.account}
                  ctx={ctx}
                  scopes={current.scopes}
                  onScopes={setScopes}
                  onComplete={markComplete}
                  onChangeAccount={backToAccount}
                  onConfirm={confirmScopes}
                />
              ) : current.stage === 'scope' ? (
                <WorkSourceScopeStage
                  provider={provider}
                  account={current.account}
                  ctx={ctx}
                  hintProject={hint?.project}
                  scopes={current.scopes}
                  onScopes={setScopes}
                  onComplete={markComplete}
                  onChangeAccount={backToAccount}
                  onConfirm={confirmScopes}
                />
              ) : provider.id === 'github' ? (
                <GitHubProjectReady
                  account={current.account}
                  scopes={current.scopes}
                  onChange={backToScope}
                />
              ) : (
                <WorkSourceReady
                  provider={provider}
                  account={current.account}
                  scopes={current.scopes}
                  ctx={ctx}
                  onChange={backToScope}
                />
              )}
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
