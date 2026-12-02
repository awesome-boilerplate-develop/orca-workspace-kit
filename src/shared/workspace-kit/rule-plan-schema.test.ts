import { describe, expect, it } from 'vitest'
import { parseSetupChatPlanFile } from './setup-chat-plan-file'

function item(id: string, text: string): Record<string, unknown> {
  return { id, text, origin: 'chat', decision: 'always', why: 'because' }
}

function issues(...items: Record<string, unknown>[]): { field: string; message: string }[] {
  const parsed = parseSetupChatPlanFile(
    JSON.stringify({ schemaVersion: 1, kind: 'rule-plan', items })
  )
  return parsed.ok ? [] : parsed.issues
}

describe('the rule-plan check on rule text', () => {
  it('flags bare placeholders with the item id and a fix, and passes them in backticks', () => {
    const bare = issues(
      item(
        'use-bun',
        'Use bun for install and scripts (bun install, bun run <script>); never npm.'
      ),
      item('no-push-main', 'Never push directly to main; create a feature/<short-name> branch.')
    )
    expect(bare.map((issue) => issue.field)).toEqual(['items.0.text', 'items.1.text'])
    expect(bare[0].message).toContain('item use-bun')
    expect(bare[0].message).toContain('wrap it in backticks')
    expect(
      issues(
        item('use-bun', 'Use bun (bun install, `bun run <script>`); never npm.'),
        item('no-push-main', 'Never push directly to main; create a `feature/<short-name>` branch.')
      )
    ).toEqual([])
  })

  it('flags HTML comments, headings, relative links and images, and passes absolute links', () => {
    for (const text of [
      'Keep it <!-- note -->',
      '# Heading',
      'See [the guide](docs/guide.md)',
      'Look at ![logo](assets/logo.png)',
      '- nested'
    ]) {
      expect(
        issues(item('a-rule', text)).map((issue) => issue.field),
        text
      ).toEqual(['items.0.text'])
    }
    expect(issues(item('a-rule', 'See [the guide](https://example.com/guide)'))).toEqual([])
  })

  it('flags bare HTML in a when line and passes it in backticks', () => {
    const withWhen = (when: string): Record<string, unknown> => ({
      id: 'dev-flow',
      text: 'Use `bun`.',
      origin: 'chat',
      decision: 'rule-file',
      ruleFile: 'dev-workflow.md',
      when,
      why: 'because'
    })
    expect(
      issues(withWhen('Before running <script> commands')).map((issue) => issue.field)
    ).toEqual(['items.0.when'])
    expect(issues(withWhen('Before running `<script>` commands'))).toEqual([])
  })
})
