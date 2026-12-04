import type React from 'react'
import { useId } from 'react'
import { CircleCheck } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { hasReachedAppVersion } from '../../../../../../shared/app-lifecycle/identity/app-version'
import type { WorkspaceSetupDraft } from '../../../../../../shared/workflow/workspace-setup-draft'
import {
  AGENTS_MD_FILE,
  WORKSPACE_INSTRUCTIONS_PATH
} from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import { WarningText } from '../../workspace-kit/WorkspaceKitStatus'
import { TWO_COLUMN_CLASS } from '../settings/settings-topic-columns'
import type { WorkspaceSetupSectionProps } from './setup-section-props'
import { SetupFilePreview } from './SetupFilePreview'

const CLAUDE_VERSION_COMMAND = 'claude --version'

/** 3.8: Claude Code versions before this one do not read `AGENTS.md` imports as setup expects. */
export const MIN_CLAUDE_VERSION = '2.1.277'

function ClaudeCheck({
  value,
  onEdit,
  context
}: WorkspaceSetupSectionProps<WorkspaceSetupDraft['agentInstructions']>): React.JSX.Element {
  const t = useTranslate()
  const switchId = useId()
  const check = value.claudeCheck
  const version = value.claudeVersion
  let line: React.ReactNode = null
  switch (check?.status) {
    case undefined:
      line = (
        <p className="text-xs text-muted-foreground">
          {t('workflow.setup.claude.checking', 'Checking for Claude memory files…')}
        </p>
      )
      break
    case 'none':
      line = (
        <p className="text-sm">
          {t(
            'workflow.setup.claude.none',
            'No CLAUDE.md here: AGENTS.md is all Claude Code needs. Aurox does not create CLAUDE.md.'
          )}
        </p>
      )
      break
    case 'imports-agents-md':
      line = (
        <p className="flex items-center gap-1.5 text-sm">
          <CircleCheck className="size-4 text-muted-foreground" aria-hidden />
          {t('workflow.setup.claude.imports', 'Claude memory already imports @AGENTS.md.')}
        </p>
      )
      break
    case 'needs-import':
      line = (
        <div className="flex items-start gap-3">
          <Switch
            id={switchId}
            checked={value.addAgentsImport}
            onCheckedChange={(add) => onEdit({ kind: 'claude-import', add })}
          />
          <div className="flex flex-col gap-0.5">
            <Label htmlFor={switchId} variant="dialog">
              {t('workflow.setup.claude.addImport', 'Add @AGENTS.md to {{file}}', {
                file: check.target
              })}
            </Label>
            <p className="text-xs text-muted-foreground">
              {t(
                'workflow.setup.claude.needsImport',
                'Claude Code reads {{file}} instead of AGENTS.md here. Aurox adds one import line in its own block; you approve it on Review.',
                { file: check.target }
              )}
            </p>
          </div>
        </div>
      )
      break
    case 'parent-only':
      line = (
        <WarningText>
          {t(
            'workflow.setup.claude.parentOnly',
            'A CLAUDE.md in a parent folder does not import this workspace’s AGENTS.md. Aurox does not write outside the workspace; add @AGENTS.md there yourself if Claude Code should read it.'
          )}
        </WarningText>
      )
      break
  }
  const old = version !== null && !hasReachedAppVersion(version, MIN_CLAUDE_VERSION)
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border px-4 py-3">
      <span className="text-sm font-medium">{t('workflow.setup.claude.title', 'Claude Code')}</span>
      {line}
      <p className="font-mono text-xs text-muted-foreground" data-setup-claude-version>
        {`${CLAUDE_VERSION_COMMAND} · `}
        {version ?? (context.facts ? t('workflow.setup.claude.notFound', 'not found') : '…')}
      </p>
      {old ? (
        <WarningText>
          {t(
            'workflow.setup.claude.old',
            'Claude Code {{version}} is older than {{min}}. Update it so it reads the workspace instructions.',
            { version, min: MIN_CLAUDE_VERSION }
          )}
        </WarningText>
      ) : null}
    </div>
  )
}

/**
 * 3.8 Agent Instructions: Orca's block at the top of `AGENTS.md`, the generated `.workspace/instructions.md`, and the
 * Claude Code check (import offered only for an unimported root CLAUDE file).
 */
export function AgentInstructionsSection(
  props: WorkspaceSetupSectionProps<WorkspaceSetupDraft['agentInstructions']> & {
    /** Settings page: the two file previews sit side by side on a wide window. */
    columns?: boolean
  }
): React.JSX.Element {
  const t = useTranslate()
  const { context } = props
  const agentsTask = context.plan?.tasks.find((task) => task.id === 'agents-md') ?? null
  const instructionsTask = context.plan?.tasks.find((task) => task.id === 'instructions') ?? null
  const single = context.draft.kind === 'single-repo'
  const { columns = false, ...claudeProps } = props
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted-foreground">
        {t(
          'workflow.setup.instructions.lead',
          'Every agent opened at the root reads AGENTS.md, and Aurox’s one-line block there sends it to .workspace/instructions.md first.'
        )}
      </p>
      {single ? (
        <WarningText>
          {agentsTask?.kind === 'create'
            ? t(
                'workflow.setup.instructions.singleCreate',
                'This repository has no AGENTS.md yet: Aurox creates it, and the new file shows in git status.'
              )
            : t(
                'workflow.setup.instructions.singleTracked',
                'AGENTS.md is tracked by this repository; the Aurox block shows in git status.'
              )}
        </WarningText>
      ) : null}
      <div className={columns ? TWO_COLUMN_CLASS : 'contents'}>
        <SetupFilePreview
          title={AGENTS_MD_FILE}
          task={agentsTask}
          text={agentsTask?.preview ?? null}
          blockOnly
        />
        <SetupFilePreview
          title={WORKSPACE_INSTRUCTIONS_PATH}
          task={instructionsTask}
          text={context.plan?.instructionsPreview ?? null}
          emptyText={
            context.plan && context.plan.problems.length > 0
              ? t(
                  'workflow.setup.instructions.blocked',
                  'The preview appears once the problems listed on Review & Apply are fixed.'
                )
              : undefined
          }
        />
      </div>
      <ClaudeCheck {...claudeProps} />
    </div>
  )
}
