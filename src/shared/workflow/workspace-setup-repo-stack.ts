import { REPO_STACK_MAX_CHARS } from '../workspace-kit/workspace-instructions-config'

/** Files at a repo's root the stack detection reads; the host sends their text (names alone for the rest). */
export const REPO_STACK_TEXT_FILES = [
  'package.json',
  'pyproject.toml',
  'requirements.txt',
  'composer.json',
  'Gemfile',
  'go.mod',
  'Cargo.toml',
  'pom.xml',
  'build.gradle',
  'build.gradle.kts',
  'pubspec.yaml'
] as const

export type RepoStackInput = {
  /** Names of the files and folders at the repo root. */
  names: readonly string[]
  /** Text of the `REPO_STACK_TEXT_FILES` that exist, plus the first `*.csproj`, by file name. */
  texts: Readonly<Record<string, string>>
}

const MAX_FRAMEWORKS = 3

// First match wins the room: meta frameworks and runtimes, then UI and server frameworks, build tools, UI kits.
const NODE_FRAMEWORKS: readonly { dep: string; label: string; hides?: readonly string[] }[] = [
  { dep: 'next', label: 'Next.js', hides: ['react', 'react-dom'] },
  { dep: 'nuxt', label: 'Nuxt', hides: ['vue'] },
  { dep: '@sveltejs/kit', label: 'SvelteKit', hides: ['svelte'] },
  { dep: '@remix-run/react', label: 'Remix', hides: ['react'] },
  { dep: 'astro', label: 'Astro' },
  { dep: '@angular/core', label: 'Angular' },
  { dep: 'react-native', label: 'React Native', hides: ['react', 'expo'] },
  { dep: 'expo', label: 'Expo', hides: ['react'] },
  { dep: '@nestjs/core', label: 'NestJS', hides: ['express', 'fastify'] },
  { dep: 'electron', label: 'Electron' },
  { dep: 'react', label: 'React' },
  { dep: 'vue', label: 'Vue' },
  { dep: 'svelte', label: 'Svelte' },
  { dep: 'express', label: 'Express' },
  { dep: 'fastify', label: 'Fastify' },
  { dep: 'hono', label: 'Hono' },
  { dep: 'koa', label: 'Koa' },
  { dep: '@capacitor/core', label: 'Capacitor' },
  { dep: 'vite', label: 'Vite' },
  { dep: 'antd', label: 'Ant Design' },
  { dep: '@mui/material', label: 'Material UI' },
  { dep: 'tailwindcss', label: 'Tailwind CSS' }
]

function nodeFrameworks(packageJson: string): string[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(packageJson)
  } catch {
    return []
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return []
  }
  const deps = new Set<string>()
  const manifest = new Map(Object.entries(parsed))
  for (const key of ['dependencies', 'devDependencies', 'peerDependencies']) {
    const group = manifest.get(key)
    if (typeof group === 'object' && group !== null) {
      Object.keys(group).forEach((name) => deps.add(name))
    }
  }
  const hidden = new Set<string>()
  const found: string[] = []
  for (const { dep, label, hides } of NODE_FRAMEWORKS) {
    if (deps.has(dep) && !hidden.has(dep)) {
      found.push(label)
      hides?.forEach((name) => hidden.add(name))
    }
  }
  // A meta framework brings its own bundler: Vite is only named when nothing above already is a framework build.
  return found.includes('Next.js') || found.includes('Nuxt') || found.includes('Angular')
    ? found.filter((label) => label !== 'Vite')
    : found
}

function textFrameworks(texts: Readonly<Record<string, string>>): string[] {
  const has = (file: string, pattern: RegExp): boolean => pattern.test(texts[file] ?? '')
  const python = (pattern: RegExp): boolean =>
    has('pyproject.toml', pattern) || has('requirements.txt', pattern)
  const jvm = (pattern: RegExp): boolean =>
    ['pom.xml', 'build.gradle', 'build.gradle.kts'].some((file) => has(file, pattern))
  const rules: [boolean, string][] = [
    [python(/^\s*["']?django\b/im), 'Django'],
    [python(/^\s*["']?fastapi\b/im), 'FastAPI'],
    [python(/^\s*["']?flask\b/im), 'Flask'],
    [has('composer.json', /"laravel\/framework"/), 'Laravel'],
    [has('composer.json', /"symfony\/framework-bundle"/), 'Symfony'],
    [has('Gemfile', /^\s*gem\s+["']rails["']/m), 'Rails'],
    [has('pubspec.yaml', /^\s+flutter:/m), 'Flutter'],
    [jvm(/spring-boot|org\.springframework\.boot/), 'Spring Boot'],
    [jvm(/com\.android\.application/), 'Android'],
    [has('go.mod', /gin-gonic\/gin/), 'Gin'],
    [has('go.mod', /labstack\/echo/), 'Echo'],
    [has('go.mod', /gofiber\/fiber/), 'Fiber'],
    [has('Cargo.toml', /^\s*axum\s*=/m), 'Axum'],
    [has('Cargo.toml', /^\s*actix-web\s*=/m), 'Actix Web'],
    [has('Cargo.toml', /^\s*rocket\s*=/m), 'Rocket']
  ]
  return rules.flatMap(([matched, label]) => (matched ? [label] : []))
}

function platformFallback(input: RepoStackInput, found: readonly string[]): string[] {
  if (found.length > 0) {
    return []
  }
  const csproj = Object.entries(input.texts).find(([name]) => name.endsWith('.csproj'))?.[1]
  if (csproj !== undefined) {
    return [/Microsoft\.NET\.Sdk\.Web/.test(csproj) ? 'ASP.NET Core' : '.NET']
  }
  if (input.names.some((name) => name.endsWith('.xcodeproj') || name === 'Package.swift')) {
    return ['Swift']
  }
  return ['go.mod', 'Cargo.toml'].flatMap((file) =>
    input.texts[file] !== undefined ? [file === 'go.mod' ? 'Go' : 'Rust'] : []
  )
}

/** The 2–3 main frameworks of a repo from its root `package.json` and common config files; undefined for none. */
export function detectRepoStack(input: RepoStackInput): string | undefined {
  const packageJson = input.texts['package.json']
  const found = [
    ...(packageJson === undefined ? [] : nodeFrameworks(packageJson)),
    ...textFrameworks(input.texts)
  ]
  const labels = [...new Set([...found, ...platformFallback(input, found)])].slice(
    0,
    MAX_FRAMEWORKS
  )
  while (labels.length > 1 && labels.join(', ').length > REPO_STACK_MAX_CHARS) {
    labels.pop()
  }
  const stack = labels.join(', ')
  return stack === '' || stack.length > REPO_STACK_MAX_CHARS ? undefined : stack
}
