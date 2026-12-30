import { randomUUID } from 'expo-crypto';
import { getDocumentAsync, type DocumentPickerAsset } from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FileText } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Card from '@/components/common/Card';
import CardTitle from '@/components/common/CardTitle';
import ErrorState from '@/components/common/ErrorState';
import DotPagination from '@/components/common/DotPagination';
import FilterChips from '@/components/common/FilterChips';
import { useApiState } from '@/hooks/useApiState';
import { apiFetch, getApiErrorMessage } from '@/services/apiClient';
import { CONTRIBUTION_STATUS_LABEL, fetchApprovedClubs, fetchContributions } from '@/services/profile';
import { openResource } from '@/services/protectedFiles';

type Attributes = { tier: string; role: string; scale: string; result: string; pillarWeights: { pillar: string; weight: number }[] };
type Contribution = {
  id: string; title: string; status: string; version: string; sourceType: string; semesterId: string; userId: number;
  message: string; evidenceRefs: string[]; referringClubId?: number; clubReviewStatus?: string; ctsvSubmissionStatus?: string;
  proposedAttributes: Attributes;
};
const pillarChoices = [['Academic', 'Học thuật'], ['Research', 'Nghiên cứu'], ['Global', 'Hội nhập quốc tế'], ['CultureSports', 'Văn hóa & thể thao'], ['Community', 'Cộng đồng'], ['Entrepreneurship', 'Khởi nghiệp'], ['RealWorldWork', 'Kinh nghiệm làm việc']];
const choices = {
  tier: [
    ['T1', 'Tối đa 2 giờ · 10 điểm nền'],
    ['T2', 'Khoảng nửa ngày · 25 điểm nền'],
    ['T3', '8–30 giờ · 60 điểm nền'],
    ['T4', '30–100 giờ · 150 điểm nền'],
    ['T5', 'Dự án cả học kỳ · 400 điểm nền'],
  ],
  role: [['Participant', 'Tham gia'], ['Contributor', 'Đóng góp'], ['Product', 'Tạo sản phẩm'], ['Organizer', 'Tổ chức'], ['Leader', 'Dẫn dắt']],
  scale: [['Club', 'CLB'], ['Campus', 'Cơ sở'], ['FptEducation', 'FPT Education'], ['National', 'Quốc gia'], ['International', 'Quốc tế']],
  result: [['None', 'Tham gia'], ['Finalist', 'Chung kết'], ['Prize', 'Đạt giải'], ['RealWorldOutput', 'Có sản phẩm']],
};
const labels = { tier: 'Mức đóng góp đề xuất', role: 'Vai trò', scale: 'Quy mô', result: 'Kết quả' };
const initialAttributes: Attributes = { tier: 'T1', role: 'Participant', scale: 'National', result: 'None', pillarWeights: [{ pillar: 'Academic', weight: 1 }] };
const mimeTypes = ['application/pdf', 'image/png', 'image/jpeg'];
const base = '/api/contributions';

export default function ExperienceScreen() {
  const router = useRouter();
  const { id, view } = useLocalSearchParams<{ id?: string; view?: string }>();
  const insets = useSafeAreaInsets();
  if (!id && view !== 'new') return <ExperienceList />;
  return <ExperienceEditor id={id} onBack={() => router.replace('/experience')} top={insets.top} bottom={insets.bottom} />;
}

const experienceFilters = [{ key: 'all', label: 'Tất cả' },
  { key: 'SUBMITTED', label: 'Chờ xét duyệt' }, { key: 'APPROVED', label: 'Đã ghi nhận' },
  { key: 'REVISION_REQUESTED', label: 'Cần bổ sung' }, { key: 'REJECTED', label: 'Không thông qua' },
  { key: 'REVOKED', label: 'Đã thu hồi' }];

function ExperienceList() {
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const { data, loading, error, retry } = useApiState(async () => {
    const rows = [];
    for (let index = 1; index <= 1000; index++) {
      const response = await fetchContributions({ page: index, pageSize: 100, status: filter === 'all' ? null : filter });
      rows.push(...response.items.filter((item) => !item.legacy && ['EXTERNAL', 'REAL_WORLD'].includes(item.sourceType ?? '')));
      if (!response.hasMore) return rows;
    }
    throw new Error('Danh sách trải nghiệm vượt giới hạn tải.');
  }, [filter]);
  const count = Math.ceil((data?.length ?? 0) / 6);
  const current = Math.max(1, Math.min(count, page));
  return <ScrollView style={styles.page} contentContainerStyle={{ paddingTop: inset.top + 12, paddingBottom: inset.bottom + 28 }}>
    <Pressable style={styles.back} onPress={() => router.canGoBack() ? router.back() : router.replace('/profile')}>
      <Text style={styles.link}>← Hồ sơ</Text>
    </Pressable>
    <Card>
      <CardTitle icon={FileText} title="Trải nghiệm cá nhân" />
      <Text style={styles.listInfo}>Khai báo cuộc thi, chứng chỉ hoặc trải nghiệm thực hiện bên ngoài ClubHub.</Text>
      <Pressable accessibilityRole="button" style={styles.back} onPress={() => router.push({ pathname: '/experience', params: { view: 'new' } })}>
        <Text style={styles.link}>Tạo trải nghiệm tự khai</Text>
      </Pressable>
    </Card>
    <FilterChips filters={experienceFilters} selected={filter} onSelect={(value) => { setFilter(value); setPage(1); }} />
    {loading ? <ActivityIndicator color="#B43813" /> : error ? <ErrorState title="Chưa tải được trải nghiệm cá nhân" message={error} onRetry={retry} /> : <>
      {!data?.length && <Card><Text style={styles.listInfo}>Chưa có hồ sơ tự khai phù hợp.</Text></Card>}
      {data?.slice((current - 1) * 6, current * 6).map((item) => <Card key={item.id}>
        <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/experience', params: { id: item.id } })}>
          <Text style={styles.link}>{item.title}</Text>
          <Text style={styles.listInfo}>{[item.date, CONTRIBUTION_STATUS_LABEL[item.status ?? '']].filter(Boolean).join(' · ')}</Text>
          {item.rawPoints != null && <Text style={styles.listInfo}>{item.rawPoints} điểm</Text>}
        </Pressable>
      </Card>)}
      <DotPagination page={current} count={count} onChange={setPage} />
    </>}
  </ScrollView>;
}

function ExperienceEditor({ id, onBack, top, bottom }: { id?: string; onBack: () => void; top: number; bottom: number }) {
  const router = useRouter();
  const { data, loading, error, retry } = useApiState(async () => {
    if (id) {
      const detail = await apiFetch<{ contribution: Contribution }>(`${base}/${encodeURIComponent(id)}`);
      return { record: detail.contribution, semesterId: detail.contribution.semesterId, clubs: [] };
    }
    const [summary, clubs] = await Promise.all([
      apiFetch<{ semesterId: string | null }>('/api/users/me/experience-summary?scope=PERIOD'),
      fetchApprovedClubs(),
    ]);
    if (!summary.semesterId) throw new Error('Chưa có học kỳ đang hoạt động.');
    return { record: null, semesterId: summary.semesterId, clubs };
  }, [id]);
  return <ScrollView keyboardShouldPersistTaps="handled" style={styles.page} contentContainerStyle={{ paddingTop: top + 12, paddingBottom: bottom + 24 }}>
    <Pressable style={styles.back} onPress={onBack}><Text style={styles.link}>← Trải nghiệm cá nhân</Text></Pressable>
    {loading ? <ActivityIndicator color="#F97316" /> : error ? <ErrorState title="Chưa tải được hồ sơ trải nghiệm" message={error} onRetry={retry} /> : data && <ExperienceForm key={data.record?.version || data.semesterId} {...data} onSaved={(row) => {
      if (id) retry();
      else router.replace({ pathname: '/experience', params: { id: row.id } });
    }} />}
  </ScrollView>;
}

function ExperienceForm({ record, semesterId, clubs, onSaved }: {
  record: Contribution | null; semesterId: string; clubs: { id: string; name: string }[]; onSaved: (row: Contribution) => void;
}) {
  const [title, setTitle] = useState(record?.title || '');
  const [org, setOrg] = useState('');
  const [date, setDate] = useState('');
  const [description, setDescription] = useState(record?.message || '');
  const [attrs, setAttrs] = useState(record?.proposedAttributes || initialAttributes);
  const [referringClub, setReferringClub] = useState('');
  const [savedFiles, setSavedFiles] = useState(record?.evidenceRefs ?? []);
  const [files, setFiles] = useState<{ asset: DocumentPickerAsset; key: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const uploads = useRef(new Map<string, string>());
  const request = useRef<{ fingerprint: string; key: string } | null>(null);
  const editable = !record || (['EXTERNAL', 'REAL_WORLD'].includes(record.sourceType) && ['SUBMITTED', 'REVISION_REQUESTED'].includes(record.status));
  const pick = async () => {
    try {
      const result = await getDocumentAsync({ type: mimeTypes, multiple: true, copyToCacheDirectory: true });
      if (result.canceled) return;
      if (result.assets.some((file) => !mimeTypes.includes(file.mimeType || '') || (file.size ?? 0) > 10 * 1024 * 1024)) throw new Error('Chọn PDF, PNG hoặc JPEG, tối đa 10 MB mỗi tệp.');
      if (savedFiles.length + files.length + result.assets.length > 10) throw new Error('Mỗi hồ sơ nhận tối đa 10 minh chứng.');
      setFiles((previous) => [...previous, ...result.assets.map((asset) => ({ asset, key: randomUUID() }))]);
      setError('');
    } catch (issue) { setError(getApiErrorMessage(issue)); }
  };
  const submit = async () => {
    if (lock.current || !editable) return;
    const occurredAt = `${date.trim()}T00:00:00+07:00`;
    const stamp = Date.parse(occurredAt);
    if (!description.trim() || (!record && (!title.trim() || !org.trim() || !Number.isFinite(stamp) || stamp > Date.now() || new Date(stamp + 25200000).toISOString().slice(0, 10) !== date.trim()))) {
      setError('Nhập đầy đủ tên, đơn vị, ngày đã diễn ra (YYYY-MM-DD) và mô tả trải nghiệm.');
      return;
    }
    if (!savedFiles.length && !files.length) { setError('Cần ít nhất một minh chứng.'); return; }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const evidenceRefs = [...savedFiles];
      for (const { asset, key } of files) {
        let evidenceId = uploads.current.get(key);
        if (!evidenceId) {
          const form = new FormData();
          form.append('file', asset.file ?? ({ uri: asset.uri, name: asset.name, type: asset.mimeType } as unknown as Blob));
          const receipt = await apiFetch<{ evidenceId: string }>(`${base}/evidence`, { method: 'POST', body: form, headers: { 'Idempotency-Key': key } });
          if (!receipt.evidenceId) throw new Error('Chưa xác nhận được tệp đã tải lên.');
          evidenceId = receipt.evidenceId;
          uploads.current.set(key, evidenceId);
        }
        evidenceRefs.push(evidenceId);
      }
      const message = description.trim();
      const body = record ? { expectedVersion: record.version, proposedAttributes: attrs, message, evidenceRefs } : {
        title: title.trim(), category: attrs.pillarWeights[0].pillar, organizationSource: org.trim(), isOutsideClub: true,
        clubId: null, ...(referringClub ? { referringClubId: Number(referringClub) } : {}), evidenceUrl: '',
        evidenceDescription: message, roleProposed: attrs.role, startDate: date.trim(), endDate: date.trim(),
        semesterId, occurredAt, proposedAttributes: attrs, evidenceRefs,
      };
      const path = record ? `${base}/${encodeURIComponent(record.id)}` : '/api/v1/declarations/';
      const fingerprint = JSON.stringify([path, body]);
      if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, key: randomUUID() };
      const result = await apiFetch<Contribution>(path, { method: record ? 'PATCH' : 'POST', body, headers: { 'Idempotency-Key': request.current.key } });
      if (!result?.id || result.status !== 'SUBMITTED') throw new Error('Chưa xác nhận được hồ sơ đã gửi.');
      Alert.alert('Đã gửi hồ sơ', referringClub || record?.referringClubId ? 'Hồ sơ đang chờ CLB kiểm tra và chuyển CTSV.' : 'Hồ sơ đang chờ CTSV xét duyệt.');
      onSaved(result);
    } catch (issue) { setError(getApiErrorMessage(issue)); }
    finally { lock.current = false; setBusy(false); }
  };
  return <Card>
    <CardTitle icon={FileText} title={record?.title || 'Tạo trải nghiệm tự khai'} />
    <Text style={styles.copy}>Học kỳ {semesterId}{record ? ` · ${CONTRIBUTION_STATUS_LABEL[record.status] || record.status}` : ''}</Text>
    {record?.referringClubId && <Text style={styles.copy}>CLB #{record.referringClubId} · {record.clubReviewStatus === 'PENDING' ? 'Chờ CLB kiểm tra' : 'Đã chuyển tiếp hoặc đã có kết quả'} · {CONTRIBUTION_STATUS_LABEL[record.ctsvSubmissionStatus || ''] || record.ctsvSubmissionStatus || 'Chưa gửi CTSV'}</Text>}
    {!record && <>
      <Field label="Tên trải nghiệm" value={title} change={setTitle} maxLength={200} />
      <Field label="Đơn vị tổ chức" value={org} change={setOrg} maxLength={200} />
      <Field label="Ngày diễn ra (YYYY-MM-DD)" value={date} change={setDate} maxLength={10} />
      <Options label="Lĩnh vực" value={attrs.pillarWeights[0].pillar} values={pillarChoices} select={(pillar) => setAttrs({ ...attrs, pillarWeights: [{ pillar, weight: 1 }] })} />
      <Options label="Gửi hồ sơ" value={referringClub} values={[[ '', 'Gửi trực tiếp CTSV' ], ...clubs.map((club) => [club.id, `Qua ${club.name}`])]} select={setReferringClub} />
    </>}
    {editable ? <>
      <Field label="Mô tả kết quả và minh chứng" value={description} change={setDescription} maxLength={1800} multiline />
      {(Object.keys(choices) as (keyof typeof choices)[]).map((key) => <Options key={key} label={labels[key]} value={attrs[key]} values={choices[key]} select={(value) => setAttrs({ ...attrs, [key]: value })} />)}
    </> : <Text style={styles.copy}>{description}</Text>}
    {savedFiles.map((id, index) => <View key={id} style={styles.fileRow}>
      <Pressable onPress={() => void openResource(`${base}/evidence/${encodeURIComponent(id)}/download`, `Minh-chung-${index + 1}`).catch((e) => setError(getApiErrorMessage(e)))}><Text style={styles.link}>Mở minh chứng {index + 1}</Text></Pressable>
      {editable && <Pressable disabled={busy} onPress={() => setSavedFiles(savedFiles.filter((value) => value !== id))}><Text style={styles.link}>Bỏ</Text></Pressable>}
    </View>)}
    {files.map(({ asset, key }) => <View key={key} style={styles.fileRow}><Text style={styles.fileName}>{asset.name}</Text><Pressable disabled={busy} onPress={() => setFiles(files.filter((item) => item.key !== key))}><Text style={styles.link}>Bỏ</Text></Pressable></View>)}
    {error ? <ErrorState compact message={error} /> : null}
    {editable && <>
      <Pressable disabled={busy} onPress={() => void pick()}><Text style={styles.link}>+ Chọn minh chứng PDF hoặc ảnh</Text></Pressable>
      <Pressable disabled={busy} style={[styles.submit, busy && { opacity: 0.5 }]} onPress={() => void submit()}><Text style={styles.submitText}>{busy ? 'Đang gửi…' : record ? 'Lưu và gửi lại' : 'Gửi xét duyệt'}</Text></Pressable>
    </>}
  </Card>;
}

function Field({ label, value, change, maxLength, multiline }: { label: string; value: string; change: (s: string) => void; maxLength: number; multiline?: boolean }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={change} style={styles.input} maxLength={maxLength} multiline={multiline} /></View>;
}

function Options({ label, value, values, select }: { label: string; value: string; values: string[][]; select: (s: string) => void }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><View style={styles.options}>
    {values.map(([id, name]) => <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: value === id }} onPress={() => select(id)} style={[styles.option, value === id && styles.active]}><Text style={styles.label}>{name}</Text></Pressable>)}
  </View></View>;
}

const styles = StyleSheet.create({
  listInfo: { color: '#465B74', fontSize: 14, lineHeight: 20, marginTop: 6 },
  page: { flex: 1, backgroundColor: '#F4F5FA' }, back: { marginHorizontal: 16 },
  copy: { marginTop: 8, color: '#4B5563', lineHeight: 20 }, link: { paddingVertical: 10, color: '#C2410C', fontWeight: '700' },
  field: { gap: 6, marginTop: 12 }, label: { fontWeight: '600', color: '#374151' },
  input: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, padding: 10, minHeight: 44, color: '#111827' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, option: { padding: 9, borderRadius: 10, backgroundColor: '#F3F4F6' }, active: { backgroundColor: '#FFEDD5' },
  fileRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, fileName: { flex: 1, color: '#111827' },
  error: { color: '#B91C1C', marginTop: 10 }, submit: { backgroundColor: '#C2410C', borderRadius: 10, minHeight: 44, alignItems: 'center', justifyContent: 'center' }, submitText: { color: '#FFFFFF', fontWeight: '800' },
});
