#!/usr/bin/env node
// Makes the certificate Forge.app is signed with, once per person: a self-signed code signing certificate
// (no Apple account) in ~/.forge/signing, imported into a keychain of its own there, so `pnpm app` and
// `pnpm app:install` sign without asking for any password, and the same one can go to GitHub Actions.
//   pnpm signing-cert            → makes it, or the keychain again if it is missing
//   pnpm signing-cert --github   → also sets FORGE_SIGN_P12 and FORGE_SIGN_PASSWORD on this repository with gh

import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CERT_NAME, identityIn, signingPaths } from './signing.mjs'

const paths = signingPaths()
const key = join(paths.dir, 'key.pem')
const cert = join(paths.dir, 'cert.pem')
// macOS's own LibreSSL: a PKCS#12 file from OpenSSL 3 or later fails the keychain's import
const OPENSSL = '/usr/bin/openssl'

const run = (cmd, args, options = {}) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf-8', ...options })
const secret = () => randomBytes(24).toString('base64url')

if (!existsSync(paths.p12)) {
  mkdirSync(paths.dir, { recursive: true, mode: 0o700 })
  const config = join(paths.dir, 'cert.cnf')
  writeFileSync(config, [
    '[req]', 'distinguished_name = dn', 'x509_extensions = ext', 'prompt = no',
    '[dn]', `CN = ${CERT_NAME}`,
    '[ext]', 'basicConstraints = critical,CA:false', 'keyUsage = critical,digitalSignature', 'extendedKeyUsage = critical,codeSigning',
  ].join('\n') + '\n')
  run(OPENSSL, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '3650', '-config', config])
  writeFileSync(paths.password, secret(), { mode: 0o600 })
  run(OPENSSL, ['pkcs12', '-export', '-inkey', key, '-in', cert, '-out', paths.p12, '-name', CERT_NAME, '-passout', 'env:FORGE_SIGN_PASSWORD'],
    { env: { ...process.env, FORGE_SIGN_PASSWORD: readFileSync(paths.password, 'utf-8').trim() } })
  for (const file of [key, paths.p12]) chmodSync(file, 0o600)
  console.log(`Made ${CERT_NAME} in ${paths.dir}`)
}

const password = readFileSync(paths.password, 'utf-8').trim()

if (!existsSync(paths.keychain) || identityIn(paths.keychain) === null) {
  if (!existsSync(paths.keychainPassword)) writeFileSync(paths.keychainPassword, secret(), { mode: 0o600 })
  const keychainPassword = readFileSync(paths.keychainPassword, 'utf-8').trim()
  if (!existsSync(paths.keychain)) run('security', ['create-keychain', '-p', keychainPassword, paths.keychain])
  // no auto-lock: signing-identity unlocks it before each build anyway
  run('security', ['set-keychain-settings', paths.keychain])
  run('security', ['unlock-keychain', '-p', keychainPassword, paths.keychain])
  run('security', ['import', paths.p12, '-k', paths.keychain, '-P', password, '-T', '/usr/bin/codesign'])
  // lets codesign use the key without the "allow access" dialog
  run('security', ['set-key-partition-list', '-S', 'apple-tool:,apple:', '-s', '-k', keychainPassword, paths.keychain])
  console.log(`Imported ${CERT_NAME} into ${paths.keychain}`)
} else {
  console.log(`${CERT_NAME} is already in ${paths.keychain}`)
}

if (process.argv.includes('--github')) {
  run('gh', ['secret', 'set', 'FORGE_SIGN_P12'], { input: readFileSync(paths.p12).toString('base64'), stdio: ['pipe', 'inherit', 'inherit'] })
  run('gh', ['secret', 'set', 'FORGE_SIGN_PASSWORD'], { input: password, stdio: ['pipe', 'inherit', 'inherit'] })
  console.log('Set FORGE_SIGN_P12 and FORGE_SIGN_PASSWORD: the released Forge.app is signed with the same certificate.')
} else {
  console.log('Run it again with --github so the released Forge.app is signed with the same certificate.')
}
