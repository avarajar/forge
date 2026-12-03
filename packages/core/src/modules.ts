import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import type { LegacyManifest as ModuleManifest, LegacyActionDef as ActionDef } from '@forge-dev/sdk'

// modules that ship with Forge because the console uses them (the QA view calls mod-qa)
export const BUNDLED_MODULES = ['mod-qa']

// bundled v1 modules: ModuleHost loads them and the legacy loader leaves them alone
export const BUNDLED_V1_MODULES = ['mod-today', 'mod-rady']

// bundled modules whose banner starts off: Rady's runs gh and git for every active session, so it waits to be asked
export const BANNER_OFF_BY_DEFAULT = new Set(['rady'])

export class ModuleLoader {
  private modulesDir: string
  private bundledDir: string | undefined
  private loaded = new Map<string, ModuleManifest>()

  constructor(modulesDir: string, bundledDir?: string) {
    this.modulesDir = modulesDir
    this.bundledDir = bundledDir
  }

  discover(): ModuleManifest[] {
    this.loaded.clear()
    const manifests: ModuleManifest[] = []

    // the bundled copy wins over an installed one of the same name: the console was built against it
    const bundled = new Set<string>()
    if (this.bundledDir) {
      for (const name of BUNDLED_MODULES) {
        const manifest = this.loadFrom(this.bundledDir, name)
        if (!manifest) continue
        bundled.add(name)
        manifests.push(manifest)
      }
    }

    if (!existsSync(this.modulesDir)) return manifests

    for (const entry of readdirSync(this.modulesDir, { withFileTypes: true })) {
      if (!entry.isDirectory() || bundled.has(entry.name)) continue
      const manifest = this.load(entry.name)
      if (manifest) manifests.push(manifest)
    }

    return manifests
  }

  load(dirName: string): ModuleManifest | undefined {
    return this.loadFrom(this.modulesDir, dirName)
  }

  private loadFrom(dir: string, dirName: string): ModuleManifest | undefined {
    const manifestPath = join(dir, dirName, 'forge-module.json')
    if (!existsSync(manifestPath)) return undefined

    try {
      const raw = readFileSync(manifestPath, 'utf-8')
      const manifest = JSON.parse(raw) as ModuleManifest & { sdk?: unknown }
      // v1 modules run actions through the module host, never as shell commands here
      if (manifest.sdk !== undefined) return undefined
      this.loaded.set(dirName, manifest)
      return manifest
    } catch {
      return undefined
    }
  }

  getAction(moduleDirName: string, actionId: string): ActionDef | undefined {
    const manifest = this.loaded.get(moduleDirName)
    if (!manifest) return undefined
    return manifest.actions.find(a => a.id === actionId)
  }

  getLoaded(): ReadonlyMap<string, ModuleManifest> {
    return this.loaded
  }

  getLoadedCount(): number {
    return this.loaded.size
  }
}
