import { useLayoutEffect, useRef } from 'react';
import type { Category } from '../../domain/types';
import { copy } from '../i18n/zh-CN';
import CategoryLabel from './CategoryLabel';

const labels = copy.workbench;

function reveal(button: HTMLElement) {
  button.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
}

export default function CategoryFilters({
  categories,
  selected,
  onChange,
}: {
  categories: Category[];
  selected: string | null;
  onChange: (id: string | null) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const container = strip.current;
    if (!container) return;
    function showSelection() {
      const button = container?.querySelector<HTMLElement>(
        'button:focus, button[aria-pressed=true]',
      );
      if (button) reveal(button);
    }
    showSelection();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(showSelection);
    observer.observe(container);
    return () => observer.disconnect();
  }, [selected, categories]);
  return (
    <div
      className="workbench__category-filters"
      role="group"
      ref={strip}
      onFocus={(event) => reveal(event.target)}
      aria-label={labels.categoryFilters}
    >
      <button
        type="button"
        aria-label={labels.allCategories}
        aria-pressed={selected === null}
        onClick={() => onChange(null)}
      >
        <span className="workbench-icon workbench-icon--tag" aria-hidden="true" />
        {labels.allCategoriesShort}
      </button>
      {categories.map((category) => (
        <button
          type="button"
          key={category.id}
          title={category.name}
          aria-pressed={selected === category.id}
          onClick={() => onChange(category.id)}
        >
          <CategoryLabel category={category} />
        </button>
      ))}
    </div>
  );
}
