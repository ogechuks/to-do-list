import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'

type Todo = {
  id: string
  title: string
  createdAt: string // ISO
  updatedAt: string // ISO
  completedAt: string | null // ISO
  archivedAt: string | null // ISO
}

type Tab = 'all' | 'active' | 'completed' | 'archived'

const STORAGE_KEY = 'todo-archive/v1'

function nowIso() {
  return new Date().toISOString()
}

function formatWhen(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function loadTodos(): Todo[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((x): x is Todo => Boolean(x && typeof x === 'object'))
      .map((t) => {
        const obj = t as Partial<Todo>
        const createdAt = typeof obj.createdAt === 'string' ? obj.createdAt : nowIso()
        const updatedAt = typeof obj.updatedAt === 'string' ? obj.updatedAt : createdAt
        const completedAt = typeof obj.completedAt === 'string' ? obj.completedAt : null
        const archivedAt = typeof obj.archivedAt === 'string' ? obj.archivedAt : null
        const title = typeof obj.title === 'string' ? obj.title : ''
        const id = typeof obj.id === 'string' && obj.id ? obj.id : crypto.randomUUID()
        return { id, title, createdAt, updatedAt, completedAt, archivedAt }
      })
      .filter((t) => t.title.trim().length > 0)
  } catch {
    return []
  }
}

function saveTodos(todos: Todo[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos))
}

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ')
}

function App() {
  const [tab, setTab] = useState<Tab>('all')
  const [todos, setTodos] = useState<Todo[]>(() => loadTodos())
  const [draft, setDraft] = useState('')
  const draftRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    saveTodos(todos)
  }, [todos])

  const stats = useMemo(() => {
    const unarchived = todos.filter((t) => !t.archivedAt)
    const archived = todos.filter((t) => t.archivedAt)
    const active = unarchived.filter((t) => !t.completedAt)
    const completed = unarchived.filter((t) => t.completedAt)
    return {
      all: unarchived.length,
      active: active.length,
      completed: completed.length,
      archived: archived.length,
      canArchiveCompleted: completed.length > 0,
    }
  }, [todos])

  const visibleTodos = useMemo(() => {
    const byUpdatedDesc = (a: Todo, b: Todo) => b.updatedAt.localeCompare(a.updatedAt)
    const byArchivedDesc = (a: Todo, b: Todo) =>
      (b.archivedAt ?? '').localeCompare(a.archivedAt ?? '')

    const unarchived = todos.filter((t) => !t.archivedAt)
    const archived = todos.filter((t) => t.archivedAt)

    if (tab === 'archived') return [...archived].sort(byArchivedDesc)
    if (tab === 'active') return unarchived.filter((t) => !t.completedAt).sort(byUpdatedDesc)
    if (tab === 'completed') return unarchived.filter((t) => t.completedAt).sort(byUpdatedDesc)
    return [...unarchived].sort(byUpdatedDesc)
  }, [todos, tab])

  function addTodo(title: string) {
    const trimmed = title.trim()
    if (!trimmed) return
    const ts = nowIso()
    const todo: Todo = {
      id: crypto.randomUUID(),
      title: trimmed,
      createdAt: ts,
      updatedAt: ts,
      completedAt: null,
      archivedAt: null,
    }
    setTodos((prev) => [todo, ...prev])
  }

  function onSubmitNew(e: FormEvent) {
    e.preventDefault()
    addTodo(draft)
    setDraft('')
    draftRef.current?.focus()
  }

  function toggleCompleted(id: string) {
    const ts = nowIso()
    setTodos((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t
        if (t.archivedAt) return t
        return {
          ...t,
          completedAt: t.completedAt ? null : ts,
          updatedAt: ts,
        }
      }),
    )
  }

  function archiveTodo(id: string) {
    const ts = nowIso()
    setTodos((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t
        if (t.archivedAt) return t
        return { ...t, archivedAt: ts, updatedAt: ts }
      }),
    )
  }

  function restoreTodo(id: string) {
    const ts = nowIso()
    setTodos((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t
        if (!t.archivedAt) return t
        return { ...t, archivedAt: null, updatedAt: ts }
      }),
    )
  }

  function renameTodo(id: string, title: string) {
    const trimmed = title.trim()
    if (!trimmed) return
    const ts = nowIso()
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, title: trimmed, updatedAt: ts } : t)),
    )
  }

  function deleteTodo(id: string) {
    setTodos((prev) => prev.filter((t) => t.id !== id))
  }

  function archiveCompleted() {
    const ts = nowIso()
    setTodos((prev) =>
      prev.map((t) => {
        if (t.archivedAt) return t
        if (!t.completedAt) return t
        return { ...t, archivedAt: ts, updatedAt: ts }
      }),
    )
  }

  return (
    <div className="appShell">
      <div className="appCard">
        <header className="header">
          <div className="titleBlock">
            <div className="titleRow">
              <h1 className="title">To‑dos</h1>
              <span className="badge">{stats.all} in inbox</span>
              {stats.archived > 0 ? <span className="badge subtle">{stats.archived} archived</span> : null}
            </div>
            <p className="subtitle">Archive finished items without deleting them.</p>
          </div>
          <div className="headerActions">
            <button
              className="btn"
              type="button"
              onClick={() => draftRef.current?.focus()}
              aria-label="Focus new todo input"
            >
              New
            </button>
            <button
              className="btn"
              type="button"
              onClick={archiveCompleted}
              disabled={!stats.canArchiveCompleted}
              aria-disabled={!stats.canArchiveCompleted}
              title={stats.canArchiveCompleted ? 'Archive all completed items' : 'No completed items to archive'}
            >
              Archive completed
            </button>
          </div>
        </header>

        <nav className="tabs" aria-label="Filters">
          <TabButton tab="all" current={tab} onClick={setTab} count={stats.all} label="All" />
          <TabButton tab="active" current={tab} onClick={setTab} count={stats.active} label="Active" />
          <TabButton tab="completed" current={tab} onClick={setTab} count={stats.completed} label="Completed" />
          <TabButton tab="archived" current={tab} onClick={setTab} count={stats.archived} label="Archived" />
        </nav>

        <section className="composer">
          <form onSubmit={onSubmitNew} className="composerRow">
            <input
              ref={draftRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Add a task…"
              className="input"
              aria-label="New todo title"
              maxLength={200}
            />
            <button className="btn primary" type="submit" disabled={!draft.trim()}>
              Add
            </button>
          </form>
        </section>

        <main className="list" aria-label="Todo list">
          {visibleTodos.length === 0 ? (
            <EmptyState tab={tab} />
          ) : (
            <ul className="items" role="list">
              {visibleTodos.map((t) => (
                <TodoRow
                  key={t.id}
                  todo={t}
                  isArchived={Boolean(t.archivedAt)}
                  onToggleCompleted={() => toggleCompleted(t.id)}
                  onArchive={() => archiveTodo(t.id)}
                  onRestore={() => restoreTodo(t.id)}
                  onRename={(title) => renameTodo(t.id, title)}
                  onDelete={() => {
                    const prompt =
                      tab === 'archived' || t.archivedAt
                        ? 'Permanently delete this archived item? This cannot be undone.'
                        : 'Delete this item? (Tip: archive it instead if you might need it later.)'
                    if (window.confirm(prompt)) deleteTodo(t.id)
                  }}
                />
              ))}
            </ul>
          )}
        </main>

        <footer className="footer">
          <span className="footerHint">
            Data is stored locally in your browser ({STORAGE_KEY}).
          </span>
        </footer>
      </div>
    </div>
  )
}

function TabButton(props: {
  tab: Tab
  current: Tab
  onClick: (tab: Tab) => void
  label: string
  count: number
}) {
  const isActive = props.tab === props.current
  return (
    <button
      type="button"
      className={cx('tab', isActive && 'tabActive')}
      onClick={() => props.onClick(props.tab)}
      aria-current={isActive ? 'page' : undefined}
    >
      <span>{props.label}</span>
      <span className={cx('count', isActive && 'countActive')}>{props.count}</span>
    </button>
  )
}

function EmptyState({ tab }: { tab: Tab }) {
  const copy: Record<Tab, { title: string; body: string }> = {
    all: { title: 'Nothing here yet', body: 'Add a task above to get started.' },
    active: { title: 'No active tasks', body: 'Everything is done—or it’s time to add something new.' },
    completed: { title: 'No completed tasks', body: 'Mark something as done to see it here.' },
    archived: { title: 'Archive is empty', body: 'Archived items will show up here for later reference.' },
  }

  return (
    <div className="empty">
      <div className="emptyTitle">{copy[tab].title}</div>
      <div className="emptyBody">{copy[tab].body}</div>
    </div>
  )
}

function TodoRow(props: {
  todo: Todo
  isArchived: boolean
  onToggleCompleted: () => void
  onArchive: () => void
  onRestore: () => void
  onRename: (title: string) => void
  onDelete: () => void
}) {
  const { todo } = props
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState(todo.title)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!isEditing) return
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [isEditing])

  const completed = Boolean(todo.completedAt)
  const meta = props.isArchived
    ? `Archived ${todo.archivedAt ? formatWhen(todo.archivedAt) : ''}`
    : completed
      ? `Completed ${todo.completedAt ? formatWhen(todo.completedAt) : ''}`
      : `Added ${formatWhen(todo.createdAt)}`

  function commitRename() {
    const trimmed = draft.trim()
    if (trimmed && trimmed !== todo.title) props.onRename(trimmed)
    setIsEditing(false)
  }

  return (
    <li className={cx('item', completed && 'itemCompleted', props.isArchived && 'itemArchived')}>
      <label className="check">
        <input
          type="checkbox"
          checked={completed}
          onChange={props.onToggleCompleted}
          disabled={props.isArchived}
          aria-label={completed ? 'Mark as not completed' : 'Mark as completed'}
        />
        <span className="checkUi" aria-hidden="true" />
      </label>

      <div className="itemMain">
        {isEditing && !props.isArchived ? (
          <input
            ref={inputRef}
            className="edit"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename()
              if (e.key === 'Escape') {
                setDraft(todo.title)
                setIsEditing(false)
              }
            }}
            maxLength={200}
            aria-label="Edit todo title"
          />
        ) : (
          <button
            type="button"
            className="titleBtn"
            onClick={() => {
              if (props.isArchived) return
              setDraft(todo.title)
              setIsEditing(true)
            }}
            disabled={props.isArchived}
            aria-disabled={props.isArchived}
            title={props.isArchived ? 'Archived items are read-only' : 'Click to edit'}
          >
            {todo.title}
          </button>
        )}
        <div className="meta">{meta}</div>
      </div>

      <div className="itemActions">
        {props.isArchived ? (
          <>
            <button className="btn mini" type="button" onClick={props.onRestore}>
              Restore
            </button>
            <button className="btn mini danger" type="button" onClick={props.onDelete}>
              Delete
            </button>
          </>
        ) : (
          <>
            <button className="btn mini" type="button" onClick={props.onArchive}>
              Archive
            </button>
            <button className="btn mini ghost" type="button" onClick={props.onDelete}>
              Delete
            </button>
          </>
        )}
      </div>
    </li>
  )
}

export default App
