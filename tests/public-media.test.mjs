import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

function loadServices(apiFetch) {
  const modules = new Map();
  const api = {
    apiFetch,
    currentSessionGeneration: () => 0,
    toQuery: (params) => `?${new URLSearchParams(Object.entries(params).filter(([, v]) => v != null))}`,
  };
  function load(name) {
    if (name === 'apiClient') return api;
    if (name === 'expo-crypto') return {};
    if (!modules.has(name)) {
      const source = readFileSync(new URL(`../src/services/${name}.ts`, import.meta.url), 'utf8');
      const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
      const exports = {};
      runInNewContext(outputText, { exports, URL, require: (id) => load(id.replace(/^@\/services\//, '')) });
      modules.set(name, exports);
    }
    return modules.get(name);
  }
  return load;
}

const cover = 'https://cdn.example.test/club-cover.webp';
const logo = 'https://cdn.example.test/club-logo.png';
const banner = 'https://cdn.example.test/activity-cover.webp';
const club = { id: 15, code: 'FCLUB', name: 'F Club', category: 'TECHNOLOGY', logoUrl: logo, coverImageUrl: cover };
const activity = {
  id: 17, clubId: club.id, clubCode: club.code, title: 'Workshop', coverImageUrl: banner,
  startTime: '2026-12-28T01:00:00Z', endTime: '2026-12-28T04:00:00Z', status: 'UPCOMING',
};

test('public media accepts HTTPS URLs and falls back for invalid or missing values', () => {
  const { publicImageUrl } = loadServices()('publicMedia');
  assert.equal(publicImageUrl(` ${banner}?v=2 `), `${banner}?v=2`);
  for (const value of [null, undefined, '', 'not a URL', '/api/image', 'file:///image.png', 'http://example.test/a.jpg', 'https://u:p@example.test/a.jpg', 'https://']) {
    assert.equal(publicImageUrl(value), null);
  }
});

test('activity list, detail and recommendations use the activity cover from their responses', async () => {
  const load = loadServices(async (path) => {
    if (path.startsWith('/api/v2/activities/feed?')) return { items: [activity, { ...activity, id: 18, coverImageUrl: null }], page: 1, totalPages: 1, scopeVersion: 'v1' };
    if (path === '/api/v2/activities/17') return activity;
    if (path === '/api/v2/recommendations/activities?limit=6&scope=PERIOD')
      return { available: true, items: [{ rank: 1, activity }] };
    if (path === '/api/users/me') return { campusCode: 'HAN' };
    throw new Error(path);
  });
  const { fetchActivities, fetchActivityDetail } = load('activities');
  const { fetchRecoBase, fetchRecommendedIds, selectRecoEvents } = load('recommendation');
  const { events } = await fetchActivities();
  assert.equal(events[0].coverImageUrl, banner);
  assert.equal(events[1].coverImageUrl, null);
  assert.equal((await fetchActivityDetail('17')).coverImageUrl, banner);
  const [base, ranking] = await Promise.all([fetchRecoBase(), fetchRecommendedIds('activities')]);
  const recommended = selectRecoEvents(base.events.items, ranking, 'all');
  assert.equal(ranking.join(','), '17');
  assert.equal(recommended[0].coverImageUrl, banner);
});

test('club directory and detail preserve the logo and cover', async () => {
  const load = loadServices(async (path) => {
    if (path.startsWith('/api/clubs?')) return [club];
    if (path === '/api/clubs/categories') return [];
    if (path === '/api/clubs/15') return club;
    if (path.startsWith('/api/v2/activities/feed?')) return { items: [] };
    throw new Error(path);
  });
  const { fetchClubs, fetchClubDetail } = load('clubs');
  for (const result of [(await fetchClubs()).clubs[0], await fetchClubDetail('15')]) {
    assert.equal(result.logoUrl, logo);
    assert.equal(result.coverImageUrl, cover);
  }
});

test('club recommendations order visible directory clubs and preserve public media', async () => {
  for (const rankingAvailable of [true, false]) {
    let directoryReads = 0;
    const load = loadServices(async (path) => {
      if (path === '/api/clubs?active=true') {
        directoryReads++;
        return [club, { ...club, id: 99, name: 'A Club', logoUrl: null, coverImageUrl: null }];
      }
      if (path === '/api/v2/recommendations/clubs?limit=6&scope=PERIOD') {
        if (!rankingAvailable) throw new Error('offline');
        return { available: true, items: [12, 15].map((id, index) => ({
          rank: index + 1, club: { clubId: id },
        })) };
      }
      throw new Error(path);
    });
    const { fetchRecoClubs, fetchRecommendedIds, selectRecoClubsSection } = load('recommendation');
    const [directory, ranking] = await Promise.all([fetchRecoClubs(), fetchRecommendedIds('clubs')]);
    const { items } = selectRecoClubsSection(directory, ranking, {});
    assert.equal(Array.from(items, (item) => item.id).join(','), rankingAvailable ? '15,99' : '99,15');
    assert.equal(directoryReads, 1);
    assert.equal(items.find(item => item.id === '99').logoUrl, null);
    assert.equal(items.find(item => item.id === '15').logoUrl, logo);
    assert.equal(items.find(item => item.id === '15').coverImageUrl, cover);
  }
});

test('club applications and featured clubs use their existing API logos', async () => {
  const load = loadServices(async (path) => {
    if (path === '/api/clubs/me/memberships') return [
      { id: 1, clubId: 15, clubName: club.name, status: 'APPROVED', logoUrl: logo },
      { id: 2, clubId: 16, clubName: 'Pending', status: 'PENDING', logoUrl: logo },
    ];
    if (path.startsWith('/api/v2/activities/feed?')) return { items: [] };
    if (path.startsWith('/api/clubs?')) return [club, { ...club, id: 19 }];
    throw new Error(path);
  });
  const { clubs, applications, featured } = await load('myClubs').fetchMyClubs();
  assert.equal(clubs[0].logoUrl, logo);
  assert.equal(applications[0].logoUrl, logo);
  assert.equal(featured[0].id, '19');
  assert.equal(featured[0].logoUrl, logo);
});
