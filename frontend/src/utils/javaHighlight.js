const JAVA_KEYWORDS = new Set([
  'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class',
  'const', 'continue', 'default', 'do', 'double', 'else', 'enum', 'extends', 'final',
  'finally', 'float', 'for', 'goto', 'if', 'implements', 'import', 'instanceof', 'int',
  'interface', 'long', 'native', 'new', 'non-sealed', 'package', 'permits', 'private',
  'protected', 'public', 'record', 'return', 'sealed', 'short', 'static', 'strictfp',
  'super', 'switch', 'synchronized', 'this', 'throw', 'throws', 'transient', 'try',
  'var', 'void', 'volatile', 'while', 'yield', 'true', 'false', 'null',
])

const TOKEN_REGEX =
  /(\/\/.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|@[A-Za-z_][A-Za-z0-9_.]*|\b\d+(?:[._]\d+)*[lLfFdD]?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/

export function tokenizeJavaLines(sourceText) {
  if (!sourceText) {
    return []
  }

  const rawLines = sourceText.split(/\r\n|\n|\r/)
  const tokenizedLines = []
  let inBlockComment = false

  for (const line of rawLines) {
    const tokens = []
    let cursor = 0

    while (cursor < line.length) {
      if (inBlockComment) {
        const endIdx = line.indexOf('*/', cursor)
        if (endIdx === -1) {
          tokens.push({ type: 'comment', text: line.slice(cursor) })
          cursor = line.length
        } else {
          tokens.push({ type: 'comment', text: line.slice(cursor, endIdx + 2) })
          cursor = endIdx + 2
          inBlockComment = false
        }
        continue
      }

      const blockStart = line.indexOf('/*', cursor)
      const remaining = line.slice(cursor)
      const match = TOKEN_REGEX.exec(remaining)
      const matchStart = match ? cursor + match.index : -1

      if (blockStart !== -1 && (matchStart === -1 || blockStart <= matchStart)) {
        if (blockStart > cursor) {
          tokens.push({ type: 'plain', text: line.slice(cursor, blockStart) })
        }
        const blockEnd = line.indexOf('*/', blockStart + 2)
        if (blockEnd === -1) {
          tokens.push({ type: 'comment', text: line.slice(blockStart) })
          cursor = line.length
          inBlockComment = true
        } else {
          tokens.push({ type: 'comment', text: line.slice(blockStart, blockEnd + 2) })
          cursor = blockEnd + 2
        }
        continue
      }

      if (!match) {
        tokens.push({ type: 'plain', text: remaining })
        break
      }

      if (match.index > 0) {
        tokens.push({ type: 'plain', text: remaining.slice(0, match.index) })
      }

      const lexeme = match[0]
      let type = 'plain'
      if (lexeme.startsWith('//')) {
        type = 'comment'
      } else if (lexeme.startsWith('"') || lexeme.startsWith("'")) {
        type = 'string'
      } else if (lexeme.startsWith('@')) {
        type = 'annotation'
      } else if (/^\d/.test(lexeme)) {
        type = 'number'
      } else if (JAVA_KEYWORDS.has(lexeme)) {
        type = 'keyword'
      } else if (/^[A-Z]/.test(lexeme)) {
        type = 'type'
      }

      tokens.push({ type, text: lexeme })
      cursor += match.index + lexeme.length
    }

    tokenizedLines.push(tokens)
  }

  return tokenizedLines
}
