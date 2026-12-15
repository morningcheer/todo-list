import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import type { Category, Task, TaskPriority } from '../../domain/types';
import type { TaskInput } from '../../game/workbench';
import { CategorySwatch } from '../components/CategoryLabel';
import DeadlineField from '../components/DeadlineField';
import WeekPicker from '../components/WeekPicker';
import { copy } from '../i18n/zh-CN';

const labels = copy.workbench;
const priorities: TaskPriority[] = ['low', 'normal', 'high'];

type TaskEditorProps = {
  task: Task;
  error: string | null;
  today: string;
  categories: Category[];
  saving: boolean;
  onSave: (fields: TaskInput) => void;
  onCancel: () => void;
  onDelete: () => void;
};

export default function TaskEditor({
  task,
  error,
  today,
  categories,
  saving,
  onSave,
  onCancel,
  onDelete,
}: TaskEditorProps) {
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [categoryId, setCategoryId] = useState(task.categoryId);
  const [priority, setPriority] = useState(task.priority);
  const [plannedWeek, setPlannedWeek] = useState(task.plannedWeekStart ?? '');
  const [deadline, setDeadline] = useState(task.dueOn ?? '');
  const heading = useId();
  const category = categories.find(({ id }) => id === categoryId);
  const titleField = useRef<HTMLInputElement>(null);

  const modal = useRef<HTMLDialogElement>(null);
  const [confirm, setConfirm] = useState(false);
  const dirty =
    title !== task.title ||
    notes !== task.notes ||
    priority !== task.priority ||
    categoryId !== task.categoryId ||
    plannedWeek !== (task.plannedWeekStart ?? '') ||
    deadline !== (task.dueOn ?? '');
  function requestClose() {
    if (saving) return;
    if (dirty) setConfirm(true);
    else onCancel();
  }
  useEffect(() => {
    const dialog = modal.current!;
    if (dialog.showModal) dialog.showModal();
    else dialog.open = true;
    titleField.current?.focus();
    return () => dialog.close?.();
  }, []);

  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !title.trim() || !category) return;
    onSave({
      title,
      notes,
      categoryId,
      priority,
      plannedWeekStart: plannedWeek || null,
      dueOn: deadline || null,
    });
  }

  return (
    <dialog
      ref={modal}
      aria-labelledby={heading}
      className="editor-modal"
      onKeyDown={(event) => {
        if (event.key !== 'Tab' || saving) return;
        const controls = event.currentTarget.querySelectorAll<HTMLElement>(
          'input:enabled, textarea:enabled, select:enabled, button:enabled',
        );
        const first = controls[0],
          last = controls[controls.length - 1];
        if (event.target !== (event.shiftKey ? first : last)) return;
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (confirm) setConfirm(false);
        else requestClose();
      }}
    >
      <section className="workbench__editor" aria-labelledby={heading}>
        <h3 id={heading}>{labels.editTask}</h3>
        {error && <p role="alert">{error}</p>}
        {confirm && (
          <div role="alert" className="workbench__actions">
            {labels.discardQuestion}
            <button
              type="button"
              onClick={() => {
                setConfirm(false);
                titleField.current?.focus();
              }}
            >
              {labels.keepEditing}
            </button>
          </div>
        )}
        <form inert={saving} aria-busy={saving} onSubmit={save} onChange={() => setConfirm(false)}>
          <label>
            {labels.title}
            <input
              ref={titleField}
              value={title}
              onChange={(event) => setTitle(event.currentTarget.value)}
              required
            />
          </label>
          <label>
            {labels.notes}
            <textarea value={notes} onChange={(event) => setNotes(event.currentTarget.value)} />
          </label>
          <label>
            <span className="category-label">
              {category && <CategorySwatch colour={category.colour} />}
              {labels.category}
            </span>
            <select
              value={categoryId}
              onChange={(event) => setCategoryId(event.currentTarget.value)}
              required
            >
              {categories.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {labels.priority}
            <select
              value={priority}
              onChange={(event) => setPriority(event.currentTarget.value as TaskPriority)}
            >
              {priorities.map((value) => (
                <option key={value} value={value}>
                  {labels.priorities[value]}
                </option>
              ))}
            </select>
          </label>
          <WeekPicker
            label={labels.plannedWeek}
            value={plannedWeek}
            today={today}
            onChange={(week) => {
              setConfirm(false);
              setPlannedWeek(week);
            }}
            clearable
          />
          <DeadlineField
            value={deadline}
            today={today}
            onChange={(day) => {
              setConfirm(false);
              setDeadline(day);
            }}
            clearable
          />
          <div className="workbench__actions">
            <button type="submit" disabled={saving || !title.trim() || !category}>
              {labels.save}
            </button>
            <button type="button" disabled={saving} onClick={confirm ? onCancel : requestClose}>
              {labels.cancel}
            </button>
            <button type="button" disabled={saving} className="action-danger" onClick={onDelete}>
              {labels.delete}
            </button>
          </div>
        </form>
      </section>
    </dialog>
  );
}
