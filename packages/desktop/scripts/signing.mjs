// The certificate Forge.app is signed with. macOS keeps an app's privacy grants (folders, other apps' data,
// microphone) against its signature: an ad hoc one changes with every build, so each new version asks again,
// while one certificate keeps the same identity from version to version.

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const CERT_NAME = 'Forge Local Signing'

// signing-cert.mjs keeps the certificate in a keychain of its own, with a password it made: the login keychain's
// password is not always the Mac's, and codesign would ask for it on every build
export function signingPaths(home = homedir()) {
  const dir = join(home, '.forge', 'signing')
  return {
    dir,
    p12: join(dir, 'forge-signing.p12'),
    password: join(dir, 'password'),
    keychain: join(dir, 'forge-signing.keychain-db'),
    keychainPassword: join(dir, 'keychain-password'),
  }
}

// A self-signed certificate is never "valid" to macOS, so find-identity runs without -v
export function identityIn(keychain) {
  let listed = ''
  try {
    listed = execFileSync('security', ['find-identity', '-p', 'codesigning', keychain], { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
  const line = listed.split('\n').find(l => l.includes(`"${CERT_NAME}"`))
  return line?.match(/\b([0-9A-F]{40})\b/)?.[1] ?? null
}

// FORGE_SIGN_IDENTITY (and FORGE_SIGN_KEYCHAIN) when CI sets them, else Forge's own keychain, unlocked for this
// build, else null: ad hoc
export function signingIdentity(env = process.env, home = homedir()) {
  if (env.FORGE_SIGN_IDENTITY) return { identity: env.FORGE_SIGN_IDENTITY, keychain: env.FORGE_SIGN_KEYCHAIN || null }
  const paths = signingPaths(home)
  if (!existsSync(paths.keychain) || !existsSync(paths.keychainPassword)) return null
  try {
    execFileSync('security', ['unlock-keychain', '-p', readFileSync(paths.keychainPassword, 'utf-8').trim(), paths.keychain], { stdio: 'ignore' })
  } catch {
    return null
  }
  const identity = identityIn(paths.keychain)
  return identity ? { identity, keychain: paths.keychain } : null
}

export function codesignArgs(appPath, signer) {
  if (!signer) return ['--force', '--deep', '--sign', '-', appPath]
  const keychain = signer.keychain ? ['--keychain', signer.keychain] : []
  return ['--force', '--deep', '--sign', signer.identity, ...keychain, appPath]
}
