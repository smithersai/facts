import { existsSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'

import { describe, expect, it } from 'vitest'

import {
  assertMavenExtensionBuilt,
  EMITTERS_DIR,
  emitterAssetPath,
  gradleInitScriptPath,
  MAVEN_EXTENSION_JAR_FILENAME,
  mavenExtensionJarPath,
  sbtPluginSourcePath,
} from '../../../src/assets.mts'
import { findBuildToolBin, skipReasonFor } from '../compat/lib/toolchain.mts'

describe('compatibility toolchain lookup', () => {
  it('resolves a relative PATH entry before passing it to generation', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'facts-bin-'))
    const oldPath = process.env['PATH']
    const oldOverride = process.env['SOCKET_FACTS_GRADLE_BIN']
    try {
      await writeFile(path.join(dir, 'gradle'), '')
      delete process.env['SOCKET_FACTS_GRADLE_BIN']
      process.env['PATH'] = path.relative(process.cwd(), dir)
      expect(findBuildToolBin('gradle')).toBe(path.join(dir, 'gradle'))
    } finally {
      if (oldPath === undefined) {
        delete process.env['PATH']
      } else {
        process.env['PATH'] = oldPath
      }
      if (oldOverride !== undefined) {
        process.env['SOCKET_FACTS_GRADLE_BIN'] = oldOverride
      }
      await rm(dir, { force: true, recursive: true })
    }
  })

  it('identifies a missing override without blaming PATH', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'facts-bin-'))
    const oldOverride = process.env['SOCKET_FACTS_GRADLE_BIN']
    try {
      process.env['SOCKET_FACTS_GRADLE_BIN'] = path.join(dir, 'missing')
      const reason = skipReasonFor('gradle')
      expect(reason).toContain('SOCKET_FACTS_GRADLE_BIN points to a missing file')
      expect(reason).not.toContain('No gradle on PATH')
    } finally {
      if (oldOverride === undefined) {
        delete process.env['SOCKET_FACTS_GRADLE_BIN']
      } else {
        process.env['SOCKET_FACTS_GRADLE_BIN'] = oldOverride
      }
      await rm(dir, { force: true, recursive: true })
    }
  })
})

describe('emitter asset resolution', () => {
  it('ships the Gradle init script', () => {
    expect(existsSync(gradleInitScriptPath())).toBe(true)
  })

  it('ships the sbt plugin source', () => {
    expect(existsSync(sbtPluginSourcePath())).toBe(true)
  })

  it('ships the Maven extension sources', () => {
    const extensionDir = path.join(EMITTERS_DIR, 'maven-extension')
    expect(existsSync(path.join(extensionDir, 'pom.xml'))).toBe(true)
  })

  // The wrapper's `.mvn/` config is a dot-path, and every dot-path under
  // `emitters/` would reach the published tarball, so the wrapper builds the
  // extension from the repo root instead.
  it('keeps the Maven wrapper out of the published emitters tree', () => {
    const extensionDir = path.join(EMITTERS_DIR, 'maven-extension')
    expect(existsSync(path.join(extensionDir, 'mvnw'))).toBe(false)
    expect(existsSync(path.join(extensionDir, '.mvn'))).toBe(false)
  })

  it('routes each tool to its own asset', () => {
    expect(emitterAssetPath('gradle')).toBe(gradleInitScriptPath())
    expect(emitterAssetPath('maven')).toBe(mavenExtensionJarPath())
    expect(emitterAssetPath('sbt')).toBe(sbtPluginSourcePath())
  })

  it('resolves every asset under the package root, not the caller’s cwd', () => {
    for (const assetPath of [
      gradleInitScriptPath(),
      mavenExtensionJarPath(),
      sbtPluginSourcePath(),
    ]) {
      expect(path.isAbsolute(assetPath)).toBe(true)
      expect(assetPath.startsWith(EMITTERS_DIR)).toBe(true)
    }
  })
})

// Maven with no extension on the ext class path runs to completion and emits
// nothing, so an absent jar has to throw before the build starts.
describe('assertMavenExtensionBuilt', () => {
  it('returns the jar path or explains how to produce it', () => {
    if (existsSync(mavenExtensionJarPath())) {
      expect(assertMavenExtensionBuilt()).toBe(mavenExtensionJarPath())
      return
    }
    let message = ''
    try {
      assertMavenExtensionBuilt()
    } catch (e) {
      message = (e as Error).message
    }
    expect(message).toContain(MAVEN_EXTENSION_JAR_FILENAME)
    expect(message).toContain('Saw no file')
    expect(message).toContain('build:maven-extension')
  })
})
