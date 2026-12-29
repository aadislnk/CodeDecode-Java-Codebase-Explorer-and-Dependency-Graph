import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import hljs from 'highlight.js/lib/core'
import bash from 'highlight.js/lib/languages/bash'
import java from 'highlight.js/lib/languages/java'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import properties from 'highlight.js/lib/languages/properties'
import sql from 'highlight.js/lib/languages/sql'
import xml from 'highlight.js/lib/languages/xml'
import yaml from 'highlight.js/lib/languages/yaml'
import '../../styles/highlight.css'

hljs.registerLanguage('java', java)
hljs.registerLanguage('json', json)
hljs.registerLanguage('xml', xml)
hljs.registerLanguage('sql', sql)
hljs.registerLanguage('bash', bash)
hljs.registerLanguage('sh', bash)
hljs.registerLanguage('yaml', yaml)
hljs.registerLanguage('yml', yaml)
hljs.registerLanguage('properties', properties)
hljs.registerLanguage('javascript', javascript)
hljs.registerLanguage('js', javascript)

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false)

  let highlightedHtml = null
  if (language && hljs.getLanguage(language)) {
    highlightedHtml = hljs.highlight(code, { language, ignoreIllegals: true }).value
  } else {
    highlightedHtml = hljs.highlight(code, { language: 'java', ignoreIllegals: true }).value
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="cd-code-block">
      <div className="cd-code-block__header">
        <span className="cd-code-block__lang">{language || 'code'}</span>
        <button
          type="button"
          className="cd-code-block__copy"
          onClick={handleCopy}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="cd-code-block__pre">
        <code
          className={`hljs ${language ? `language-${language}` : ''}`}
          dangerouslySetInnerHTML={{ __html: highlightedHtml }}
        />
      </pre>
    </div>
  )
}

const MARKDOWN_COMPONENTS = {
  pre({ children }) {
    return <>{children}</>
  },
  code({ className, children, ...props }) {
    const match = /language-(\w+)/.exec(className || '')
    const rawText = String(children).replace(/\n$/, '')
    const isMultiline = rawText.includes('\n')

    if (!match && !isMultiline) {
      return (
        <code className="cd-md-inline-code" {...props}>
          {children}
        </code>
      )
    }

    return <CodeBlock language={match ? match[1].toLowerCase() : ''} code={rawText} />
  },
}

export function MarkdownRenderer({ content }) {
  return (
    <div className="cd-markdown">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
        {content || ''}
      </ReactMarkdown>
    </div>
  )
}
