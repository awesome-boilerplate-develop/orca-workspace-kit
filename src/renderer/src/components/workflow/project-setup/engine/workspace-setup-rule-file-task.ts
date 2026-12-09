import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { getDiskBaselineSignature } from '../../../../../../shared/file-write/disk-baseline-signature'
import { WORKSPACE_RULES_DIR } from '../../../../../../shared/workspace-kit/workspace-managed-blocks'
import type { WorkspaceSetupApplyOp } from '../../../../../../shared/workflow/workspace-setup-plan'
import { activeRuleFiles } from '../../../../../../shared/workflow/workspace-setup-draft-checks'
import { requireWritten } from './workspace-setup-apply-tasks'
import { callWorkspaceSetupHostOp, type WorkspaceSetupRoot } from './workspace-setup-root'

/** The rule text comes from the draft and must still be the text Review signed; an edit since needs a new Review. */
export async function writeRuleFile(
  workspaceKey: string,
  root: WorkspaceSetupRoot,
  pinned: string,
  op: Extract<WorkspaceSetupApplyOp, { type: 'rule-file' }>
): Promise<void> {
  const draft = useAppStore.getState().workspaceSetupByWorkspace[workspaceKey]?.draft
  const rule = draft
    ? activeRuleFiles(draft).find((candidate) => candidate.file === op.file)
    : undefined
  if (
    !rule ||
    rule.when !== op.when ||
    getDiskBaselineSignature(rule.content) !== op.contentSignature
  ) {
    throw new Error(
      translate(
        'workflow.setup.apply.ruleChanged',
        'The rule {{file}} changed since Review. Review setup and Apply again.',
        { file: op.file }
      )
    )
  }
  const path = `${WORKSPACE_RULES_DIR}/${op.file}`
  const expect = op.createOnly ? { expect: { kind: 'absent' as const } } : {}
  requireWritten(
    path,
    op.append
      ? await callWorkspaceSetupHostOp(
          root,
          { op: 'append-rule-lines', path, when: rule.when, content: rule.content },
          pinned
        )
      : await callWorkspaceSetupHostOp(
          root,
          {
            op: 'edit-file',
            path,
            // A file absent at Review is created whole: no lines to keep, and every host serves this shape.
            edit: { type: 'rule-file', rule: { when: rule.when, content: rule.content } },
            ...expect
          },
          pinned
        )
  )
}
