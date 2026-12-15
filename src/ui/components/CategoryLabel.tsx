import type { Category } from '../../domain/types';
import './category-label.css';

export function CategorySwatch({ colour }: Pick<Category, 'colour'>) {
  return (
    <span
      className="category-label__swatch"
      aria-hidden="true"
      style={{ backgroundColor: colour }}
    />
  );
}

export default function CategoryLabel({ category }: { category: Category }) {
  return (
    <span className="category-label">
      <CategorySwatch colour={category.colour} />
      {category.name}
    </span>
  );
}
