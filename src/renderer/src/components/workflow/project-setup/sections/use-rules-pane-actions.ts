import type React from 'react'
import { useEffect, useRef } from 'react'
import type {
  WorkspaceSetupDraft,
  WorkspaceSetupRuleDecision
} from '../../../../../../shared/workflow/workspace-setup-draft'
import type { WorkspaceSetupMemberEdit } from '../../../../../../shared/workflow/workspace-setup-member-edits'
import {
  applyRuleEdits,
  ruleTransactionInverse
} from '../../../../../../shared/workflow/workspace-setup-rule-transactions'
import type { RuleDestination } from './RulesManualEdit'
import { popRulesUndo, pushRulesUndo } from './rules-pane-undo'

const removeSelector = (id: string): string =>
  `[data-setup-rule="${CSS.escape(id)}"] [data-setup-rule-remove]`

/** The Rules pane's member changes (3.5): each one a transaction Undo reverses in full; × keeps focus in the pane. */
export function useRulesPaneActions({
  paneRef,
  undoKey,
  rules,
  kind,
  onEdit,
  whenFor,
  onPlaceRule
}: {
  paneRef: React.RefObject<HTMLElement | null>
  undoKey: string
  rules: WorkspaceSetupDraft['rules']
  kind: WorkspaceSetupDraft['kind']
  onEdit: (edit: WorkspaceSetupMemberEdit) => void
  whenFor: (file: string) => string
  onPlaceRule: ((row: WorkspaceSetupRuleDecision) => void) | null
}): {
  edit: (edits: WorkspaceSetupMemberEdit[]) => void
  remove: (row: WorkspaceSetupRuleDecision, order: readonly string[]) => void
  undo: () => void
  moveTo: (row: WorkspaceSetupRuleDecision, destination: RuleDestination) => void
} {
  // After × the removed button is gone: focus goes to the next row's ×, or to Undo.
  const focusNext = useRef<string | null>(null)
  useEffect(() => {
    const selector = focusNext.current
    if (!selector) {
      return undefined
    }
    focusNext.current = null
    const frame = requestAnimationFrame(() => {
      const target =
        paneRef.current?.querySelector<HTMLElement>(selector) ??
        paneRef.current?.querySelector<HTMLElement>('[data-setup-rules-undo]')
      target?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [paneRef, rules])

  /** One member change: applied, with the edits that reverse all of it (rows and file `when`s) kept for Undo. */
  const edit = (edits: WorkspaceSetupMemberEdit[]): void => {
    const inverse = ruleTransactionInverse(rules, applyRuleEdits(rules, kind, edits))
    if (inverse.length > 0) {
      pushRulesUndo(undoKey, inverse)
    }
    edits.forEach(onEdit)
  }
  const remove = (row: WorkspaceSetupRuleDecision, order: readonly string[]): void => {
    const at = order.indexOf(row.id)
    const next = order[at + 1] ?? order[at - 1]
    focusNext.current = next ? removeSelector(next) : '[data-setup-rules-undo]'
    edit([{ kind: 'rule', id: row.id, patch: { removed: true, included: false } }])
  }
  const undo = (): void => {
    popRulesUndo(undoKey)?.forEach(onEdit)
  }
  const moveTo = (row: WorkspaceSetupRuleDecision, destination: RuleDestination): void => {
    switch (destination.kind) {
      case 'agent':
        // The row's place is the agent's again, so the placement it answers with lands on this row.
        edit([{ kind: 'rule-unpin', id: row.id }])
        onPlaceRule?.(row)
        return
      case 'file': {
        const known = whenFor(destination.file)
        const when = destination.when || known
        edit([
          {
            kind: 'rule',
            id: row.id,
            patch: { action: 'move-to-rules', ruleFile: destination.file, when }
          },
          // A new `when` for the file is the member's: no agent row for that file overrides it.
          ...(destination.when && destination.when !== known
            ? [
                {
                  kind: 'rule-file-group' as const,
                  file: destination.file,
                  patch: { when: destination.when }
                }
              ]
            : [])
        ])
        return
      }
      case 'doc-link':
        edit([
          {
            kind: 'rule',
            id: row.id,
            patch: {
              action: 'doc-link',
              ruleFile: null,
              title: `${destination.path} — ${row.title}`
            }
          }
        ])
        return
      case 'always':
      case 'keep':
      case 'merge-skill':
        edit([{ kind: 'rule', id: row.id, patch: { action: destination.kind, ruleFile: null } }])
    }
  }

  return { edit, remove, undo, moveTo }
}
