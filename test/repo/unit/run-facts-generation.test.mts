// The generation API validates the invocation before it spawns anything, so
// an under-specified call never reaches a build tool.
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { runFactsGeneration } from '../../../src/run/run-facts-generation.mts'
import { assembleFromRecords } from '../../../src/run/spawn-build-tool.mts'

import type { FactsInvocation } from '../../../src/run/invocation.mts'

function invocation(overrides: Partial<FactsInvocation> = {}): FactsInvocation {
  return {
    bin: path.resolve('/opt/gradle/bin/gradle'),
    cwd: path.resolve('/repo'),
    env: {},
    opts: [],
    tool: 'gradle',
    ...overrides,
  }
}

describe('runFactsGeneration', () => {
  it('validates before it spawns anything', async () => {
    await expect(
      runFactsGeneration(invocation({ bin: 'gradle' })),
    ).rejects.toThrow(/under-specified/)
  })
})

describe('assembleFromRecords', () => {
  it('distinguishes missing output from an empty records file', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'facts-records-'))
    try {
      const file = path.join(dir, 'records.tsv')
      const success = { code: 0, stderr: '', stdout: '' }
      await expect(assembleFromRecords(success, file)).rejects.toThrow(
        'Build succeeded without producing facts records',
      )

      const failed = { code: 1, stderr: 'build failed', stdout: 'starting' }
      await expect(assembleFromRecords(failed, file)).resolves.toMatchObject(
        failed,
      )

      await writeFile(file, '')
      await expect(assembleFromRecords(success, file)).resolves.toMatchObject({
        ...success,
        report: { failures: [], scannedConfigs: [], unscannable: [] },
      })
    } finally {
      await rm(dir, { force: true, recursive: true })
    }
  })
})
