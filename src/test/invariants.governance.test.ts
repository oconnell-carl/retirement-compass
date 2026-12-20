import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

interface TierMap {
  paths?: {
    C?: unknown
    D?: unknown
  }
}

interface PackageJson {
  scripts?: Record<string, unknown>
}

interface CodeownersRule {
  rawPattern: string
  normalizedPath: string
  owners: string[]
}

const repoRoot = path.resolve(import.meta.dirname, '../..')

function parseCodeowners(content: string): CodeownersRule[] {
  const rules: CodeownersRule[] = []
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line.length === 0 || line.startsWith('#')) {
      continue
    }
    const tokens = line.split(/\s+/)
    const [rawPattern = '', ...owners] = tokens
    rules.push({
      rawPattern,
      normalizedPath: rawPattern.replace(/^\//, ''),
      owners,
    })
  }
  return rules
}

function readStringArray(value: unknown, fieldName: string): string[] {
  if (
    !Array.isArray(value) ||
    !value.every((entry): entry is string => typeof entry === 'string')
  ) {
    throw new Error(`Expected ${fieldName} to be an array of strings`)
  }
  return value
}

function stripCommandPrefix(command: string, prefix: string): string {
  const normalized = command.trim()
  expect(normalized.startsWith(prefix)).toBe(true)
  return normalized.slice(prefix.length).trim().replace(/\s+/g, ' ')
}

describe('Governance parity invariants', () => {
  it('keeps CODEOWNERS aligned with tier-map.json C/D paths and holdout/', () => {
    const codeownersContent = fs.readFileSync(path.join(repoRoot, 'CODEOWNERS'), 'utf8')
    const tierMap = JSON.parse(
      fs.readFileSync(path.join(repoRoot, '.github/cstack/tier-map.json'), 'utf8'),
    ) as TierMap

    const rules = parseCodeowners(codeownersContent)
    expect(rules.length).toBeGreaterThan(0)

    for (const rule of rules) {
      expect(rule.rawPattern.startsWith('/')).toBe(true)
      expect(rule.owners.length).toBeGreaterThan(0)
      for (const owner of rule.owners) {
        expect(owner).toMatch(/^@.+|.+@.+/)
      }
    }

    const codeownersPaths = rules.map((rule) => rule.normalizedPath)
    expect(new Set(codeownersPaths).size).toBe(codeownersPaths.length)

    const tierCPaths = readStringArray(tierMap.paths?.C, 'paths.C')
    const tierDPaths = readStringArray(tierMap.paths?.D ?? [], 'paths.D')
    const tierProtectedPaths = [...tierCPaths, ...tierDPaths]

    expect(new Set(tierProtectedPaths).size).toBe(tierProtectedPaths.length)
    const requiredProtectedPaths = [
      'holdout/',
      'eslint-rules/',
      'eslint.config.mjs',
      'review-evals/',
      'src/test/invariants.suppression.test.ts',
    ]
    for (const requiredPath of requiredProtectedPaths) {
      expect(tierProtectedPaths).toContain(requiredPath)
      expect(codeownersPaths).toContain(requiredPath)
    }
    expect(codeownersPaths.toSorted()).toEqual(tierProtectedPaths.toSorted())
  })

  it('enforces Tier C in tier-floor.py for lint guardrails, review evals, and suppression invariants', () => {
    const tierFloorScript = path.join(repoRoot, '.github/cstack/tier-floor.py')
    const tierMapPath = path.join(repoRoot, '.github/cstack/tier-map.json')
    const protectedSamples = [
      'eslint-rules/cstack-guardrails.mjs',
      'eslint.config.mjs',
      'review-evals/README.md',
      'src/test/invariants.suppression.test.ts',
    ]

    for (const samplePath of protectedSamples) {
      const belowFloor = spawnSync(
        'python3',
        [tierFloorScript, '--map', tierMapPath, '--files', '-', '--declared', 'B'],
        { input: `${samplePath}\n`, encoding: 'utf8' },
      )
      expect(belowFloor.error).toBeUndefined()
      expect(belowFloor.status).toBe(1)
      expect(belowFloor.stdout).toContain('Floor: C')

      const atFloor = spawnSync(
        'python3',
        [tierFloorScript, '--map', tierMapPath, '--files', '-', '--declared', 'C'],
        { input: `${samplePath}\n`, encoding: 'utf8' },
      )
      expect(atFloor.error).toBeUndefined()
      expect(atFloor.status).toBe(0)
      expect(atFloor.stdout).toContain('Floor: C')
    }
  })

  it('keeps package.json test, test:watch, and test:watch:ui node/jsdom globs in parity', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'),
    ) as PackageJson
    const scripts = pkg.scripts ?? {}

    const testScript = scripts.test
    const testWatchScript = scripts['test:watch']
    const testWatchUiScript = scripts['test:watch:ui']

    expect(typeof testScript).toBe('string')
    expect(typeof testWatchScript).toBe('string')
    expect(typeof testWatchUiScript).toBe('string')

    if (
      typeof testScript !== 'string' ||
      typeof testWatchScript !== 'string' ||
      typeof testWatchUiScript !== 'string'
    ) {
      throw new Error('Expected test scripts in package.json to be strings')
    }

    const testSubcommands = testScript
      .split('&&')
      .map((part) => part.trim())
      .filter((part) => part.length > 0)

    expect(testSubcommands).toHaveLength(2)

    const [nodeTestCmd = '', jsdomTestCmd = ''] = testSubcommands
    const nodeRunArgs = stripCommandPrefix(nodeTestCmd, 'vitest run ')
    const jsdomRunArgs = stripCommandPrefix(jsdomTestCmd, 'vitest run ')
    const watchNodeArgs = stripCommandPrefix(testWatchScript, 'vitest ')
    const watchJsdomArgs = stripCommandPrefix(testWatchUiScript, 'vitest ')

    expect(nodeRunArgs).toBe(watchNodeArgs)
    expect(jsdomRunArgs).toBe(watchJsdomArgs)

    const excludeMatch = nodeRunArgs.match(
      /(?:--exclude\s+|--exclude=)['"]?\*\*\/\*(\.test\.tsx)['"]?/,
    )
    expect(excludeMatch).not.toBeNull()
    expect(nodeRunArgs).not.toContain('--environment')

    const excludedSuffix = excludeMatch?.[1] ?? ''
    expect(jsdomRunArgs).toMatch(/--environment(?:=|\s+)jsdom\b/)
    expect(jsdomRunArgs).not.toContain('--exclude')
    expect(jsdomRunArgs.split(' ')).toContain(excludedSuffix)
  })

  it('points cstack-guardrails hook hints at the existing src/app/hooks/ directory', () => {
    const guardrailsSource = fs.readFileSync(
      path.join(repoRoot, 'eslint-rules/cstack-guardrails.mjs'),
      'utf8',
    )
    const eslintConfigSource = fs.readFileSync(path.join(repoRoot, 'eslint.config.mjs'), 'utf8')

    expect(fs.existsSync(path.join(repoRoot, 'src/app/hooks'))).toBe(true)
    expect(guardrailsSource).toContain('src/app/hooks/')
    expect(guardrailsSource).not.toContain('src/client/hooks/')
    expect(eslintConfigSource).toContain('src/app/hooks/')
  })
})
