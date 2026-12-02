import { Document, isAlias, isMap, isScalar, isSeq, parseDocument, visit } from 'yaml'
import type { Node, YAMLSeq } from 'yaml'
import type { LineEnding, MarkedBlockError, MarkedBlockSpec } from './marked-block'
import { detectLineEnding, readMarkedBlock, upsertMarkedBlock } from './marked-block'
import { splitFrontmatter } from './markdown-frontmatter-split'
import type { WorkspaceDocLink } from './workspace-instructions-body'
import { readWorkspaceAlwaysLines, readWorkspaceDocLinks } from './workspace-instructions-body'
import type { WorkspaceInstructionsConfig } from './workspace-instructions-config'
import {
  validateWorkspaceInstructionsConfig,
  WORKSPACE_INSTRUCTIONS_KEY_ORDER
} from './workspace-instructions-config'
import { isDeepEqual } from '../workflow/canonical-deep-equal'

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
  /** The rendering `generatedLines` replaces; a block already in the file is patched by the difference, not rewritten. */
  patchFrom?: readonly string[]
}

export type WorkspaceInstructionsWriteResult =
  | { ok: true; text: string; changed: boolean }
  | { ok: false; error: WorkspaceInstructionsError; detail?: string }

const GENERATED_BLOCK_LABEL = 'generated from the settings above'
const YAML_TO_STRING = { lineWidth: 0, flowCollectionPadding: false } as const

function generatedBlockSpec(
  lines: readonly string[],
  patchFrom?: readonly string[]
): MarkedBlockSpec {
  return {
    syntax: 'html-comment',
    label: GENERATED_BLOCK_LABEL,
    lines,
    ...(patchFrom ? { patchFrom } : {}),
    placement: 'top'
  }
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
  const block = readMarkedBlock(split.body, 'html-comment', GENERATED_BLOCK_LABEL)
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
  const spec = generatedBlockSpec(update.generatedLines, update.patchFrom)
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
  let yaml = split.yaml
  if (!isDeepEqual(parsed.config, config)) {
    try {
      patchValue(parsed.doc, [], parsed.config, config)
      yaml = parsed.doc.toString(YAML_TO_STRING)
    } catch (error) {
      return { ok: false, error: 'invalid-yaml', detail: String(error) }
    }
    // Anchors can carry an edit to other keys; refuse rather than write a different config.
    const written = parseFrontmatter(yaml)
    if (!written.ok || !isDeepEqual(written.config, config)) {
      return {
        ok: false,
        error: 'invalid-yaml',
        detail: 'YAML anchors or aliases block a safe update'
      }
    }
    yaml = eol === '\n' ? yaml : yaml.replace(/\r?\n/g, eol)
  }
  const result = writeGeneratedBody(split.opening + yaml + split.closing, split.body, spec, eol)
  return result.ok ? { ok: true, text: result.text, changed: result.text !== existing } : result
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

type YamlPath = (string | number)[]

function patchValue(doc: Document, path: YamlPath, before: unknown, after: unknown): void {
  if (isDeepEqual(before, after)) {
    return
  }
  if (after === undefined) {
    doc.deleteIn(path)
    return
  }
  const current = path.length === 0 ? doc.contents : doc.getIn(path, true)
  if (isPlainObject(before) && isPlainObject(after) && isMap(current)) {
    for (const key of Object.keys(after)) {
      patchValue(doc, [...path, key], before[key], after[key])
    }
    for (const key of Object.keys(before)) {
      if (!(key in after)) {
        doc.deleteIn([...path, key])
      }
    }
    return
  }
  if (Array.isArray(before) && Array.isArray(after) && isSeq(current)) {
    if (after.every((item) => !isPlainObject(item) && !Array.isArray(item))) {
      // Keep the sequence node and every retained scalar node, so style and comments stay.
      const pool = [...current.items]
      current.items = after.map((item) => {
        const index = pool.findIndex((node) => isScalar(node) && node.value === item)
        return index === -1 ? doc.createNode(item) : pool.splice(index, 1)[0]
      })
      return
    }
    if (patchKeyedSequence(doc, current, path, before, after)) {
      return
    }
  }
  if (isScalar(current) && !isPlainObject(after) && !Array.isArray(after)) {
    current.value = after
    return
  }
  // Replacing a node that holds aliases would inline them and drop the anchor's extra keys.
  if (containsAlias(current)) {
    throw new Error('YAML aliases block a safe update')
  }
  const node = doc.createNode(after)
  flowScalarSequences(node)
  doc.setIn(path, node)
}

function containsAlias(node: unknown): boolean {
  let found = false
  if (isAlias(node)) {
    return true
  }
  if (isMap(node) || isSeq(node)) {
    visit(node, {
      Alias() {
        found = true
        return visit.BREAK
      }
    })
  }
  return found
}

/** Repo entries are matched by `path`, so kept entries keep their comments and unknown keys. */
function patchKeyedSequence(
  doc: Document,
  seq: YAMLSeq,
  path: YamlPath,
  before: unknown[],
  after: unknown[]
): boolean {
  const keyOf = (value: unknown): string | null =>
    isPlainObject(value) && typeof value.path === 'string' ? value.path : null
  const nodes = new Map<string, unknown>()
  const aliased = new Set<string>()
  for (const item of seq.items) {
    // An entry may be an alias (`- *shell`): find its key through the anchor, but keep the alias node.
    const entry = isAlias(item) ? item.resolve(doc) : item
    const key = isMap(entry) ? entry.get('path') : undefined
    if (typeof key === 'string') {
      nodes.set(key, item)
      if (isAlias(item)) {
        aliased.add(key)
      }
    }
  }
  const previous = new Map(before.map((entry) => [keyOf(entry), entry]))
  if (after.some((entry) => keyOf(entry) === null) || previous.has(null)) {
    return false
  }
  if ([...previous.keys()].some((key) => key !== null && !nodes.has(key))) {
    return false
  }
  seq.items = after.map((entry) => {
    const kept = nodes.get(keyOf(entry) ?? '')
    if (kept) {
      return kept
    }
    const node = doc.createNode(entry)
    flowScalarSequences(node)
    return node
  })
  after.forEach((entry, index) => {
    const old = previous.get(keyOf(entry))
    if (old === undefined) {
      return
    }
    // Editing through an alias would also edit its anchor; the caller reports invalid-yaml.
    if (aliased.has(keyOf(entry) ?? '') && !isDeepEqual(old, entry)) {
      throw new Error('YAML alias entries cannot be edited in place')
    }
    patchValue(doc, [...path, index], old, entry)
  })
  return true
}

function flowScalarSequences(node: Node | null): void {
  if (!node) {
    return
  }
  visit(node, {
    Seq(_, seq) {
      if (seq.items.every((item) => isScalar(item))) {
        seq.flow = true
      }
    }
  })
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
