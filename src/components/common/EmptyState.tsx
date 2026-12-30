import StatePanel from '@/components/common/StatePanel';

type Props = {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export default function EmptyState({ title, subtitle, actionLabel, onAction }: Props) {
  return <StatePanel variant="empty" title={title} message={subtitle} actionLabel={actionLabel} onAction={onAction} />;
}
