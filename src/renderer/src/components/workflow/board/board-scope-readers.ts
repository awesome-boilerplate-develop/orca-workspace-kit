import type { WorkSourceProviderId } from '../../../../../shared/workspace-kit/workspace-instructions-config'
import type { BoardScopeFactory } from './board-read-types'
import { azureBoardReader } from './readers/azure-board-reader'
import { githubBoardReader } from './readers/github-board-reader'
import { gitlabBoardReader } from './readers/gitlab-board-reader'
import { jiraBoardReader } from './readers/jira-board-reader'
import { linearBoardReader } from './readers/linear-board-reader'

export const BOARD_SCOPE_READERS: Record<WorkSourceProviderId, BoardScopeFactory> = {
  'azure-devops': azureBoardReader,
  github: githubBoardReader,
  gitlab: gitlabBoardReader,
  jira: jiraBoardReader,
  linear: linearBoardReader
}
