import { Handle, Position } from '@xyflow/react'

const KIND_STYLE_CLASS = {
  CLASS: 'cd-gnode--class',
  INTERFACE: 'cd-gnode--interface',
  ENUM: 'cd-gnode--enum',
  RECORD: 'cd-gnode--record',
  ANNOTATION: 'cd-gnode--annotation',
}

export function ClassGraphNode({ data, selected }) {
  const kindClass = KIND_STYLE_CLASS[data.kind] || 'cd-gnode--class'
  const classes = [
    'cd-gnode',
    kindClass,
    selected ? 'cd-gnode--selected' : '',
    data.isRoot ? 'cd-gnode--root' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes}>
      <Handle type="target" position={Position.Left} className="cd-gnode__handle" />
      <div className="cd-gnode__top">
        <span className="cd-kind-pill">{data.kind}</span>
        {data.isRoot ? <span className="cd-gnode__root-tag">ROOT</span> : null}
      </div>
      <div className="cd-gnode__name" title={data.qualifiedName}>
        {data.simpleName}
      </div>
      <div className="cd-gnode__pkg" title={data.packageName}>
        {data.packageName}
      </div>
      <Handle type="source" position={Position.Right} className="cd-gnode__handle" />
    </div>
  )
}
