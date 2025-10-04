# University Staged Revisions and Approval Workflow

## Summary

Edits to universities currently update the live `universities` row and flip its `status` away from `PUBLISHED`, which hides it from end users until re‑published. We need to preserve the published snapshot for users while allowing staff to stage changes and publish only after approval.

This document proposes a staged revision workflow: edits create or update a revision record, approvers review the diff versus the published state, and upon approval we atomically apply the revision to the live university (and child tables). End‑user reads remain unchanged and continue to surface only `PUBLISHED` universities.

## Goals

- Keep published university data visible to end users while edits are in progress.
- Enable staff to stage edits, request approval, and publish upon approval.
- Provide clear diffs between staged and published states for reviewers.
- Avoid regressions for existing read endpoints and recommendation logic.
- Be incremental and low‑risk to roll out.

## Current Behavior (Today)

- `PUT /university/{id}` updates the live `universities` row and related children (programs/athletics/extracurriculars), and often flips `status` away from `PUBLISHED` (e.g., to `DRAFT`/`READY`).
- Frontend and public APIs filter on `PUBLISHED`, so in‑progress edits become invisible to users.
- Approval endpoints (`/assign`, `/request-approval`, `/approve`, `/reject`) operate directly on the `universities.status` field.
- Read endpoints for users and recommendation logic read only from `universities` and related child tables.

Key references:

- University model: `app/models/university.py`
- University routes: `app/api/routes/university.py`
- Transform helper: `app/uni_utils.py:transform_university_data`
- Pricing rules (unchanged by this proposal): `app/models/pricing_rules.py`, `app/api/routes/pricing_rules.py`

## Proposed Architecture

Introduce a new `university_revisions` table that stores staged edits as JSON snapshots. Edits no longer mutate the live university; instead, they create or update a DRAFT revision that can be submitted for approval. Approval applies the revision to the live university in a single transaction, then marks the revision APPROVED.

### Data Model: `UniversityRevision`

New table: `university_revisions`

- `id` (UUID, PK)
- `university_id` (UUID, nullable for new universities staged pre‑insert)
- `status` (enum or string): `DRAFT` | `PENDING_APPROVAL` | `APPROVED` | `REJECTED`
- `data` (JSONB): full proposed university payload including related arrays:
  - university fields (e.g., name, website, location, admissions, etc.)
  - `programs[]`, `athletics[]`, `extracurriculars[]`
- `diff` (JSONB, optional): cached diff vs published for review UX
- `comment` (text, optional): submitter/reviewer comment
- `created_by` (UUID FK `user.id`)
- `updated_by` (UUID FK `user.id`, nullable)
- `reviewed_by` (UUID FK `user.id`, nullable)
- `reviewed_at` (timestamp, nullable)
- Timestamps: `created_at`, `updated_at`
- Constraint: at most one active revision per `university_id` with `status IN ('DRAFT', 'PENDING_APPROVAL')`
- Indexes: `university_id`, `status`, `created_at`

Notes:

- For brand‑new universities, `university_id` can be `NULL` until approval. Upon approval we insert into `universities` and set the link back if desired.
- Alternatively (phase 1), keep current create flow (`POST /university/` creates `DRAFT` university) and only stage edits for existing published ones.

## API Changes

Public/user reads remain unchanged: continue to surface only `PUBLISHED` universities.

New/Updated staff endpoints (FastAPI):

1) Save staged revision (Edit)

- `PUT /university/{id}` (staff/superuser)
  - Behavior change: do not mutate `universities`.
  - Upsert a `DRAFT` revision row for `{id}` with the full payload in `data`.
  - Return the staged data for client preview.

2) Submit for approval

- `POST /university/{id}/submit` (staff)
  - Transition: `DRAFT -> PENDING_APPROVAL`
  - Optional: compute and persist `diff` vs published for reviewer UI.

3) Approve staged revision

- `POST /university/{id}/approve` (staff/superuser)
  - Transactionally apply `data` to live `universities` and children using existing logic (see “Apply Logic” below).
  - Set revision to `APPROVED`, set `reviewed_by`/`reviewed_at`.
  - Optionally set `University.status = PUBLISHED` if not already.
  - Invalidate caches (e.g., repository caches).

4) Reject staged revision

- `POST /university/{id}/reject` (staff/superuser)
  - Transition: `PENDING_APPROVAL -> REJECTED` (store optional comment).

5) Fetch staged revision / diff (Admin UI)

- `GET /university/{id}/revision` → latest active revision (`DRAFT` or `PENDING_APPROVAL`).
- `GET /university/{id}/diff` → field and child‑level diffs vs published.

6) Grid/admin visibility

- Extend `GET /university/grid` to include `has_pending_revision` (join on revisions where `status IN ('DRAFT','PENDING_APPROVAL')`).

7) Create flow (optional phase 2)

- `POST /university/` → create a **revision** without inserting a live row; on approval, insert into `universities`. For phase 1, keep current behavior for minimal change.

## Apply Logic (Approval)

Approval applies the staged revision atomically to the live university.

- Reuse existing update implementation:
  - University fields: set attributes from `data` (exclude child arrays), same as current `PUT` path in `app/api/routes/university.py`.
  - Programs: upsert by `id`; delete rows not present in staged `programs`.
  - Athletics and Extracurriculars: wholesale replace (current behavior deletes and reinserts).
- Wrap in a single DB transaction to ensure consistency.
- On success: mark revision `APPROVED`, set audited fields, set `University.approved_by/approved_at/updated_by`.
- Clear caches via `SQLUniversityRepository.clear_cache()` to avoid stale reads.

## Frontend Impact

- End users: no change; still see only `PUBLISHED`.
- Staff/Admin:
  - Editor saves: writes to a `DRAFT` revision, not the live row.
  - UI indicators: show “Pending changes” and a Compare view (published vs staged).
  - Actions: Submit for Approval, Approve, Reject.
  - Grid: display `has_pending_revision` and filters for review queues.

## Backwards Compatibility

- Existing public endpoints and recommendation logic read from `universities` → unchanged.
- `University.status` remains useful for legacy/import workflows; we stop auto‑flipping it for edits. Publishing flows set it explicitly as needed.
- Keep current create‑as‑draft behavior for new universities in phase 1 to minimize frontend changes; move to staged‑create in phase 2 if desired.

## Risks and Mitigations

- Partial approvals: out of scope for v1 (approve entire revision). Future enhancement could add field‑level approvals.
- Child identity handling: staged items without `id` become inserts on approval; absent items are deleted (aligns with today’s semantics).
- Diff performance: compute on demand or cache into `diff` column on submit to avoid heavy compare on each view.

## Rollout Plan

1) Schema and Model

- Add `UniversityRevision` SQLModel: `app/models/university_revision.py`.
- Add Alembic migration for `university_revisions` with constraints and indexes.
- Wire into `app/models/__init__.py`.

2) API and Services

- Add revision endpoints (either a new `university_revisions.py` router or within `university.py`).
- Update `PUT /university/{id}` to upsert a `DRAFT` revision instead of mutating live data.
- Update approval endpoints (`/assign`, `/request-approval`, `/approve`, `/reject`) to operate on revisions and only change `universities` on approval.
- Add `GET /university/{id}/revision` and `/diff`.
- Extend `GET /university/grid` with `has_pending_revision`.
- Add cache invalidation on approval (call repository `clear_cache`).

3) Frontend

- Route editor saves to the revision endpoint.
- Add “Pending changes” indicator and a diff view.
- Add submit/approve/reject buttons and review queue filters.

4) Testing

- Unit tests for revision lifecycle (create, submit, approve, reject).
- Integration tests for approval applying to live rows and children.
- E2E admin flows; verify end‑user visibility remains stable during edits.

## Acceptance Criteria

- Editing a published university no longer alters the live row until approval.
- End users continue to see the published state during edits.
- Approval applies all staged changes atomically and updates caches.
- Admins can view diffs and approve/reject with audit trail.

## Implementation Checklist

- [ ] Add model: `app/models/university_revision.py`
- [ ] Add migration: `alembic revision -m "add university_revisions"` and implement schema
- [ ] Update `app/models/__init__.py`
- [ ] Add/extend router(s): staged save, submit, approve, reject, get revision, get diff
- [ ] Change `PUT /university/{id}` to save staged data
- [ ] Change approval endpoints to operate on revisions
- [ ] Extend grid response with `has_pending_revision`
- [ ] Invalidate caches on approval
- [ ] Add tests (unit/integration/e2e)
- [ ] Update admin UI to use staged endpoints and show diffs

## Notes

- There are historical tables (`university_logs`) referenced in old migrations; these were dropped. The proposed `university_revisions` replaces and improves upon that idea with a clear approval lifecycle and JSON snapshot storage.

