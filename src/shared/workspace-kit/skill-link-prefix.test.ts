import { describe, expect, it } from 'vitest'
import { skillPrefixProblem, suggestSkillPrefixes } from './skill-link-prefix'

const A1H = [
  'MCare21.AutomationTest',
  'MCare21.K6-PerformanceTest',
  'MCare21.MfeDashboard',
  'MCare21.MfeMedicalCharts',
  'MCare21.PrescriptionService',
  'MCare21_Shell',
  'Mcare21.AgenticAI.V2',
  'copilot-metrics-viewer'
]

function prefixes(paths: readonly string[], options = {}): Record<string, string> {
  return Object.fromEntries(
    Object.entries(suggestSkillPrefixes(paths, options)).map(([path, s]) => [path, s.prefix])
  )
}

describe('suggestSkillPrefixes', () => {
  it('turns the A1H repos into short readable prefixes', () => {
    expect(prefixes(A1H)).toEqual({
      'MCare21.AutomationTest': 'autotest',
      'MCare21.K6-PerformanceTest': 'k6perf',
      'MCare21.MfeDashboard': 'dashboard',
      'MCare21.MfeMedicalCharts': 'medicalcharts',
      'MCare21.PrescriptionService': 'prescription',
      MCare21_Shell: 'shell',
      'Mcare21.AgenticAI.V2': 'agenticai',
      'copilot-metrics-viewer': 'copilotmetrics'
    })
  })

  it('uses only the last folder of a nested repo path', () => {
    expect(prefixes(['apps/MCare21.Shell', 'apps/MCare21.Dashboard'])).toEqual({
      'apps/MCare21.Shell': 'shell',
      'apps/MCare21.Dashboard': 'dashboard'
    })
  })

  it('keeps a first word that is not shared by most repos', () => {
    expect(prefixes(['acme-billing', 'acme-orders', 'tools-release'])['tools-release']).toBe(
      'toolsrelease'
    )
  })

  it('adds the third word, then a number, when a prefix is already taken', () => {
    const result = prefixes(['x.Billing-Core-Admin', 'x.Billing-Admin', 'x.Billing-Core-Admin2'])
    expect(result['x.Billing-Core-Admin']).toBe('billingadmin')
    expect(result['x.Billing-Admin']).toBe('billingadmin2')
    expect(new Set(Object.values(result)).size).toBe(3)
  })

  it('never equals a skill or subagent name already in the root', () => {
    expect(prefixes(['p.Shell', 'p.Dashboard'], { reserved: ['Shell'] })['p.Shell']).toBe('shell2')
  })

  it('keeps the prefixes the member set and keeps the others clear of them', () => {
    const result = prefixes(['p.Shell', 'p.Dashboard'], { fixed: { 'p.Dashboard': 'shell' } })
    expect(result).toEqual({ 'p.Shell': 'shell2', 'p.Dashboard': 'shell' })
  })

  it('reports a prefix that is too long instead of cutting it', () => {
    const result = suggestSkillPrefixes(['p.Prescription-Management-Tool', 'p.Shell'])[
      'p.Prescription-Management-Tool'
    ]
    expect(result).toEqual({ prefix: 'prescriptionmgmt', problem: 'too-long' })
  })
})

describe('skillPrefixProblem', () => {
  it('accepts a-z and 0-9 between 3 and 14 characters', () => {
    expect(skillPrefixProblem('k6perf')).toBeNull()
    expect(skillPrefixProblem('ab')).toBe('too-short')
    expect(skillPrefixProblem('a'.repeat(15))).toBe('too-long')
    expect(skillPrefixProblem('Auto-test')).toBe('characters')
  })
})
