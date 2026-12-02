#!/usr/bin/env node
// Makes the certificate Forge.app is signed with, once per person: a self-signed code signing certificate
// (no Apple account), imported into the login keychain so `pnpm app` and `pnpm app:install` use it, and kept in
// ~/.forge/signing so the same one can go to GitHub Actions, which builds the released app.
//   pnpm signing-cert            → makes it, or imports it again if the keychain lost it
//   pnpm signing-cert --github   → also sets FORGE_SIGN_P12 and FORGE_SIGN_PASSWORD on this repository with gh

import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { CERT_NAME, signingIdentity } from './signing.mjs'

const dir = join(homedir(), '.forge', 'signing')
const key = join(dir, 'key.pem')
const cert = join(dir, 'cert.pem')
const p12 = join(dir, 'forge-signing.p12')
const passwordFile = join(dir, 'password')
// macOS's own LibreSSL: a PKCS#12 file from OpenSSL 3 or later fails the keychain's import
const OPENSSL = '/usr/bin/openssl'

const run = (cmd, args, options = {}) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf-8', ...options })

if (!existsSync(p12)) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const config = join(dir, 'cert.cnf')
  writeFileSync(config, [
    '[req]', 'distinguished_name = dn', 'x509_extensions = ext', 'prompt = no',
    '[dn]', `CN = ${CERT_NAME}`,
    '[ext]', 'basicConstraints = critical,CA:false', 'keyUsage = critical,digitalSignature', 'extendedKeyUsage = critical,codeSigning',
  ].join('\n') + '\n')
  run(OPENSSL, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '3650', '-config', config])
  const password = randomBytes(24).toString('base64url')
  writeFileSync(passwordFile, password, { mode: 0o600 })
  run(OPENSSL, ['pkcs12', '-export', '-inkey', key, '-in', cert, '-out', p12, '-name', CERT_NAME, '-passout', 'env:FORGE_SIGN_PASSWORD'],
    { env: { ...process.env, FORGE_SIGN_PASSWORD: password } })
  for (const file of [key, p12]) chmodSync(file, 0o600)
  console.log(`Made ${CERT_NAME} in ${dir}`)
}

const password = readFileSync(passwordFile, 'utf-8').trim()

if (signingIdentity({}) === null) {
  const login = join(homedir(), 'Library', 'Keychains', 'login.keychain-db')
  run('security', ['import', p12, '-k', login, '-P', password, '-T', '/usr/bin/codesign'])
  console.log(`Imported ${CERT_NAME} into the login keychain. The first build asks once to let codesign use it: choose Always Allow.`)
} else {
  console.log(`${CERT_NAME} is already in the keychain.`)
}

if (process.argv.includes('--github')) {
  run('gh', ['secret', 'set', 'FORGE_SIGN_P12'], { input: readFileSync(p12).toString('base64'), stdio: ['pipe', 'inherit', 'inherit'] })
  run('gh', ['secret', 'set', 'FORGE_SIGN_PASSWORD'], { input: password, stdio: ['pipe', 'inherit', 'inherit'] })
  console.log('Set FORGE_SIGN_P12 and FORGE_SIGN_PASSWORD: the released Forge.app is signed with the same certificate.')
} else {
  console.log('Run it again with --github so the released Forge.app is signed with the same certificate.')
}
