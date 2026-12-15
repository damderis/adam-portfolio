import assert from 'node:assert/strict';
import { profiles } from '../src/data/skills.js';

export async function checkStageTools(page, container) {
  for (const label of ['GitHub', 'LinkedIn']) {
    const link = container.getByRole('link', { name: label, exact: true });
    assert.equal(await link.getAttribute('href'), profiles.find(p => p.label === label).href);
    assert.equal(await link.getAttribute('target'), '_blank');
    assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
  }
  const music = container.getByRole('button', { name: 'Music' });
  assert.equal(await music.getAttribute('aria-pressed'), 'false');
  await music.click();
  assert.equal(await music.getAttribute('aria-pressed'), 'true');
  await page.waitForFunction(() => window.__music.playing(), null, { timeout: 3000 });
  await music.click();
  assert.equal(await music.getAttribute('aria-pressed'), 'false');
}
