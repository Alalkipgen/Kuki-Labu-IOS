// Service-worker registration and update detection (docs/ARCHITECTURE.md §9).
import { describe, expect, it, vi } from 'vitest';
import { registerServiceWorker, UPDATE_CHECK_INTERVAL_MS, type RegisterEnv } from '../../src/platform/swRegister.ts';

class Worker extends EventTarget {
  state = 'installing';
  finish() { this.state = 'installed'; this.dispatchEvent(new Event('statechange')); }
}
class Registration extends EventTarget {
  installing: Worker | null = null;
  waiting: Worker | null = null;
  update = vi.fn(async () => {});
  found(worker: Worker) { this.installing = worker; this.dispatchEvent(new Event('updatefound')); }
}

function setup(controlled: boolean, registration = new Registration()) {
  const register = vi.fn(async () => registration);
  const page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  let time = 1000;
  const env = { container: { controller: controlled ? {} : null, register }, document: page,
    now: () => time } as unknown as RegisterEnv;
  const show = (state: string, after: number) => {
    time += after;
    page.visibilityState = state;
    page.dispatchEvent(new Event('visibilitychange'));
  };
  return { env, register, registration, show };
}

describe('service-worker registration', () => {
  it('registers the classic worker without the HTTP cache', async () => {
    const { env, register } = setup(false);
    expect((await registerServiceWorker(env))?.ready).toBe(false);
    expect(register).toHaveBeenCalledWith('/sw.js', { updateViaCache: 'none' });
  });

  it('gives null when service workers are missing or refused', async () => {
    expect(await registerServiceWorker({ container: undefined })).toBeNull();
    const env = { container: { register: async () => { throw new Error('refused'); } } } as unknown as RegisterEnv;
    expect(await registerServiceWorker(env)).toBeNull();
  });

  it('does not call the first install an update', async () => {
    const { env, registration } = setup(false);
    const updates = await registerServiceWorker(env);
    const worker = new Worker();
    registration.found(worker);
    worker.finish();
    expect(updates!.ready).toBe(false);
  });

  it('reports a version that was already waiting', async () => {
    const registration = new Registration();
    registration.waiting = new Worker();
    const updates = await registerServiceWorker(setup(true, registration).env);
    const listener = vi.fn();
    updates!.onReady(listener);
    expect(updates!.ready).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('reports a version found later once, to listeners still subscribed', async () => {
    const { env, registration } = setup(true);
    const updates = await registerServiceWorker(env);
    const kept = vi.fn();
    const dropped = vi.fn();
    updates!.onReady(kept);
    updates!.onReady(dropped)();
    const worker = new Worker();
    registration.found(worker);
    expect(updates!.ready).toBe(false);
    worker.finish();
    worker.finish();
    expect(updates!.ready).toBe(true);
    expect(kept).toHaveBeenCalledTimes(1);
    expect(dropped).not.toHaveBeenCalled();
  });

  it('follows a worker that was already installing', async () => {
    const registration = new Registration();
    registration.installing = new Worker();
    const updates = await registerServiceWorker(setup(true, registration).env);
    registration.installing.finish();
    expect(updates!.ready).toBe(true);
  });

  it('checks for updates when shown again, at most every six hours', async () => {
    const { env, registration, show } = setup(true);
    registration.update.mockRejectedValue(new TypeError('offline'));
    await registerServiceWorker(env);
    show('visible', UPDATE_CHECK_INTERVAL_MS - 1);
    show('hidden', 1);
    expect(registration.update).not.toHaveBeenCalled();
    show('visible', 0);
    show('visible', 1);
    expect(registration.update).toHaveBeenCalledTimes(1);
    show('visible', UPDATE_CHECK_INTERVAL_MS);
    expect(registration.update).toHaveBeenCalledTimes(2);
  });

  it('apply() asks the waiting version to take over and reloads once it controls', async () => {
    const { env, registration } = setup(true);
    const container = Object.assign(new EventTarget(), env.container) as unknown as ServiceWorkerContainer;
    const reload = vi.fn();
    const waiting = Object.assign(new Worker(), { postMessage: vi.fn() });
    registration.waiting = waiting;
    const updates = await registerServiceWorker({ ...env, container, reload });
    updates!.apply();
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    expect(reload).not.toHaveBeenCalled();
    container.dispatchEvent(new Event('controllerchange'));
    container.dispatchEvent(new Event('controllerchange'));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('apply() just reloads when no version waits any more', async () => {
    const { env } = setup(true);
    const reload = vi.fn();
    (await registerServiceWorker({ ...env, reload }))!.apply();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
