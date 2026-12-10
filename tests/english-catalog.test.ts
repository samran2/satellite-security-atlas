import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import ts from 'typescript'
import content from '../src/data/content.en.json' with { type: 'json' }
import messages from '../src/data/messages.en.json' with { type: 'json' }

const english: Record<string, string> = { ...content, ...messages }

test('English has translations for literal interface messages and preserves their placeholders', () => {
  const root = new URL('../src/', import.meta.url)
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(path => /\.tsx?$/.test(path))
  const missing: string[] = []
  for (const path of files) {
    const url = new URL(path, root)
    const file = ts.createSourceFile(fileURLToPath(url), readFileSync(url, 'utf8'), ts.ScriptTarget.Latest)
    function check(node: ts.Node) {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 't') {
        const key = node.arguments[0]
        if (key && ts.isStringLiteralLike(key) && !Object.hasOwn(english, key.text)) missing.push(path + ' — ' + key.text)
      }
      ts.forEachChild(node, check)
    }
    check(file)
  }
  assert.deepEqual(missing, [])
  const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort()
  for (const [source, translation] of Object.entries(english)) {
    assert.ok(translation.trim(), source)
    assert.deepEqual(placeholders(translation), placeholders(source), source)
  }
})
