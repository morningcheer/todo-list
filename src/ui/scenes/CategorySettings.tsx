import { useEffect, useId, useLayoutEffect, useRef, useState, type SubmitEvent } from 'react';
import type { Category } from '../../domain/types';
import {
  CategoryInUseError,
  CategoryLimitError,
  LastCategoryError,
  maxCategoryCount,
  type CategoryInput,
  type WorkbenchStore,
} from '../../game/workbench';
import CategoryLabel from '../components/CategoryLabel';
import { copy } from '../i18n/zh-CN';
import './category-settings.css';

const labels = copy.settings;

type CategoryFormProps = {
  category?: Category;
  saving: boolean;
  removalDisabled?: boolean;
  removalReason?: string;
  onSave: (input: CategoryInput) => Promise<boolean>;
  onRemove?: () => void;
};

function CategoryForm({
  category,
  saving,
  removalDisabled,
  removalReason,
  onSave,
  onRemove,
}: CategoryFormProps) {
  const [editing, setEditing] = useState(!category);
  const reasonId = useId();
  const nameField = useRef<HTMLInputElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(editing);
  useLayoutEffect(() => {
    if (editing === wasEditing.current) return;
    wasEditing.current = editing;
    (editing ? nameField : editButton).current?.focus();
  }, [editing]);
  const [name, setName] = useState(category?.name ?? '');
  const [colour, setColour] = useState(category?.colour ?? '#a8cb9b');

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !name.trim()) return;
    if (await onSave({ name, colour })) {
      setName(category ? name.trim() : '');
      if (category) setEditing(false);
    }
  }

  return (
    <form onSubmit={(event) => void save(event)}>
      <fieldset className="category-settings__form" disabled={saving}>
        <legend className="workbench__sr-only">{category?.name ?? labels.add}</legend>
        {!editing && category && <CategoryLabel category={category} />}
        {!editing && (
          <button
            type="button"
            ref={editButton}
            aria-label={labels.edit}
            title={labels.edit}
            onClick={() => setEditing(true)}
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path d="M4 16 16 4q4-3 5 4L9 20l-6 1Z M14 6l4 4" />
            </svg>
          </button>
        )}
        {editing && (
          <>
            <label>
              {labels.name}
              <input
                ref={nameField}
                value={name}
                onChange={(event) => setName(event.currentTarget.value)}
                required
              />
            </label>
            <label>
              {labels.colour}
              <input
                type="color"
                value={colour}
                onChange={(event) => setColour(event.currentTarget.value)}
              />
            </label>
            <button type="submit" disabled={!name.trim()}>
              {category ? copy.workbench.save : labels.add}
            </button>
            {category && (
              <button
                type="button"
                onClick={() => {
                  setName(category.name);
                  setColour(category.colour);
                  setEditing(false);
                }}
              >
                {copy.workbench.cancel}
              </button>
            )}
          </>
        )}
        {onRemove && (
          <button
            type="button"
            disabled={removalDisabled}
            aria-label={copy.workbench.delete}
            title={removalReason ?? copy.workbench.delete}
            aria-describedby={removalReason ? reasonId : undefined}
            className="action-danger"
            onClick={onRemove}
          >
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" />
            </svg>
          </button>
        )}
        {removalReason && (
          <p className="category-settings__reason" id={reasonId}>
            {removalReason}
          </p>
        )}
      </fieldset>
    </form>
  );
}

type CategorySettingsProps = {
  categories: Category[];
  store: WorkbenchStore;
  onChange: (categories: Category[]) => void;
};

export default function CategorySettings({ categories, store, onChange }: CategorySettingsProps) {
  const atLimit = categories.length >= maxCategoryCount;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categoryUsage, setCategoryUsage] = useState<ReadonlySet<string> | null>(null);
  const [usageRevision, setUsageRevision] = useState(0);

  useEffect(() => {
    let active = true;
    async function refreshUsage() {
      try {
        const ids = await store.getCategoryUsage();
        if (!active) return;
        setCategoryUsage(ids);
      } catch {
        if (!active) return;
        setCategoryUsage(null);
        setError(copy.workbench.loadError);
      }
    }
    void refreshUsage();
    return () => {
      active = false;
    };
  }, [store, usageRevision]);

  async function change(persist: () => Promise<Category[]>, name?: string): Promise<boolean> {
    setSaving(true);
    setError(null);
    try {
      onChange(await persist());
      return true;
    } catch (failure) {
      if (name && failure instanceof CategoryInUseError) {
        setCategoryUsage(null);
        setUsageRevision((current) => current + 1);
      }
      if (failure instanceof CategoryLimitError) {
        onChange(await store.listCategories().catch(() => categories));
        setError(labels.categoryLimit(maxCategoryCount));
      } else if (failure instanceof LastCategoryError) {
        onChange(await store.listCategories().catch(() => categories));
        setError(labels.lastCategory);
      } else {
        setError(
          name && failure instanceof CategoryInUseError
            ? labels.categoryInUse(name)
            : copy.workbench.saveError,
        );
      }
      return false;
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="category-settings">
      <h3>
        {labels.categories} <span>{labels.capacity(categories.length, maxCategoryCount)}</span>
      </h3>
      {error && <p role="alert">{error}</p>}
      {atLimit && <p>{labels.categoryLimit(maxCategoryCount)}</p>}
      {categories.map((category) => (
        <CategoryForm
          key={category.id}
          category={category}
          saving={saving}
          removalDisabled={
            categories.length === 1 || categoryUsage === null || categoryUsage.has(category.id)
          }
          removalReason={
            categories.length === 1
              ? labels.lastCategory
              : categoryUsage?.has(category.id)
                ? labels.categoryInUse(category.name)
                : undefined
          }
          onSave={(input) =>
            change(async () => {
              const updated = await store.updateCategory(category.id, input);
              return categories.map((existing) =>
                existing.id === updated.id ? updated : existing,
              );
            })
          }
          onRemove={() =>
            void change(async () => {
              await store.deleteCategory(category.id);
              return categories.filter(({ id }) => id !== category.id);
            }, category.name)
          }
        />
      ))}
      <CategoryForm
        saving={saving || atLimit}
        onSave={(input) => change(async () => [...categories, await store.createCategory(input)])}
      />
    </section>
  );
}
