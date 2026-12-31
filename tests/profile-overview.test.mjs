import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

function loadProfile(apiFetch) {
  const cache = new Map();
  function load(name) {
    if (name === 'apiClient') return {
      apiFetch,
      toQuery: (values) => `?${new URLSearchParams(Object.entries(values).filter(([, value]) => value != null))}`,
    };
    if (name === 'campus') return { campusInfo: () => ({ university: 'FPTU', name: 'Hồ Chí Minh', display: 'HCM' }) };
    if (name === 'uiDerive') return { initialsOf: () => 'CU' };
    if (name === 'profile-media') return { isVersionConflict: () => false };
    if (name === 'expo-crypto') return { randomUUID: () => 'test-request-key' };
    if (cache.has(name)) return cache.get(name);
    const source = readFileSync(new URL(`../src/services/${name}.ts`, import.meta.url), 'utf8');
    const { outputText } = ts.transpileModule(source, { compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    } });
    const exports = {};
    runInNewContext(outputText, { exports, URL, URLSearchParams, require: (id) => load(id.replace(/^@\/services\//, '')) });
    cache.set(name, exports);
    return exports;
  }
  return load;
}

const axes = ['Academic', 'Research', 'Global', 'CultureSports', 'Community', 'Entrepreneurship'];
const radar = {
  studentId: 101, isAuthoritative: true, eri: 32.25, d: 32, j: .75, m: 1.15,
  profileTitle: 'Thế mạnh Community', semesterCode: 'FALL2026',
  radarAxes: axes.map((pillar) => ({ pillar, saturatedScore: 50 })),
};

test('Profile overview matches Web meanings and counts distinct verified activities across pages', async () => {
  const requests = [];
  const load = loadProfile(async (path) => {
    requests.push(path);
    if (path === '/api/users/me') return { id: 101, fullName: 'Cường', username: 'cuong', campusCode: 'HCM' };
    if (path === '/api/users/me/profile') return null;
    if (path.startsWith('/api/v1/declarations/me/radar')) return radar;
    if (path === '/api/clubs/me/memberships') return [
      { clubId: 1, clubName: 'Club 1', status: 'APPROVED' },
      { clubId: 2, clubName: 'Club 2', status: 'APPROVED' },
      { clubId: 3, clubName: 'Pending Club', status: 'PENDING' },
    ];
    if (path.startsWith('/api/users/me/activity-history?')) {
      const query = new URL(path, 'https://test').searchParams;
      assert.equal(query.get('verificationStatus'), 'VERIFIED');
      assert.equal(query.get('pageSize'), '100');
      const page = Number(query.get('page'));
      return { page, totalPages: 2, items: page === 1 ? [
        { activityId: 11, verificationStatus: 'VERIFIED' },
        { activityId: 11, verificationStatus: 'VERIFIED' },
        { activityId: 12, verificationStatus: 'PENDING' },
      ] : [
        { activityId: 11, verificationStatus: 'VERIFIED' },
        { activityId: 13, verificationStatus: 'VERIFIED' },
      ] };
    }
    throw new Error(`Unexpected source ${path}`);
  });
  const feed = await load('profile').fetchProfile();
  assert.deepEqual(JSON.parse(JSON.stringify(feed.stats.map(({ label, value }) => [label, value]))), [
    ['Chỉ số trải nghiệm (ERI)', '32,25'],
    ['Danh hiệu', 'Thế mạnh Cộng đồng'],
    ['CLB đã tham gia', '2'],
    ['Hoạt động đã tham gia', '2'],
  ]);
  assert.equal(requests.some((path) => path.includes('experience-summary')), false);
  assert.equal(requests.filter((path) => path.includes('activity-history')).length, 2);
});

test('An unavailable history never becomes a partial total or a fabricated zero', async () => {
  let page = 0;
  const load = loadProfile(async () => {
    if (++page === 1) return { page: 1, totalPages: 2, items: [{ activityId: 11, verificationStatus: 'VERIFIED' }] };
    throw new Error('offline');
  });
  assert.equal(await load('profile-activity-stats').fetchProfileActivityCount(), null);
  const stats = load('profile-overview').buildProfileOverviewStats({ radar: null, clubCount: null, activityCount: null });
  assert.deepEqual(Array.from(stats, ({ value }) => value), ['—', '—', '—', '—']);
});

test('A verified empty history is zero and malformed pagination is unavailable', async () => {
  assert.equal(await loadProfile(async () => ({ page: 1, totalPages: 0, items: [] }))('profile-activity-stats').fetchProfileActivityCount(), 0);
  for (const response of [null, { page: 1, totalPages: 1, items: null }, { page: 2, totalPages: 2, items: [] }, { page: 1, totalPages: 1001, items: [] }]) {
    assert.equal(await loadProfile(async () => response)('profile-activity-stats').fetchProfileActivityCount(), null);
  }
});

test('Zero and missing values remain distinct; all six system titles are localized', () => {
  const build = loadProfile()('profile-overview').buildProfileOverviewStats;
  for (const [pillar, label] of Object.entries({ Academic: 'Học tập', Research: 'Nghiên cứu', Global: 'Quốc tế', CultureSports: 'Thể thao & văn hóa', Community: 'Cộng đồng', Entrepreneurship: 'Khởi nghiệp' })) {
    const stats = build({ radar: { ...radar, eri: 0, profileTitle: `Thế mạnh ${pillar}` }, clubCount: 0, activityCount: 0 });
    assert.deepEqual(Array.from(stats, ({ value }) => value), ['0', `Thế mạnh ${label}`, '0', '0']);
  }
});

test('Other system titles are trimmed without inventing a strength prefix', () => {
  const build = loadProfile()('profile-overview').buildProfileOverviewStats;
  for (const title of ['Academic', 'Community', '  Tiên phong  ']) {
    const stats = build({ radar: { ...radar, profileTitle: title }, clubCount: 0, activityCount: 0 });
    assert.equal(stats[1].value, title.trim());
  }
});
