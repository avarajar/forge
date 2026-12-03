import { Command } from 'commander'

export function initCommand() {
  return new Command('init')
    .description('Initialize Orky (creates ~/.forge/)')
    .action(async () => {
      const { ensureForgeDir } = await import('@forge-dev/core')
      const { forgeDir, created } = ensureForgeDir()

      if (!created) {
        console.log('Orky already initialized at', forgeDir)
        return
      }

      console.log('Orky initialized at', forgeDir)
      console.log('   Run `orky console` to open the dashboard')
    })
}
