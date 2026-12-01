// Prompt and file language of a workspace (add-workspace spec 3.2): the member chats in one, files are written in one.

/** BCP 47 tags offered by Project Setup, with their native names. */
export const WORKSPACE_LANGUAGE_OPTIONS = [
  { tag: 'en', name: 'English' },
  { tag: 'vi', name: 'Tiếng Việt' },
  { tag: 'ja', name: '日本語' },
  { tag: 'ko', name: '한국어' },
  { tag: 'zh', name: '简体中文' },
  { tag: 'zh-Hant', name: '繁體中文' },
  { tag: 'es', name: 'Español' },
  { tag: 'fr', name: 'Français' },
  { tag: 'de', name: 'Deutsch' },
  { tag: 'pt', name: 'Português' },
  { tag: 'ru', name: 'Русский' },
  { tag: 'tr', name: 'Türkçe' }
] as const

export const DEFAULT_WORKSPACE_FILE_LANGUAGE = 'en'
/** The draft's File language choice that follows the Prompt language; written to the file resolved. */
export const SAME_AS_PROMPT_LANGUAGE = 'same-as-prompt'

/** `files` may be SAME_AS_PROMPT_LANGUAGE in a draft; the config always holds a tag. */
export type WorkspaceLanguage = { prompt: string; files: string }

const TAG_PATTERN = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,3}$/

export function isWorkspaceLanguageTag(value: string): boolean {
  return TAG_PATTERN.test(value)
}

/** An app locale (`en-US`, `zh-TW`, `pt-BR`) as one of the offered tags, else its own base language. */
export function workspaceLanguageFromLocale(locale: string): string {
  const parts = locale.replace(/_/g, '-').split('-')
  const base = parts[0]?.toLowerCase() ?? ''
  if (base === 'zh') {
    const rest = parts.slice(1).map((part) => part.toLowerCase())
    return rest.includes('hant') || rest.includes('tw') || rest.includes('hk') ? 'zh-Hant' : 'zh'
  }
  return isWorkspaceLanguageTag(base) ? base : DEFAULT_WORKSPACE_FILE_LANGUAGE
}

export function defaultWorkspaceLanguage(appLocale: string): WorkspaceLanguage {
  return {
    prompt: workspaceLanguageFromLocale(appLocale),
    files: DEFAULT_WORKSPACE_FILE_LANGUAGE
  }
}

/** The tags the agent and the config use: SAME_AS_PROMPT_LANGUAGE becomes the prompt language. */
export function resolvedWorkspaceLanguage(language: WorkspaceLanguage): WorkspaceLanguage {
  return {
    prompt: language.prompt,
    files: language.files === SAME_AS_PROMPT_LANGUAGE ? language.prompt : language.files
  }
}

/** The language's English name for the agent's prompt, e.g. `Vietnamese (vi)`. */
export function workspaceLanguagePromptName(tag: string): string {
  try {
    const name = new Intl.DisplayNames(['en'], { type: 'language' }).of(tag)
    return name && name !== tag ? `${name} (${tag})` : tag
  } catch {
    return tag
  }
}

/** The native name shown in a picker; an unknown tag shows as itself. */
export function workspaceLanguageNativeName(tag: string): string {
  return WORKSPACE_LANGUAGE_OPTIONS.find((option) => option.tag === tag)?.name ?? tag
}
