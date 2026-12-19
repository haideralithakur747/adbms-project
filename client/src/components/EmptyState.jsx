import { SearchX } from 'lucide-react';

export default function EmptyState({ title = 'Nothing here yet', message = 'Try adjusting your search or add your first record.' }) {
  return <div className="empty-state"><div><SearchX size={21} /></div><strong>{title}</strong><p>{message}</p></div>;
}
