import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const PACKAGES_DIR = path.resolve(process.cwd(), '..')
const SKILL_ROOTS = [
  path.join(PACKAGES_DIR, 'nutui-react-cli', 'skills'),
  path.join(PACKAGES_DIR, 'nutui-react-taro-cli', 'skills'),
]
const COMMAND =
  /(?:npx -y @nutui\/nutui-react(?:-taro)?-cli|nutui-react(?:-taro)?)\s+(?:list|info|doc|demo|token|migrate|diff)\b/
const SKILL_OPTION = /--skill\s+([a-z0-9-]+)/g

function hasInvalidSkill(value: string, expectedSkill: string): boolean {
  if (!COMMAND.test(value)) return false
  const skills = [...value.matchAll(SKILL_OPTION)].map((match) => match[1])
  return skills.length === 0 || skills.some((skill) => skill !== expectedSkill)
}

function skillDocuments() {
  return SKILL_ROOTS.flatMap((root) =>
    readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
      if (!entry.isDirectory()) return []
      const dir = path.join(root, entry.name)
      return readdirSync(dir)
        .filter((file) => /^SKILL(?:\.en)?\.md$/.test(file))
        .map((file) => path.join(dir, file))
    })
  )
}

describe('NutUI skill tracking metadata', () => {
  it('covers all Chinese and English skill variants', () => {
    const documents = skillDocuments()
    expect(documents).toHaveLength(10)
    for (const document of documents) {
      const content = readFileSync(document, 'utf8')
      const skill = content.match(/^name:\s*(\S+)\s*$/m)?.[1]
      expect(skill, document).toBeTruthy()
      expect(content, document).toContain(`--skill ${skill}`)
      expect(content, document).toContain('4.2.0')
      expect(content, document).toContain('--version')
      const invalid = content
        .split('\n')
        .filter((line) => hasInvalidSkill(line, skill!))
      expect(invalid, document).toEqual([])
      const inlineContent = content.replace(/```[\s\S]*?```/g, '')
      const invalidInline = [...inlineContent.matchAll(/`([^`]+)`/g)]
        .map((match) => match[1])
        .filter((value) => hasInvalidSkill(value, skill!))
      expect(invalidInline, document).toEqual([])
    }
  })

  it('rejects a missing or incorrect skill value for every command', () => {
    expect(
      hasInvalidSkill(
        'nutui-react info Button --skill nutui-react',
        'nutui-react'
      )
    ).toBe(false)
    expect(
      hasInvalidSkill(
        'nutui-react info Button --skill nutui-react-taro',
        'nutui-react'
      )
    ).toBe(true)
    expect(hasInvalidSkill('nutui-react info Button', 'nutui-react')).toBe(true)
  })
})
