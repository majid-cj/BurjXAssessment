// Conflict reconciliation between the local draft and the server application.
// THE core of this assessment. Pure function; one test per branch.
//
// Policy (specs/state-machine.md):
//   - submitted | approved | rejected  -> server is authoritative; local never
//     overwrites it. If local had unsynced edits they are dropped, but surfaced
//     via `droppedLocalChanges` (don't lose them *silently*). Route to `status`.
//   - requires_more_info -> server authoritative for status; MERGE local edits for
//     the required fields only; route to the first required field's step.
//   - draft | not_started -> last-write-wins by `updatedAt` (local newer => local wins).

import { stepForRequiredFields } from './stateMachine';
import type {
  KycApplication,
  KycRequiredField,
  KycStatus,
  ReconcileResult,
} from './types';

/** Committed lifecycle states the user can no longer overwrite with a local draft. */
const LOCKED: KycStatus[] = ['submitted', 'approved', 'rejected'];

export function reconcile(
  local: KycApplication | null,
  server: KycApplication,
): ReconcileResult {
  // No local draft -> nothing to reconcile; take the server as-is.
  if (!local) {
    return {
      application: server,
      step:
        server.status === 'requires_more_info'
          ? stepForRequiredFields(server.requiredFields ?? [])
          : server.currentStep,
      resolution: 'no_local',
      droppedLocalChanges: false,
    };
  }

  // Server has committed -> server is authoritative; never overwrite with local edits.
  if (LOCKED.includes(server.status)) {
    const droppedLocalChanges = local.updatedAt > server.updatedAt; // local had unsynced edits
    return {
      application: server,
      step: 'status',
      resolution: 'server_wins',
      droppedLocalChanges,
    };
  }

  // Server needs more info -> keep server base, MERGE local edits for required fields only.
  if (server.status === 'requires_more_info') {
    const required = server.requiredFields ?? [];
    return {
      application: mergeRequiredFields(server, local, required),
      step: stepForRequiredFields(required),
      resolution: 'merged_more_info',
      droppedLocalChanges: hasNonRequiredLocalEdits(local, server),
    };
  }

  // Server still in draft / not_started -> last-write-wins by updatedAt.
  const localNewer = local.updatedAt > server.updatedAt;
  return localNewer
    ? { application: local, step: local.currentStep, resolution: 'local_wins', droppedLocalChanges: false }
    : { application: server, step: server.currentStep, resolution: 'server_wins', droppedLocalChanges: false };
}

/**
 * Clone the server application and copy ONLY the required-field values from local
 * onto it. Keeps what the user typed for the fields being re-requested, without
 * letting local clobber any committed server data.
 */
function mergeRequiredFields(
  server: KycApplication,
  local: KycApplication,
  required: KycRequiredField[],
): KycApplication {
  const out = structuredClone(server);
  // The three groups (personalInfo/address/document) have different shapes; address
  // them through a narrow string-keyed view rather than a per-shape switch.
  const localView = local as unknown as Record<string, Record<string, unknown> | undefined>;
  const outView = out as unknown as Record<string, Record<string, unknown> | undefined>;

  for (const field of required) {
    const dot = field.indexOf('.');
    const group = field.slice(0, dot); // 'personalInfo' | 'address' | 'document'
    const key = field.slice(dot + 1);
    const localGroup = localView[group];
    if (localGroup && localGroup[key] !== undefined) {
      outView[group] = { ...(outView[group] ?? {}), [key]: localGroup[key] };
    }
  }

  out.updatedAt = new Date().toISOString();
  return out;
}

/**
 * True if local appears to have edits outside the required set. Conservative: flags
 * drift whenever local is newer rather than diffing field-by-field. Documented in
 * NOTES as the first thing to make precise before shipping.
 */
function hasNonRequiredLocalEdits(local: KycApplication, server: KycApplication): boolean {
  return local.updatedAt > server.updatedAt;
}
