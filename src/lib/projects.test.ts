import test from 'node:test';
import assert from 'node:assert/strict';
import { projects } from './projects';

test('project catalog links to the specified public repositories', () => {
  assert.deepEqual(projects.map((project) => project.repo), ['TKlibcxx', 'TK-languague']);
  assert.equal(projects[0].url, 'https://github.com/r4351546-source/TKlibcxx');
  assert.equal(projects[1].url, 'https://github.com/r4351546-source/TK-languague');
});

test('every project has a route key and non-empty summary', () => {
  for (const project of projects) {
    assert.match(project.slug, /^[a-z0-9-]+$/);
    assert.ok(project.name.length > 0);
    assert.ok(project.summary.length > 0);
    assert.ok(project.description.length > 0);
  }
});
