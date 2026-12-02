import { describe, expect, it } from 'vitest'
import { WorkspaceSetupHostOpSchema } from './workspace-setup-host-ops'
import type { WorkspaceSetupHostFacts } from './workspace-setup-host-ops'
import { inspectInBatches } from './workspace-setup-inspect-batches'

describe('reading a workspace with many rule files', () => {
  it('splits 258 files into requests the host schema accepts and merges every answer', async () => {
    const files = Array.from({ length: 258 }, (_, index) => `.workspace/rules/r${index}.md`)
    const calls: { files: string[]; paths: string[] }[] = []
    const facts = await inspectInBatches(
      async (request) => {
        expect(WorkspaceSetupHostOpSchema.safeParse(request).success).toBe(true)
        calls.push({ files: request.files, paths: request.paths })
        // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: a test double; only `files` is read.
        return {
          files: Object.fromEntries(
            request.files.map((file) => [file, { problem: null, text: file }])
          )
        } as unknown as WorkspaceSetupHostFacts
      },
      { op: 'inspect', files, paths: ['.personal-docs'], clones: [] }
    )
    expect(Object.keys(facts.files)).toHaveLength(258)
    expect(calls.map((call) => call.files.length)).toEqual([128, 128, 2])
    expect(calls.map((call) => call.paths.length)).toEqual([1, 0, 0])
  })
})
