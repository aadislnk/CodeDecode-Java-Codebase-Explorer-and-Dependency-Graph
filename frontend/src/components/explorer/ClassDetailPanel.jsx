import { ErrorBanner } from '../common/ErrorBanner.jsx'

function MemberSection({ title, members }) {
  if (!members || members.length === 0) {
    return null
  }

  return (
    <div className="cd-detail-section">
      <h3 className="cd-detail-section__title">
        {title} ({members.length})
      </h3>
      <div className="cd-member-list">
        {members.map((member) => {
          const mods = member.modifiers?.length ? `${member.modifiers.join(' ')} ` : ''
          const typePrefix = member.returnType
            ? `${member.returnType} `
            : member.fieldType
              ? `${member.fieldType} `
              : ''
          return (
            <div key={member.id} className="cd-member-row">
              <span className="cd-member-row__sig">
                {mods}
                {typePrefix}
                {member.signature}
              </span>
              {member.startLine ? (
                <span className="cd-member-row__meta">
                  L{member.startLine}
                  {member.endLine && member.endLine !== member.startLine
                    ? `-${member.endLine}`
                    : ''}
                </span>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function DependencySection({ title, dependencies, onSelectClass }) {
  return (
    <div className="cd-detail-section">
      <h3 className="cd-detail-section__title">
        {title} <span>{dependencies?.length || 0}</span>
      </h3>
      {dependencies?.length ? (
        <div className="cd-dep-list">
          {dependencies.map((dep) => (
            <button
              key={dep.dependencyId}
              type="button"
              className="cd-dep-entry"
              onClick={() => onSelectClass(dep.relatedClassId)}
              title={dep.relatedClassQualifiedName}
            >
              <span className="cd-dep-entry__type">{dep.dependencyType}</span>
              <span className="cd-dep-entry__name">{dep.relatedClassSimpleName}</span>
              <span className="cd-dep-entry__qualified">{dep.relatedClassQualifiedName}</span>
              <span className="cd-dep-entry__kind">{dep.relatedClassKind}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="cd-detail-empty">No dependencies recorded.</p>
      )}
    </div>
  )
}

export function ClassDetailPanel({
  classDetails,
  isLoading,
  error,
  onSelectClass,
  onViewFullFile,
  onClose,
}) {
  return (
    <aside className="cd-explorer-panel cd-inspector" aria-label="Class inspector">
      <div className="cd-explorer-panel__header">
        <div className="cd-inspector__heading">
          <h2 className="cd-explorer-panel__title">Class Inspector</h2>
          {classDetails ? <span className="cd-inspector__kind">{classDetails.kind}</span> : null}
        </div>
        <div className="cd-inspector__actions">
          {classDetails ? (
            <button
              type="button"
              className="cd-btn cd-btn--ghost cd-btn--sm"
              onClick={onViewFullFile}
              aria-label={`View full source file for ${classDetails.simpleName}`}
            >
              Full file
            </button>
          ) : null}
          {onClose ? (
            <button
              type="button"
              className="cd-btn cd-btn--ghost cd-btn--sm"
              onClick={onClose}
              aria-label="Close class inspector"
            >
              Close
            </button>
          ) : null}
        </div>
      </div>

      <div className="cd-explorer-panel__body">
        {error ? <ErrorBanner message={error} /> : null}
        {isLoading ? <p className="cd-repo-card__url">Loading class details...</p> : null}
        {!isLoading && !error && !classDetails ? (
          <p className="cd-inspector__empty">Select a class to inspect its members and dependencies.</p>
        ) : null}
        {classDetails ? (
          <>
            <div className="cd-inspector__identity">
              <h3>{classDetails.simpleName}</h3>
              <p>{classDetails.qualifiedName}</p>
            </div>
            <dl className="cd-inspector__facts">
              <div><dt>Package</dt><dd>{classDetails.packageName || '—'}</dd></div>
              <div><dt>Modifiers</dt><dd>{classDetails.modifiers?.length ? classDetails.modifiers.join(' ') : '—'}</dd></div>
              <div><dt>Superclass</dt><dd>{classDetails.superClassName || '—'}</dd></div>
              <div><dt>Source</dt><dd title={classDetails.sourceFilePath}>{classDetails.sourceFilePath || '—'}</dd></div>
              <div><dt>Lines</dt><dd>{classDetails.startLine != null ? `${classDetails.startLine}–${classDetails.endLine ?? classDetails.startLine}` : '—'}</dd></div>
            </dl>

            <MemberSection title="Fields" members={classDetails.fields} />
            <MemberSection title="Constructors" members={classDetails.constructors} />
            <MemberSection title="Methods" members={classDetails.methods} />
            <DependencySection
              title="Outgoing Dependencies"
              dependencies={classDetails.outgoingDependencies}
              onSelectClass={onSelectClass}
            />
            <DependencySection
              title="Incoming Dependencies"
              dependencies={classDetails.incomingDependencies}
              onSelectClass={onSelectClass}
            />
          </>
        ) : null}
      </div>
    </aside>
  )
}
