import { describe, expect, it } from 'vitest'
import {
  setupChatMemberMarker,
  setupChatPromptNonces,
  splitSetupChatPrompt
} from './setup-chat-prompt-fold'

const NONCE = 'abcd1234-ef56'
const known = (nonce: string): boolean => nonce === NONCE

describe('setup chat prompt fold', () => {
  it('folds a prompt written now', () => {
    const text = `Aurox Project Setup · setup-plan\nrules\n\n${setupChatMemberMarker(NONCE)}\nuse the docs repo`
    expect(splitSetupChatPrompt(text, known)).toEqual({
      instructions: 'Aurox Project Setup · setup-plan\nrules\n',
      memberMessage: 'use the docs repo'
    })
    expect(setupChatPromptNonces(text)).toEqual([NONCE])
  })

  it('still folds a prompt saved before the product was named Aurox', () => {
    const text = `Orca Project Setup · setup-plan\nrules\n\n--- End of Orca’s instructions (${NONCE}); the member’s message follows, if any ---\nuse the docs repo`
    expect(splitSetupChatPrompt(text, known)).toEqual({
      instructions: 'Orca Project Setup · setup-plan\nrules\n',
      memberMessage: 'use the docs repo'
    })
    expect(setupChatPromptNonces(text)).toEqual([NONCE])
  })

  it('leaves a marker with an unknown nonce visible', () => {
    const text = `Aurox Project Setup · x\n\n${setupChatMemberMarker('zzzz9999-yy')}\nhi`
    expect(splitSetupChatPrompt(text, known)).toBeNull()
  })
})
