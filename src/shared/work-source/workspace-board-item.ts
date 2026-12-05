import type { WorkSourceProviderId } from '../workspace-kit/workspace-instructions-config'

/** Colour and the Open/Done filter come from the category; the status name is the board's own word. */
export type WorkspaceBoardStatusCategory = 'todo' | 'in-progress' | 'done'

export type WorkspaceBoardItemType = 'feature' | 'story' | 'bug' | 'task' | 'other'

/** One work item of a workspace's board, in the same shape for every provider. */
export type WorkspaceBoardItem = {
  provider: WorkSourceProviderId
  /** Unique within the provider's account: dedupes an item present in several scopes and links children to parents. */
  key: string
  /** What the row shows in the ID column: `#12`, `ENG-4`, `PROJ-7`. */
  displayId: string
  title: string
  url: string
  type: WorkspaceBoardItemType
  status: { name: string; category: WorkspaceBoardStatusCategory }
  parent: { key: string; title: string } | null
  assignee: { login: string; name: string | null; mine: boolean } | null
  /** `owner/repo` or the GitLab project path; GitHub and GitLab only. */
  repository: string | null
  /** The provider's third grouping: Azure area path, Jira project, Linear team. */
  group: string | null
  updatedAt: string | null
  /** Indexes into the workspace's scopes that returned this item. */
  scopes: number[]
}

export type WorkspaceBoardThirdGrouping = 'repository' | 'area-path' | 'project' | 'team'

/** The provider's third Group option (the first two, Status and Feature, are shared). */
export function boardThirdGrouping(provider: WorkSourceProviderId): WorkspaceBoardThirdGrouping {
  switch (provider) {
    case 'github':
    case 'gitlab':
      return 'repository'
    case 'azure-devops':
      return 'area-path'
    case 'jira':
      return 'project'
    case 'linear':
      return 'team'
  }
}
