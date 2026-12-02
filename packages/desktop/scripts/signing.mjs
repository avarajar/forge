// The certificate Forge.app is signed with. macOS keeps an app's privacy grants (folders, other apps' data,
// microphone) against its signature: an ad hoc one changes with every build, so each new version asks again,
// while one certificate keeps the same identity from version to version.

import { execFileSync } from 'node:child_process'

export const CERT_NAME = 'Forge Local Signing'

// FORGE_SIGN_IDENTITY (and FORGE_SIGN_KEYCHAIN) when CI sets them, else the certificate in this Mac's keychains,
// else null: ad hoc. A self-signed certificate is never "valid" to macOS, so find-identity runs without -v
export function signingIdentity(env = process.env) {
  if (env.FORGE_SIGN_IDENTITY) return { identity: env.FORGE_SIGN_IDENTITY, keychain: env.FORGE_SIGN_KEYCHAIN || null }
  let listed = ''
  try {
    listed = execFileSync('security', ['find-identity', '-p', 'codesigning'], { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
  const line = listed.split('\n').find(l => l.includes(`"${CERT_NAME}"`))
  const hash = line?.match(/\b([0-9A-F]{40})\b/)?.[1]
  return hash ? { identity: hash, keychain: null } : null
}

export function codesignArgs(appPath, signer) {
  if (!signer) return ['--force', '--deep', '--sign', '-', appPath]
  const keychain = signer.keychain ? ['--keychain', signer.keychain] : []
  return ['--force', '--deep', '--sign', signer.identity, ...keychain, appPath]
}
