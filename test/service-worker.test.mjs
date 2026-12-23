import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = process.cwd();

test('stale-while-revalidate keeps the service worker alive until the refreshed response is cached', async () => {
  const source = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
  const listeners = {};
  const lifetimePromises = [];
  let cacheWriteFinished = false;
  const cachedResponse = { source: 'cached' };
  const networkResponse = {
    status: 200,
    type: 'basic',
    clone() { return { source: 'fresh' }; }
  };
  const cache = {
    async put() {
      await new Promise((resolve) => setTimeout(resolve, 5));
      cacheWriteFinished = true;
    }
  };
  const self = {
    location: { origin: 'https://chess.example' },
    addEventListener(type, listener) { listeners[type] = listener; },
    skipWaiting: async () => {},
    clients: { claim: async () => {} }
  };
  const caches = {
    async match() { return cachedResponse; },
    async open() { return cache; },
    async keys() { return []; },
    async delete() { return true; }
  };
  vm.runInNewContext(source, {
    self,
    caches,
    URL,
    Promise,
    fetch: async () => networkResponse
  });

  const event = {
    request: {
      method: 'GET',
      mode: 'cors',
      url: 'https://chess.example/assets/piece-model.glb',
      headers: { has: () => false }
    },
    respondWith(promise) { this.responsePromise = promise; },
    waitUntil(promise) { lifetimePromises.push(promise); }
  };

  listeners.fetch(event);
  const response = await event.responsePromise;
  assert.equal(response, cachedResponse, 'the current cached response should remain immediately available');
  assert.equal(lifetimePromises.length, 1, 'background revalidation must extend the fetch event lifetime');
  await Promise.all(lifetimePromises);
  assert.equal(cacheWriteFinished, true, 'the refreshed response must be written before the event may finish');
});
