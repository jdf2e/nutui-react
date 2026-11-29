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
      const missing = content
        .split('\n')
        .filter((line) => COMMAND.test(line) && !line.includes('--skill '))
      expect(missing, document).toEqual([])
      const inlineContent = content.replace(/```[\s\S]*?```/g, '')
      const missingInline = [...inlineContent.matchAll(/`([^`]+)`/g)]
        .map((match) => match[1])
        .filter((value) => COMMAND.test(value) && !value.includes('--skill '))
      expect(missingInline, document).toEqual([])
    }
  })
})
