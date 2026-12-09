import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

function collectSourceFiles(dirs: string[]): string[] {
  const results: string[] = []
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        results.push(...collectSourceFiles([full]))
      } else if (entry.isFile() && /\.(ts|tsx|mjs)$/.test(entry.name)) {
        results.push(full)
      }
    }
  }
  return results
}

describe('Lint and type suppression ban invariants', () => {
  it('forbids ESLint, oxlint, and TypeScript suppression directives across src/, e2e/, scripts/, and config files', () => {
    const repoRoot = path.resolve(import.meta.dirname, '../..')
    const configFiles = [
      path.join(repoRoot, 'eslint.config.mjs'),
      path.join(repoRoot, 'vite.config.ts'),
      path.join(repoRoot, 'playwright.config.ts'),
    ].filter((file) => fs.existsSync(file))
    const files = [
      ...collectSourceFiles([
        path.join(repoRoot, 'src'),
        path.join(repoRoot, 'e2e'),
        path.join(repoRoot, 'scripts'),
        path.join(repoRoot, 'eslint-rules'),
      ]),
      ...configFiles,
    ]
    const bannedPatterns = [
      new RegExp(['eslint', 'disable'].join('-')),
      new RegExp(['oxlint', 'disable'].join('-')),
      new RegExp(['@ts', 'ignore'].join('-')),
      new RegExp(['@ts', 'expect', 'error'].join('-')),
      new RegExp(['@ts', 'nocheck'].join('-')),
      new RegExp(['@ts', 'check'].join('-')),
    ]
    const violations: string[] = []

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8')
      const rel = path.relative(repoRoot, file)
      for (const pattern of bannedPatterns) {
        if (pattern.test(content)) {
          violations.push(`${rel}: contains banned suppression matching ${pattern.source}`)
        }
      }
    }

    expect(violations).toEqual([])
  })
})
