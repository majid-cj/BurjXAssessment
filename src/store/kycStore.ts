// Zustand store: thin glue over the pure domain. It holds runtime state, calls the
// service, persists the draft, and runs bounded polling. Every status change is
// guarded by `assertTransition`; no business logic that isn't delegated to domain/.

import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import {
  assertTransition,
  missingRequiredFields,
  nextStep,
  reconcile,
  stepForRequiredFields,
  type AsyncPhase,
  type ConflictResolution,
  type KycApplication,
  type KycService,
  type KycStatus,
  type KycStep,
} from '~/domain/kyc';
import { startPolling as startPollLoop, type PollHandle } from '~/polling/pollController';
import { fakeKycService } from '~/services';
import type { KycStorage } from '~/storage';

/** Persistence key. Exported so tests can seed/inspect the persisted blob. */
export const STORE_NAME = 'burjx-kyc-store';

export interface KycState {
  // --- persisted slice ---
  draft: KycApplication | null;
  server: KycApplication | null;
  currentStep: KycStep;
  // --- transient (never persisted) ---
  phase: AsyncPhase;
  lastError: string | null;
  lastResolution: ConflictResolution | null;
  droppedLocalChanges: boolean;
  pollAttempts: number;
  // --- actions ---
  bootstrap: () => Promise<void>;
  updateField: (patch: Partial<KycApplication>) => Promise<void>;
  goToStep: (step: KycStep) => void;
  submit: () => Promise<void>;
  startPolling: () => void;
  stopPolling: () => void;
  reset: () => void;
}

const TERMINAL_STATUSES: KycStatus[] = ['approved', 'rejected', 'requires_more_info'];
const isTerminalStatus = (status: KycStatus): boolean => TERMINAL_STATUSES.includes(status);

/** Log nothing but the message — never the (PII-bearing) payload. */
function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'UNKNOWN_ERROR';
}

/** Adapt our minimal `KycStorage` to zustand's `StateStorage` shape. */
function zustandAdapter(storage: KycStorage): StateStorage {
  return {
    getItem: (name) => storage.getString(name),
    setItem: (name, value) => storage.set(name, value),
    removeItem: (name) => storage.delete(name),
  };
}

export interface KycStoreOptions {
  /** Polling interval in ms (default 2000). Lower it in tests for fast integration runs. */
  pollIntervalMs?: number;
  /** Max poll attempts before giving up (default 6). */
  pollMaxAttempts?: number;
}

export type KycStore = ReturnType<typeof makeKycStore>;

/**
 * Factory so storage (and the service) are injected. The app passes `mmkvStorage`;
 * tests pass `createInMemoryStorage()`. Same `KycStorage` contract either way.
 */
export function makeKycStore(
  storage: KycStorage,
  service: KycService = fakeKycService,
  options: KycStoreOptions = {},
) {
  // Per-store polling handle; cancelled on stop / terminal / reset.
  let pollHandle: PollHandle | null = null;

  return create<KycState>()(
    persist(
      (set, get) => ({
        draft: null,
        server: null,
        currentStep: 'personal_info',
        phase: 'idle',
        lastError: null,
        lastResolution: null,
        droppedLocalChanges: false,
        pollAttempts: 0,

        // Resume + conflict entry point: fetch server, reconcile against local draft.
        bootstrap: async () => {
          set({ phase: 'loading', lastError: null });
          try {
            const server = await service.fetchKycApplication();
            const result = reconcile(get().draft, server);
            set({
              draft: result.application,
              server,
              currentStep: result.step,
              lastResolution: result.resolution,
              droppedLocalChanges: result.droppedLocalChanges,
              phase: 'idle',
            });
            if (server.status === 'submitted') get().startPolling();
          } catch (error) {
            set({ phase: 'error', lastError: errorMessage(error) });
          }
        },

        // RHF per-step onSubmit: persist the draft, then advance the wizard.
        updateField: async (patch) => {
          set({ phase: 'saving', lastError: null });
          try {
            const saved = await service.saveKycDraft(patch);
            const prev = get().draft;
            if (prev && prev.status !== saved.status) assertTransition(prev.status, saved.status);
            set({
              draft: saved,
              server: saved,
              currentStep: nextStep(get().currentStep),
              phase: 'idle',
            });
          } catch (error) {
            set({ phase: 'error', lastError: errorMessage(error) });
          }
        },

        goToStep: (step) => set({ currentStep: step }),

        submit: async () => {
          const draft = get().draft;
          if (!draft) return;

          const missing = missingRequiredFields(draft);
          if (missing.length > 0) {
            // Route back to the earliest step with a missing field instead of submitting.
            set({
              phase: 'error',
              lastError: 'MISSING_REQUIRED_FIELDS',
              currentStep: stepForRequiredFields(missing),
            });
            return;
          }

          set({ phase: 'submitting', lastError: null });
          try {
            const submitted = await service.submitKycApplication(draft.id);
            if (draft.status !== submitted.status) {
              assertTransition(draft.status, submitted.status);
            }
            set({ draft: submitted, server: submitted, currentStep: 'status', phase: 'idle' });
            get().startPolling();
          } catch (error) {
            // e.g. NETWORK_ERROR (FAIL trigger): status unchanged so the user can retry.
            set({ phase: 'error', lastError: errorMessage(error) });
          }
        },

        startPolling: () => {
          if (pollHandle) pollHandle.cancel();
          set({ phase: 'polling', pollAttempts: 0 });
          pollHandle = startPollLoop({
            poll: () => service.pollKycStatus(),
            isTerminal: isTerminalStatus,
            intervalMs: options.pollIntervalMs,
            maxAttempts: options.pollMaxAttempts,
            onUpdate: (app) => {
              const verifying = app.status === 'submitted';
              // approved/rejected end the journey: drop the local draft so a reload
              // starts a brand-new application instead of resurrecting completed data.
              const completed = app.status === 'approved' || app.status === 'rejected';
              set((state) => ({
                server: app,
                draft: completed ? null : app,
                pollAttempts: state.pollAttempts + 1,
                phase: verifying ? 'polling' : 'idle',
                currentStep: verifying ? state.currentStep : 'status',
              }));
            },
            onExhausted: () => set({ phase: 'error', lastError: 'POLL_TIMEOUT' }),
          });
        },

        stopPolling: () => {
          if (pollHandle) {
            pollHandle.cancel();
            pollHandle = null;
          }
        },

        reset: () => {
          get().stopPolling();
          // Reset the simulated backend too — otherwise its committed (locked) status
          // would reject the new draft and "start over" wouldn't actually start over.
          void service.startNewApplication?.();
          set({
            draft: null,
            server: null,
            currentStep: 'personal_info',
            phase: 'idle',
            lastError: null,
            lastResolution: null,
            droppedLocalChanges: false,
            pollAttempts: 0,
          });
        },
      }),
      {
        name: STORE_NAME,
        storage: createJSONStorage(() => zustandAdapter(storage)),
        // Persist only the minimum needed to resume — never transient/operational state.
        partialize: (state) => ({
          draft: state.draft,
          server: state.server,
          currentStep: state.currentStep,
        }),
      },
    ),
  );
}
