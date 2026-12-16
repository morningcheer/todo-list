import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type SubmitEvent,
} from 'react';
import type { DeskPlacement, DeskPoint } from '../../domain/desk-placement';
import { mondayOf } from '../../domain/calendar';
import { matchesDeskFilter, type DeskFilter } from '../../game/workbench-planning';
import type { Ambience, Category, Task, TaskPriority } from '../../domain/types';
import {
  CategoryRequiredError,
  resolveCaptureCategoryId,
  taskUndoMilliseconds,
  type WorkbenchStore,
} from '../../game/workbench';
import { copy } from '../i18n/zh-CN';
import DeadlineField from '../components/DeadlineField';
import ChoiceField from '../components/ChoiceField';
import DeskDateFilter from '../components/DeskDateFilter';
import WeekPicker, { describeWeek } from '../components/WeekPicker';
import CategoryFilters from '../components/CategoryFilters';
import SlipStacks from '../components/SlipStacks';
import TaskSlip from '../components/TaskSlip';
import { deskLayout } from '../components/desk-surface';
import DeskDetails from '../components/DeskDetails';
import '../components/workbench-planning.css';
import './workbench-desk.css';
import ArchiveTray from '../components/ArchiveTray';
import CategorySettings from './CategorySettings';
import TaskEditor from './TaskEditor';
import WorkbenchArchive from './WorkbenchArchive';

const labels = copy.workbench;
const priorities: TaskPriority[] = ['low', 'normal', 'high'];

type Desk = { categories: Category[]; retiredCategories: Category[]; tasks: Task[] };
type Notice = { action: 'complete' | 'delete'; taskId: string };
type WorkbenchView = 'desk' | 'archive' | 'settings' | 'museum' | 'natureHall';

const viewTitles: Record<WorkbenchView, string> = {
  desk: labels.desk,
  archive: labels.archive,
  settings: copy.settings.title,
  museum: copy.museum.halls,
  natureHall: copy.museum.natureHall,
};

const filingMilliseconds = 1050;
const arrivalMilliseconds = 240;
const motionPreference = '(prefers-reduced-motion: reduce)';

function canAnimateDesk() {
  return !document.hidden && window.matchMedia?.(motionPreference).matches === false;
}

function SettingsGear({ onClick }: { onClick: () => void }) {
  return (
    <button
      className="settings-gear"
      aria-label={copy.settings.title}
      title={copy.settings.title}
      type="button"
      onClick={onClick}
    >
      <svg
        className="workbench-icon"
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m10 3-.5 2.6-1.9 1.1L5 5.9 3.4 8.6l2 1.8v2.2l-2 1.8L5 17.1l2.6-.8 1.9 1.1.5 2.6h3.1l.6-2.6 1.9-1.1 2.5.8 1.6-2.7-2-1.8v-2.2l2-1.8-1.6-2.7-2.5.8-1.9-1.1-.6-2.6H10Z" />
        <circle cx="11.6" cy="11.5" r="3" />
      </svg>
    </button>
  );
}

export default function WorkbenchScene({
  store,
  today,
  refreshDate,
  ambience,
}: {
  store: WorkbenchStore;
  today: string;
  refreshDate: () => string;
  ambience: Ambience;
}) {
  const [desk, setDesk] = useState<Desk | null>(null);
  const [placements, setPlacements] = useState<DeskPlacement[]>([]);
  const [view, setView] = useState<WorkbenchView>('desk');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [captureCategoryId, setCaptureCategoryId] = useState<string | null>(null);
  const [priority, setPriority] = useState<TaskPriority>('normal');
  const [preferredWeek, setPreferredWeek] = useState<string>();
  const plannedWeek = preferredWeek ?? mondayOf(today);
  const [deadline, setDeadline] = useState('');
  const [dateFilter, setDateFilter] = useState<DeskFilter>({ basis: 'plan', range: 'thisWeek' });
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [lastCapture, setLastCapture] = useState<Task | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [arriving, setArriving] = useState<string | null>(null);
  const [filing, setFiling] = useState<Task | null>(null);
  const capture = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [layout, setLayout] = useState(() => deskLayout());
  const deskFrame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([
      store.listCategories(),
      store.listTasks(),
      store.getCaptureCategoryId(),
      store.listDeskPlacements(),
      store.listRetiredCategories(),
    ]).then(
      ([categories, tasks, categoryId, positions, retiredCategories]) => {
        if (active) {
          setDesk({ categories, retiredCategories, tasks });
          setCaptureCategoryId(categoryId);
          setPlacements(positions);
        }
      },
      () => {
        if (active) setError(labels.loadError);
      },
    );
    return () => {
      active = false;
    };
  }, [store]);

  const deskReady = desk !== null;
  useLayoutEffect(() => {
    if (!deskReady) return;
    if (view === 'desk') {
      capture.current?.focus({ preventScroll: true });
    } else {
      heading.current?.focus();
    }
  }, [deskReady, view]);

  useLayoutEffect(() => {
    const frame = deskFrame.current;
    if (!frame) return;
    const fitDesk = () => {
      if (!frame.clientWidth || !frame.clientHeight) return;
      setLayout(deskLayout(frame.clientWidth, frame.clientHeight));
    };
    fitDesk();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(fitDesk);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [deskReady, view]);

  useEffect(() => {
    if (!arriving) return;
    const stopArrival = () => setArriving(null);
    const timeout = window.setTimeout(stopArrival, arrivalMilliseconds);
    document.addEventListener('visibilitychange', stopArrival);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', stopArrival);
    };
  }, [arriving]);

  useEffect(() => {
    if (!filing) return;
    const receiveSlip = () => {
      setFiling(null);
      setNotice({ taskId: filing.id, action: 'complete' });
    };
    if (view !== 'desk' || !canAnimateDesk()) {
      // The saved task is already in the archive if webview motion is unavailable.
      const timeout = window.setTimeout(receiveSlip, 0);
      return () => window.clearTimeout(timeout);
    }
    const preference = window.matchMedia(motionPreference);
    const timeout = window.setTimeout(receiveSlip, filingMilliseconds);
    preference.addEventListener('change', receiveSlip);
    document.addEventListener('visibilitychange', receiveSlip);
    return () => {
      window.clearTimeout(timeout);
      preference.removeEventListener('change', receiveSlip);
      document.removeEventListener('visibilitychange', receiveSlip);
    };
  }, [filing, view]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), taskUndoMilliseconds);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  async function changeTask(persist: () => Promise<Task>): Promise<Task | null> {
    setSaving(true);
    setError(null);
    try {
      const task = await persist();
      setDesk((current) => {
        if (!current) return current;
        const present = current.tasks.some(({ id }) => id === task.id);
        const tasks = present
          ? current.tasks.map((existing) => (existing.id === task.id ? task : existing))
          : [...current.tasks, task];
        return { ...current, tasks };
      });
      return task;
    } catch (error) {
      setError(
        error instanceof CategoryRequiredError ? labels.restoreNeedsCategory : labels.saveError,
      );
      return null;
    } finally {
      setSaving(false);
    }
  }

  const editorOrigin = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    if (editingId || !editorOrigin.current) return;
    const origin = editorOrigin.current;
    editorOrigin.current = null;
    (origin.isConnected && !origin.disabled ? origin : capture.current)?.focus({
      preventScroll: true,
    });
  }, [editingId]);

  function closeEditor() {
    setEditingId(null);
    setError(null);
  }

  async function captureTask(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !title.trim() || !captureCategoryId) return;
    const captureDate = refreshDate();
    const captureWeek = preferredWeek ?? mondayOf(captureDate);
    setLastCapture(null);
    const task = await changeTask(async () => {
      const saved = await store.createTask({
        title,
        categoryId: captureCategoryId,
        priority,
        plannedWeekStart: captureWeek || null,
        dueOn: deadline || null,
      });
      try {
        const positions = await store.listDeskPlacements();
        const placement = positions.find(({ taskId }) => taskId === saved.id);
        if (placement) setPlacements((current) => [...current, placement]);
      } catch {
        setError(labels.loadError);
      }
      return saved;
    });
    if (task) {
      setLastCapture(task);
      if (canAnimateDesk()) setArriving(task.id);
      setTitle((current) => (current === title ? '' : current));
      capture.current?.focus({ preventScroll: true });
    }
  }

  async function moveTask(taskId: string, point: DeskPoint) {
    setError(null);
    try {
      const placement = await store.moveDeskSlip(taskId, point);
      setPlacements((current) => [
        ...current.filter((position) => position.taskId !== taskId),
        placement,
      ]);
    } catch {
      setError(labels.saveError);
    }
  }

  async function changeCaptureCategory(id: string) {
    setSaving(true);
    setError(null);
    try {
      await store.setCaptureCategoryId(id);
      setCaptureCategoryId(id);
    } catch {
      setError(labels.saveError);
    } finally {
      setSaving(false);
    }
  }

  function changeCategories(categories: Category[]) {
    setDesk(
      (current) =>
        current && {
          ...current,
          categories,
          retiredCategories: [
            ...current.retiredCategories,
            ...current.categories.filter(
              (previous) => !categories.some(({ id }) => id === previous.id),
            ),
          ],
        },
    );
    setCaptureCategoryId((current) => resolveCaptureCategoryId(categories, current));
  }

  function openView(nextView: WorkbenchView) {
    setArriving(null);
    setError(null);
    setEditingId(null);
    setView(nextView);
  }

  async function fileTask(taskId: string, action: Notice['action']) {
    if (saving || filing) return;
    const operation = action === 'complete' ? store.completeTask : store.deleteTask;
    const task = await changeTask(() => operation(taskId));
    if (!task) return;
    if (editingId === taskId) closeEditor();
    if (action === 'complete' && view === 'desk' && canAnimateDesk()) {
      setNotice(null);
      setFiling(task);
    } else {
      setNotice({ taskId, action });
    }
  }

  async function undo() {
    if (!notice) return;
    const operation = notice.action === 'complete' ? store.restoreTask : store.restoreDeletedTask;
    if (await changeTask(() => operation(notice.taskId))) setNotice(null);
  }

  async function restore(taskId: string) {
    if ((await changeTask(() => store.restoreTask(taskId))) && notice?.taskId === taskId) {
      setNotice(null);
    }
  }

  const activeTasks = useMemo(
    () => desk?.tasks.filter((task) => task.status === 'todo' && !task.deletedAt) ?? [],
    [desk?.tasks],
  );
  const completedTasks =
    desk?.tasks.filter((task) => task.status === 'done' && !task.deletedAt) ?? [];
  const completedToday = completedTasks.filter(
    (task) => task.completedOn === today && task.id !== filing?.id,
  ).length;
  const editing = activeTasks.find(({ id }) => id === editingId);
  const effectiveCategoryFilter = desk?.categories.some(({ id }) => id === categoryFilter)
    ? categoryFilter
    : null;
  const visibleTasks = useMemo(
    () =>
      activeTasks.filter((task) =>
        matchesDeskFilter(task, dateFilter, effectiveCategoryFilter, today),
      ),
    [activeTasks, dateFilter, effectiveCategoryFilter, today],
  );
  const slips = filing ? [...visibleTasks, filing] : visibleTasks;
  const received = notice?.action === 'complete';
  const placementByTask = useMemo(
    () => new Map(placements.map((position) => [position.taskId, position])),
    [placements],
  );
  const frontLayer = placements.reduce((layer, position) => Math.max(layer, position.layer), 0);
  const captureNotice =
    lastCapture && !matchesDeskFilter(lastCapture, dateFilter, effectiveCategoryFilter, today)
      ? lastCapture
      : null;
  const captureNoticeCategory = desk?.categories.find(({ id }) => id === captureNotice?.categoryId);

  function changeCategoryFilter(categoryId: string | null) {
    setCategoryFilter(categoryId);
    setLastCapture(null);
  }

  const receipt = notice && (
    <div className="workbench__receipt">
      <span role="status" className={received ? 'workbench__sr-only' : undefined}>
        {received ? labels.completed : labels.deleted}
      </span>
      <button type="button" disabled={saving || filing !== null} onClick={() => void undo()}>
        {labels.undo}
      </button>
    </div>
  );

  return (
    <section className="workbench" data-view={desk ? view : undefined}>
      {(!desk || view !== 'desk') && (
        <header className="workbench__bar">
          <div className="workbench__identity">
            <h1 className="shell__title">
              <span className="workbench__shell" aria-hidden="true" />
              <span
                className={
                  view === 'archive' || view === 'settings' ? 'workbench__sr-only' : undefined
                }
              >
                {copy.app.title}
              </span>
            </h1>
            <h2 ref={heading} tabIndex={-1}>
              {viewTitles[view]}
            </h2>
          </div>
          {desk && (
            <div className="workbench__actions">
              {view === 'natureHall' && (
                <button type="button" onClick={() => openView('museum')}>
                  {copy.museum.backToHalls}
                </button>
              )}
              <button type="button" onClick={() => openView('desk')}>
                {labels.backToDesk}
              </button>
              {view === 'archive' && <SettingsGear onClick={() => openView('settings')} />}
            </div>
          )}
        </header>
      )}
      {!desk && !error && <p role="status">{labels.loading}</p>}
      {(!desk || view !== 'desk') && error && <p role="alert">{error}</p>}
      {view === 'museum' && (
        <section className="museum-halls" aria-label={copy.museum.halls}>
          <ul className="museum-halls__doors">
            <li>
              <button type="button" onClick={() => openView('natureHall')}>
                {copy.museum.natureHall}
              </button>
            </li>
          </ul>
        </section>
      )}
      {view === 'natureHall' && (
        <section className="museum-halls" aria-labelledby="collection-index-title">
          <div>
            <h3 id="collection-index-title">{copy.museum.collectionIndex}</h3>
            <p>{copy.museum.emptyCollectionIndex}</p>
          </div>
        </section>
      )}
      {desk && view === 'settings' && (
        <CategorySettings store={store} categories={desk.categories} onChange={changeCategories} />
      )}
      {desk && view === 'archive' && (
        <WorkbenchArchive
          today={today}
          tasks={completedTasks}
          categories={[...desk.categories, ...desk.retiredCategories]}
          saving={saving}
          onRestore={(id) => void restore(id)}
        />
      )}

      {desk && view === 'desk' && (
        <>
          <header className="workbench__chrome">
            <div className="workbench__capture-row">
              <h1 className="shell__title">
                <span className="workbench__shell" aria-hidden="true" />
                {copy.app.title}
              </h1>
              <form className="workbench__capture" onSubmit={(event) => void captureTask(event)}>
                <div className="workbench__quick-title">
                  <span className="workbench-icon workbench-icon--pencil" aria-hidden="true" />
                  <input
                    ref={capture}
                    aria-label={labels.captureTitle}
                    placeholder={labels.capturePlaceholder}
                    value={title}
                    onChange={(event) => setTitle(event.currentTarget.value)}
                    disabled={!captureCategoryId}
                    required
                  />
                </div>
                <button type="submit" disabled={saving || !title.trim() || !captureCategoryId}>
                  {labels.capture}
                </button>
                <fieldset className="workbench__defaults" aria-label={labels.captureDefaults}>
                  <ChoiceField
                    label={labels.category}
                    value={captureCategoryId ?? ''}
                    options={desk.categories.map(({ id, name }) => ({ value: id, label: name }))}
                    disabled={saving || !captureCategoryId}
                    onChange={(id) => void changeCaptureCategory(id)}
                  />
                  <ChoiceField
                    label={labels.priority}
                    value={priority}
                    options={priorities.map((value) => ({
                      value,
                      label: labels.priorities[value],
                    }))}
                    onChange={setPriority}
                  />
                  <WeekPicker
                    label={labels.plannedWeek}
                    value={plannedWeek}
                    today={today}
                    onChange={setPreferredWeek}
                    compact
                    clearable
                  />
                  <DeadlineField
                    value={deadline}
                    today={today}
                    onChange={setDeadline}
                    compact
                    clearable
                  />
                </fieldset>
              </form>
              <SettingsGear onClick={() => openView('settings')} />
            </div>
            <div className="workbench__filters">
              <DeskDateFilter
                filter={dateFilter}
                today={today}
                onChange={(filter) => {
                  setDateFilter(filter);
                  setLastCapture(null);
                }}
              />
              <CategoryFilters
                categories={desk.categories}
                selected={effectiveCategoryFilter}
                onChange={changeCategoryFilter}
              />
              <span role="status" className="workbench__sr-only">
                {labels.visibleCount(visibleTasks.length)}
              </span>
              {visibleTasks.length === 0 && activeTasks.length > 0 && (
                <button
                  type="button"
                  className="show-all"
                  onClick={() => {
                    changeCategoryFilter(null);
                    setDateFilter({ basis: 'plan', range: 'all' });
                  }}
                >
                  {labels.showAll(activeTasks.length)}
                </button>
              )}
            </div>
          </header>
          {editing && (
            <TaskEditor
              key={editing.id}
              task={editing}
              error={error}
              today={today}
              categories={desk.categories}
              saving={saving}
              onSave={(fields) => {
                void changeTask(() => store.updateTask(editing.id, fields)).then((task) => {
                  if (task) closeEditor();
                });
              }}
              onCancel={closeEditor}
              onDelete={() => void fileTask(editing.id, 'delete')}
            />
          )}
          <div
            className="workbench__desk-frame"
            ref={deskFrame}
            role="region"
            aria-label={labels.deskSurface}
          >
            <div className="workbench__feedback">
              {!editing && error && <span role="alert">{error}</span>}
              {captureNotice && (
                <div role="status">
                  <span>{labels.capturedOutside(captureNotice.title)}</span>
                  {captureNoticeCategory && (
                    <span>
                      {labels.captureDestination(
                        captureNoticeCategory.name,
                        describeWeek(captureNotice.plannedWeekStart ?? ''),
                        captureNotice.dueOn ?? labels.noDate,
                      )}
                    </span>
                  )}
                </div>
              )}
              {!captureCategoryId && <span>{copy.settings.noCategories}</span>}
            </div>
            <div
              className="workbench__desk"
              style={
                {
                  width: layout.width,
                  height: layout.height,
                  '--desk-scale': layout.scale,
                  '--label-size': Math.max(12, 12 / layout.scale) + 'px',
                  '--filing-duration': `${filingMilliseconds}ms`,
                  '--arrival-duration': `${arrivalMilliseconds}ms`,
                } as CSSProperties
              }
            >
              <DeskDetails desk={layout} ambience={ambience} onEnter={() => openView('museum')} />
              <ArchiveTray
                desk={layout}
                count={completedToday}
                received={received && canAnimateDesk()}
                onOpen={() => openView('archive')}
              />
              {receipt && (
                <div
                  className="archive-tray__receipt"
                  style={{
                    right:
                      layout.width - layout.reservations.tray.left - layout.reservations.tray.width,
                    bottom: layout.height - layout.reservations.tray.top + 4,
                  }}
                >
                  {receipt}
                </div>
              )}
              <SlipStacks
                desk={layout}
                categories={desk.categories}
                tasks={filing ? [] : visibleTasks}
                positions={placementByTask}
                frontLayer={frontLayer}
                onRaise={moveTask}
              >
                {(fanned) => (
                  <ul className="workbench__tasks">
                    {slips.map((task, index) =>
                      fanned.has(task.id) ? null : (
                        <TaskSlip
                          desk={layout}
                          key={task.id}
                          task={task}
                          today={today}
                          category={desk.categories.find(({ id }) => id === task.categoryId)}
                          placement={
                            placementByTask.get(task.id) ?? {
                              taskId: task.id,
                              slot: index,
                              x: null,
                              y: null,
                              layer: 0,
                            }
                          }
                          frontLayer={frontLayer}
                          saving={saving || filing !== null}
                          filing={filing?.id === task.id}
                          arriving={arriving === task.id}
                          onOpen={(button) => {
                            editorOrigin.current = button;
                            setError(null);
                            setEditingId(task.id);
                          }}
                          onComplete={() => void fileTask(task.id, 'complete')}
                          onMove={(point) => moveTask(task.id, point)}
                        />
                      ),
                    )}
                  </ul>
                )}
              </SlipStacks>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
