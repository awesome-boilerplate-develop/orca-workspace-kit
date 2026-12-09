import type { CommandSpec } from '../discovery/command-spec'
import { LOCAL_COMMAND_FLAGS } from '../arguments/args'

export const WORKSPACE_SETUP_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['workspace-setup', 'check'],
    summary:
      "Check a Project Setup draft file (setup-plan, rule-plan or skill-plan) against Aurox's schema",
    usage: 'orca workspace-setup check <file> [--roles <role,role,...>] [--json]',
    allowedFlags: [...LOCAL_COMMAND_FLAGS, 'file', 'roles'],
    positionalArgs: ['file'],
    notes: [
      'For the setup agent: write .workspace/setup/setup-plan.json or rule-plan.json or skill-plan.json, run this, fix every reported field, and run it again until it prints ok.',
      'The file\'s "kind" picks the schema. Each problem prints as `file: field.path: message`; the exit code is 1 when any is found.',
      '--roles is the workspace role catalog repos may use (default: implementation, runtime-verification, automation, reference).',
      'Offline: it reads only the file and never reaches the Aurox app, so it works inside a sandboxed agent.'
    ],
    examples: [
      'orca workspace-setup check .workspace/setup/setup-plan.json',
      'orca workspace-setup check .workspace/setup/rule-plan.json --json',
      'orca workspace-setup check .workspace/setup/skill-plan.json'
    ]
  }
]
