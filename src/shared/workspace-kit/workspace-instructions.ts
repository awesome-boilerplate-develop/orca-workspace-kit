import { Document, parseDocument } from 'yaml'
import type { LineEnding, MarkedBlockError, MarkedBlockSpec } from './marked-block'
import { detectLineEnding, markerLines, readMarkedBlock, upsertMarkedBlock } from './marked-block'
import { GENERATED_BLOCK_WORDING } from './marked-block-wording'
import { splitFrontmatter } from './markdown-frontmatter-split'
import type { WorkspaceDocLink } from './workspace-instructions-body'
import { readWorkspaceAlwaysLines, readWorkspaceDocLinks } from './workspace-instructions-body'
import type { WorkspaceInstructionsConfig } from './workspace-instructions-config'
import {
  validateWorkspaceInstructionsConfig,
  WORKSPACE_INSTRUCTIONS_KEY_ORDER
} from './workspace-instructions-config'
import type { FileSplice } from './workspace-file-splices'
import {
  dropLegacyWorkSourceKeys,
  flowScalarSequences,
  patchValue
} from './workspace-frontmatter-patch'
import { sameWorkspaceConfig } from './workspace-instructions-owned-keys'
import { hasYamlAnchors, unownedFrontmatterChanged } from './workspace-frontmatter-unowned'

export type WorkspaceInstructionsError =
  | 'missing-frontmatter'
  | 'invalid-yaml'
  | 'unsupported-schema-version'
  | 'invalid-config'
  | MarkedBlockError

export type WorkspaceInstructionsReadResult =
  | {
      ok: true
      config: WorkspaceInstructionsConfig
      /** Lines inside the generated block; null when the block is missing. */
      generatedLines: string[] | null
      docLinks: WorkspaceDocLink[]
      alwaysLines: string[]
    }
  | { ok: false; error: WorkspaceInstructionsError; detail?: string }

export type WorkspaceInstructionsUpdate = {
  config: WorkspaceInstructionsConfig
  generatedLines: readonly string[]
}

export type WorkspaceInstructionsWriteResult =
  | { ok: true; text: string; changed: boolean }
  | { ok: false; error: WorkspaceInstructionsError; detail?: string }

const YAML_TO_STRING = { lineWidth: 0, flowCollectionPadding: false } as const

function generatedBlockSpec(lines: readonly string[]): MarkedBlockSpec {
  return { syntax: 'html-comment', ...GENERATED_BLOCK_WORDING, lines, placement: 'top' }
}

/** The two marker lines Aurox writes around the generated block. */
export function generatedBlockMarkerLines(): { begin: string; end: string } {
  return markerLines(generatedBlockSpec([]))
}

type ParsedFrontmatter =
  | { ok: true; doc: Document; config: WorkspaceInstructionsConfig }
  | { ok: false; error: WorkspaceInstructionsError; detail?: string }

function parseFrontmatter(yaml: string): ParsedFrontmatter {
  try {
    const doc = parseDocument(yaml)
    if (doc.errors.length > 0) {
      return { ok: false, error: 'invalid-yaml', detail: doc.errors[0].message }
    }
    const validation = validateWorkspaceInstructionsConfig(doc.toJS())
    return validation.ok ? { ok: true, doc, config: validation.config } : validation
  } catch (error) {
    return { ok: false, error: 'invalid-yaml', detail: String(error) }
  }
}

export function readWorkspaceInstructions(text: string): WorkspaceInstructionsReadResult {
  const split = splitFrontmatter(text)
  if (!split) {
    return { ok: false, error: 'missing-frontmatter' }
  }
  const parsed = parseFrontmatter(split.yaml)
  if (!parsed.ok) {
    return parsed
  }
  const block = readMarkedBlock(split.body, 'html-comment', GENERATED_BLOCK_WORDING)
  if (!block.ok) {
    return block
  }
  return {
    ok: true,
    config: parsed.config,
    generatedLines: block.lines,
    docLinks: block.lines ? readWorkspaceDocLinks(block.lines) : [],
    alwaysLines: block.lines ? readWorkspaceAlwaysLines(block.lines) : []
  }
}

/** Unchanged frontmatter keeps its bytes; a change patches only the changed YAML nodes. */
export function writeWorkspaceInstructions(
  existing: string | null,
  update: WorkspaceInstructionsUpdate
): WorkspaceInstructionsWriteResult {
  const validation = validateWorkspaceInstructionsConfig(update.config)
  if (!validation.ok) {
    return validation
  }
  const config = validation.config
  const spec = generatedBlockSpec(update.generatedLines)
  if (existing === null) {
    const created = writeGeneratedBody(`---\n${createFrontmatterYaml(config)}---\n`, '', spec, '\n')
    return created.ok ? { ok: true, text: created.text, changed: true } : created
  }
  const split = splitFrontmatter(existing)
  if (!split) {
    return { ok: false, error: 'missing-frontmatter' }
  }
  const parsed = parseFrontmatter(split.yaml)
  if (!parsed.ok) {
    return parsed
  }
  const eol = detectLineEnding(existing)
  const patched = patchedFrontmatterYaml(split.yaml, parsed, config, eol)
  if (!patched.ok) {
    return patched
  }
  const yaml = patched.yaml
  const result = writeGeneratedBody(split.opening + yaml + split.closing, split.body, spec, eol)
  return result.ok ? { ok: true, text: result.text, changed: result.text !== existing } : result
}

/** The splice that patches `config` into the frontmatter's YAML (null when it already holds it). */
export function instructionsFrontmatterSplice(
  existing: string,
  config: WorkspaceInstructionsConfig
): { ok: true; splice: FileSplice | null } | { ok: false; error: WorkspaceInstructionsError } {
  const split = splitFrontmatter(existing)
  if (!split) {
    return { ok: false, error: 'missing-frontmatter' }
  }
  const parsed = parseFrontmatter(split.yaml)
  if (!parsed.ok) {
    return parsed
  }
  const patched = patchedFrontmatterYaml(split.yaml, parsed, config, detectLineEnding(existing))
  if (!patched.ok) {
    return patched
  }
  const start = split.opening.length
  return {
    ok: true,
    splice:
      patched.yaml === split.yaml
        ? null
        : { start, end: start + split.yaml.length, was: split.yaml, text: patched.yaml }
  }
}

/** The frontmatter's YAML with `config` patched in, keeping its style and comments; unchanged config keeps its bytes. */
export function patchedFrontmatterYaml(
  yamlText: string,
  parsed: { doc: Document; config: WorkspaceInstructionsConfig },
  config: WorkspaceInstructionsConfig,
  eol: LineEnding
): { ok: true; yaml: string } | { ok: false; error: WorkspaceInstructionsError; detail?: string } {
  if (sameWorkspaceConfig(parsed.config, config)) {
    return { ok: true, yaml: yamlText }
  }
  if (hasYamlAnchors(parsed.doc)) {
    return {
      ok: false,
      error: 'invalid-yaml',
      detail: 'YAML anchors or aliases block a safe update'
    }
  }
  let yaml: string
  try {
    dropLegacyWorkSourceKeys(parsed.doc)
    patchValue(parsed.doc, [], parsed.config, config)
    yaml = parsed.doc.toString(YAML_TO_STRING)
  } catch (error) {
    return { ok: false, error: 'invalid-yaml', detail: String(error) }
  }
  // Anchors can carry an edit to other keys; refuse rather than write a different config.
  const written = parseFrontmatter(yaml)
  if (!written.ok || !sameWorkspaceConfig(written.config, config)) {
    return {
      ok: false,
      error: 'invalid-yaml',
      detail: 'YAML anchors or aliases block a safe update'
    }
  }
  if (unownedFrontmatterChanged(yamlText, yaml, WORKSPACE_INSTRUCTIONS_KEY_ORDER)) {
    return {
      ok: false,
      error: 'invalid-yaml',
      detail: 'the update would change frontmatter keys Aurox does not own'
    }
  }
  return { ok: true, yaml: eol === '\n' ? yaml : yaml.replace(/\r?\n/g, eol) }
}

// Only the body is scanned for markers, as on read: a YAML block scalar may hold marker-like lines.
function writeGeneratedBody(
  frontmatter: string,
  body: string,
  spec: MarkedBlockSpec,
  eol: LineEnding
): { ok: true; text: string } | { ok: false; error: MarkedBlockError } {
  const result = upsertMarkedBlock(body, spec, eol)
  if (!result.ok) {
    return result
  }
  // A new block sits one blank line below the closing fence.
  const gap = result.inserted && !/^\r?\n/.test(body) ? eol : ''
  return { ok: true, text: frontmatter + gap + result.text }
}

function createFrontmatterYaml(config: WorkspaceInstructionsConfig): string {
  const ordered: Record<string, unknown> = {}
  for (const key of WORKSPACE_INSTRUCTIONS_KEY_ORDER) {
    if (config[key] !== undefined) {
      ordered[key] = config[key]
    }
  }
  const doc = new Document(ordered)
  flowScalarSequences(doc.contents)
  return doc.toString(YAML_TO_STRING)
}
