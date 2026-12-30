import StatePanel from '@/components/common/StatePanel';
import { getApiErrorMessage } from '@/services/apiClient';

type Props = {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  loading?: boolean;
  hideRetry?: boolean;
  compact?: boolean;
};

export default function ErrorState({
  compact = false, title = compact ? undefined : 'Chưa tải được dữ liệu', message,
  retryLabel = 'Thử lại', onRetry, loading = false, hideRetry = false,
}: Props) {
  return <StatePanel variant="error" title={title} message={message ? getApiErrorMessage(message) : undefined}
    onAction={hideRetry ? undefined : onRetry} actionLabel={retryLabel} compact={compact} loading={loading} retryAction />;
}
