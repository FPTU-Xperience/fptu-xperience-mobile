import { createContext, useContext, useState, type ReactNode } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import StatePanel from '@/components/common/StatePanel';
import { getApiErrorMessage } from '@/services/apiClient';

const ErrorNoticeContext = createContext<((title: string, issue: unknown) => void) | null>(null);

export function ErrorNoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);
  const close = () => setNotice(null);
  return (
    <ErrorNoticeContext.Provider value={(title, issue) => setNotice({ title, message: getApiErrorMessage(issue) })}>
      {children}
      {notice && (
        <Modal visible transparent animationType="fade" onRequestClose={close}>
          <View style={styles.backdrop} accessibilityViewIsModal>
            <StatePanel variant="error" title={notice.title} message={notice.message} actionLabel="Đóng" onAction={close} />
          </View>
        </Modal>
      )}
    </ErrorNoticeContext.Provider>
  );
}

export function useErrorNotice() {
  const show = useContext(ErrorNoticeContext);
  if (!show) throw new Error('ErrorNoticeProvider is missing.');
  return show;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: 'rgba(15,23,42,0.45)' },
});
