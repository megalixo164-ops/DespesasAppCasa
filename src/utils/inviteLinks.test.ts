import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMailtoShareUrl,
  buildWhatsAppShareUrl,
  buildWorkspaceInviteUrl,
  parseInviteFromSearch,
} from './inviteLinks';

test('buildWorkspaceInviteUrl and parseInviteFromSearch round-trip invite link parameters', () => {
  const link = buildWorkspaceInviteUrl('https://casaemdia.app/?autostart=1', {
    workspaceId: 'ws_nossa_casa',
    workspaceName: 'Nossa Casa',
    invitedByName: 'Leandro Guterres',
    inviteId: 'inv_12345',
    invitedEmail: 'mariana@gmail.com',
  });

  assert.equal(link.includes('autostart=1'), false);
  const urlObj = new URL(link);
  const parsed = parseInviteFromSearch(urlObj.search);

  assert.ok(parsed);
  assert.equal(parsed.workspaceId, 'ws_nossa_casa');
  assert.equal(parsed.workspaceName, 'Nossa Casa');
  assert.equal(parsed.invitedByName, 'Leandro Guterres');
  assert.equal(parsed.inviteId, 'inv_12345');
  assert.equal(parsed.invitedEmail, 'mariana@gmail.com');
});

test('parseInviteFromSearch rejects invalid workspace IDs', () => {
  const invalid = parseInviteFromSearch('?ws=invalid$id!&group=Teste');
  assert.equal(invalid, null);
});

test('buildWhatsAppShareUrl and buildMailtoShareUrl encode group name and link properly', () => {
  const inviteUrl = 'https://casaemdia.app/?ws=ws_1&group=Casa+Principal';
  const waUrl = buildWhatsAppShareUrl(inviteUrl, 'Casa Principal', 'Leandro');
  assert.equal(waUrl.startsWith('https://wa.me/?text='), true);
  assert.equal(decodeURIComponent(waUrl).includes('Casa Principal'), true);

  const mailUrl = buildMailtoShareUrl('amigo@gmail.com', inviteUrl, 'Casa Principal', 'Leandro');
  assert.equal(mailUrl.startsWith('mailto:amigo%40gmail.com?subject='), true);
  assert.equal(decodeURIComponent(mailUrl).includes(inviteUrl), true);
});
