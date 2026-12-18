import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Regression for the live-host failure "cannot get property sidebarRightTabs without inject":
// the factory must declare the slots service and obtain sidebarRightTabs via ctx.inject,
// never by direct ctx property access.
const clientSource = readFileSync(new URL('../client.js', import.meta.url), 'utf8');

test('client factory declares the slots inject and obtains sidebarRightTabs via ctx.inject', () => {
  assert.ok(clientSource.includes("inject: ['slots']"), 'factory must declare inject: [slots]');
  assert.ok(clientSource.includes("ctx.inject(['sidebarRightTabs']"), 'tab registry must come from ctx.inject');
  assert.ok(!clientSource.includes('ctx.sidebarRightTabs.'), 'no direct ctx.sidebarRightTabs access');
});

test('manifest loads the slots provider package for the declared slots service', () => {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const clientInject = manifest.dsh.client.inject;
  assert.ok(
    clientInject.includes('@deepseek-ai/dsh-client-ui-slots'),
    'dsh.client.inject must include the ui-slots package that provides the slots service',
  );
});
