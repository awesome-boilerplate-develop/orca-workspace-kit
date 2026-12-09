import { describe, expect, it } from 'vitest'
import { decodeScannableText, findSecretLine } from './skill-secret-scan'

describe('findSecretLine', () => {
  it.each([
    ['password=hunter2hunter2', 'an assignment with ='],
    ['  token: abcdef0123456789', 'an assignment with :'],
    ['"client_secret": "s3cr3t-value-here"', 'a quoted key'],
    ['DB_PASSWORD = "correct-horse-battery"', 'a prefixed key'],
    ['-----BEGIN RSA PRIVATE KEY-----', 'a private key block'],
    ['use ghp_abcdefghijklmnopqrstuvwxyz0123456789 for it', 'a GitHub token'],
    ['github_pat_11AAAAAAA0abcdefghijklmnop_qrstuv', 'a fine-grained GitHub token'],
    ['key AKIAIOSFODNN7EXAMPLE here', 'an AWS key id'],
    ['xoxb-123456789012-abcdefghijkl', 'a Slack token']
  ])('finds %s (%s)', (line) => {
    expect(findSecretLine(`first line\n${line}\nlast`)).toBe(2)
  })

  it.each([
    'Set the token: <your token>',
    'password=${PASSWORD}',
    'secret: $SECRET_FROM_ENV',
    'token: changeme-please',
    'password=xxxxxxxx',
    'Never commit a password or a token.',
    'tokens: 12',
    'api_key = process.env.API_KEY_VALUE_HERE_X'.replace('process', '$process')
  ])('leaves alone: %s', (line) => {
    expect(findSecretLine(line)).toBeNull()
  })

  it('never returns the matched text', () => {
    expect(typeof findSecretLine('password=hunter2hunter2')).toBe('number')
  })
})

describe('decodeScannableText', () => {
  it('skips binary content and invalid UTF-8', () => {
    expect(decodeScannableText(new Uint8Array([104, 105]))).toBe('hi')
    expect(decodeScannableText(new Uint8Array([104, 0, 105]))).toBeNull()
    expect(decodeScannableText(new Uint8Array([0xff, 0xfe, 0x41]))).toBeNull()
  })
})
