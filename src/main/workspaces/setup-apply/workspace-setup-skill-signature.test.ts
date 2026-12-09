import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { readRepoSkillItem, skillItemSignature } from './workspace-setup-skill-files'

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

async function signatureOf(text: string): Promise<string> {
  const repo = realpathSync(mkdtempSync(join(tmpdir(), 'orca-skill-sig-')))
  dirs.push(repo)
  const folder = join(repo, '.claude', 'skills', 'deploy')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'SKILL.md'), text)
  const item = await readRepoSkillItem(repo, 'skill', 'deploy')
  if (!item) {
    throw new Error('skill not read')
  }
  return skillItemSignature(item)
}

it('gives CRLF and LF copies of a skill the same signature, and different text another', async () => {
  const lf = await signatureOf('# Deploy\nrun it\n')
  expect(await signatureOf('# Deploy\r\nrun it\r\n')).toBe(lf)
  expect(await signatureOf('# Deploy\nrun it twice\n')).not.toBe(lf)
})
