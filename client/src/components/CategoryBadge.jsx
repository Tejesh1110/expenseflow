import { CategoryIcon } from '../utils/categoryIcons';

export function CategoryBadge({ category }) {
  if (!category) {
    return <span className="category-badge">Uncategorized</span>;
  }

  const color = category.color || '#6366f1';

  return (
    <span className="category-badge">
      <span
        className="category-badge-icon"
        style={{ backgroundColor: `${color}20`, color }}
      >
        <CategoryIcon name={category.icon} size={14} />
      </span>
      <span>{category.name}</span>
    </span>
  );
}
