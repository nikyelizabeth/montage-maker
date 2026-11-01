import { useEffect, useRef, useState } from 'react'

interface Props {
  /** What is shown now (a title, or the file name). */
  shown: string
  /** The title as stored here, if any. */
  title?: string
  /** The original file name, shown as a hint and restored by clearing the title. */
  name: string
  tip?: string
  className?: string
  onRename: (text: string) => void
}

/** A text field that saves on Enter or when it loses focus (one undo step per change). */
function CommitInput({
  value,
  placeholder,
  label,
  title,
  onCommit
}: {
  value: string
  placeholder: string
  label: string
  title?: string
  onCommit: (text: string) => void
}): React.JSX.Element {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  const commit = (): void => {
    if (text.trim() !== value) onCommit(text)
  }
  return (
    <input
      type="text"
      value={text}
      placeholder={placeholder}
      aria-label={label}
      title={title}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') commit()
        else if (e.key === 'Escape') setText(value)
      }}
    />
  )
}

interface FieldsProps {
  /** The file name, or a note when several files are involved. */
  file: string
  /** Title of the source in this project; null when the selection has several sources. */
  sourceTitle: string | undefined | null
  /** Title of this use ('mixed' when the selected uses differ). */
  useTitle: string | undefined | 'mixed'
  /** e.g. "clip", "3 clips", "piece of music". */
  useLabel: string
  /** e.g. "file", "track". */
  sourceLabel: string
  onSource?: (text: string) => void
  onUse: (text: string) => void
}

/** Titles for an inspector: this use only, and the source everywhere in the project. */
export function TitleFields({ file, sourceTitle, useTitle, useLabel, sourceLabel, onSource, onUse }: FieldsProps): React.JSX.Element {
  return (
    <div className="title-fields">
      <label className="field">
        <span>Title of this {useLabel}</span>
        <CommitInput
          value={useTitle === 'mixed' ? '' : useTitle ?? ''}
          placeholder={useTitle === 'mixed' ? 'Different titles' : sourceTitle || file}
          label={`Title of this ${useLabel}`}
          title={`Name shown for this ${useLabel} only. Enter saves, Escape undoes the typing; empty uses the ${sourceLabel} title.`}
          onCommit={onUse}
        />
      </label>
      {onSource && sourceTitle !== null && (
        <label className="field">
          <span>Title of the {sourceLabel}</span>
          <CommitInput
            value={sourceTitle ?? ''}
            placeholder={file}
            label={`Title of the ${sourceLabel}`}
            title={`Name shown wherever this ${sourceLabel} is used in the project. Empty shows the file name.`}
            onCommit={onSource}
          />
        </label>
      )}
      <p className="hint">
        File: {file}. Titles only change what the app shows; the file keeps its name. The {sourceLabel} title shows wherever it is used, unless a {useLabel.replace(/^\d+ /, '')} has its own.
      </p>
    </div>
  )
}

/** A title shown as text: double-click it (or ✎) to rename; empty goes back to the file name. */
export function TitleEdit({ shown, title, name, tip, className, onRename }: Props): React.JSX.Element {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (editing) input.current?.select()
  }, [editing])
  const start = (): void => {
    setText(title ?? name)
    setEditing(true)
  }
  const done = (save: boolean): void => {
    if (save && text.trim() !== (title ?? name)) onRename(text)
    setEditing(false)
  }
  if (editing)
    return (
      <input
        ref={input}
        className={`title-input ${className ?? ''}`}
        value={text}
        placeholder={name}
        aria-label={`Title for ${name}`}
        title={`File: ${name}. Leave empty to show the file name.`}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => done(true)}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key === 'Enter') done(true)
          else if (e.key === 'Escape') done(false)
        }}
      />
    )
  return (
    <span className={`title-edit ${className ?? ''}`}>
      <span className="title-text" title={tip ?? (title ? `${shown}\nFile: ${name}` : name)} onDoubleClick={start}>
        {shown}
      </span>
      <button className="title-pen" aria-label={`Rename ${shown}`} title="Give this item a title shown in the app (the file keeps its name). Double-clicking the name does the same." onClick={start}>
        ✎
      </button>
    </span>
  )
}
