# Golden Test Profiles

Five representative `NormalizedProfile` fixtures used as the acceptance harness for Phase 4 (deterministic program generator). Each profile exercises a different slice of the experience × goal × frequency × equipment × injury space.

## Running the harness

```bash
deno run --allow-read --allow-env scripts/eval-all-profiles.ts
```

No LLM calls, no network. The orchestrator runs against a shared synthetic whitelist (`scripts/fixtures/whitelist.ts`) and a stubbed step-7 narrator. Expected output: 5/5 `ship`, <50ms total.

Exits non-zero if any profile fails any of the 4 smoke gates (G01 id exists, G02 session has compound, G07 no contraindicated exercises, G20 sets in `[1,7]`).

## Profiles

### 01 — Beginner, general health

- **Experience:** beginner
- **Goal:** general_health
- **Frequency:** 3×/wk, 60 min sessions
- **Equipment:** bodyweight + dumbbells (home setup)
- **Injuries:** none

**What it tests:** the simplest path through the pipeline — full-body split, beginner volume row in `volume-prescription`, minimal equipment constraints on the picker, linear progression.

### 02 — Intermediate, hypertrophy

- **Experience:** intermediate
- **Goal:** build_muscle (secondary: build_strength)
- **Frequency:** 5×/wk, 75 min sessions
- **Equipment:** full gym
- **Injuries:** none

**What it tests:** the main path. Intermediate 5-day split (upper/lower + weak-point accessory session), intermediate hypertrophy volume row, DUP-style progression, widest exercise selection.

### 03 — Advanced, strength

- **Experience:** advanced
- **Goal:** build_strength
- **Frequency:** 4×/wk, 90 min sessions
- **Equipment:** barbell + rack + bench (minimal-but-sufficient)
- **Injuries:** mild `lower_back_general`

**What it tests:** advanced strength volume row, low-rep scaffolds from `scaffold.ts`, mandatory deload week, G07 soft-flag contraindications (`lower_back_general` doesn't forbid anything outright but is cross-checked).

### 04 — Intermediate, hypertrophy, two injuries

- **Experience:** intermediate
- **Goal:** build_muscle
- **Frequency:** 4×/wk, 75 min sessions
- **Equipment:** full gym
- **Injuries:** `lower_back_disc` + `shoulder_impingement`

**What it tests:** G07 contraindication merging across multiple injury tags. The picker must exclude all movements forbidden by either tag and still produce a complete program under the 4-pass fallback.

### 05 — Pablo (real)

- **Experience:** advanced
- **Goal:** build_muscle (secondary: relieve_pain, lose_fat)
- **Frequency:** 4×/wk, 60 min sessions
- **Equipment:** barbell, dumbbells, cable, leg press, pull-up bar, resistance band
- **Injuries:** `lower_back_general`

**What it tests:** the real user. Post-cutover this profile is what `scripts/smoke-pablo-generate.sh` also exercises against the live Edge Function. If 05 ships locally but the live call refuses, the bug is in the whitelist loader or Supabase infra, not the pipeline.

## Trainer-review checklist

Profiles 01–04 are routed to Pablo's trainer friend for qualitative review. The checklist:

- **Split choice** — does the split match what a coach would pick for this experience/frequency/goal?
- **Exercise selection** — any obvious red flags? Unnecessarily advanced movements for a beginner? Missing a movement family?
- **Volume** — does weekly set count per muscle feel reasonable given experience/goal?
- **Rep/load prescription** — rep ranges match the stated goal? Rest times sensible for the rep × category combo?
- **Injury handling (profiles 03, 04)** — are the injury-contraindicated movements actually avoided? Any movements that should've been flagged?
- **Progression** — 4-week build → deload → 2-week build cadence sensible? Sets bumping up the right amount?

Feedback routing (post-04-06 pivot):

| Issue category                    | Route to                                                                 |
|-----------------------------------|--------------------------------------------------------------------------|
| Wrong sets/reps/RIR for a muscle  | `supabase/functions/_shared/tables/volume-prescription.ts`               |
| Wrong rep range for a goal        | `supabase/functions/_shared/tables/scaffold.ts`                          |
| Wrong split for a freq/exp/goal   | `supabase/functions/_shared/tables/split-selection.ts`                   |
| Injury-contra movement got picked | `supabase/functions/_shared/tables/contraindications.ts`                 |
| "Wrong exercise ranked first"     | `supabase/functions/generate-program/steps/03-pick-exercises.ts` (rank)  |
| Structural gap not in any table   | `.planning/phases/04-quality-pipeline/04-VERIFICATION.md` (known gap)    |

No judge prompt tuning — there is no judge in the shipped pipeline.

## Updating profiles

If you need to tweak a profile:

1. Edit the JSON (keep the `NormalizedProfile` shape — see `supabase/functions/_shared/rubric/types.ts`).
2. Re-run `scripts/eval-all-profiles.ts` — must still be 5/5 ship.
3. If a new gate failure appears, prefer fixing the table/picker over softening the profile. The profiles are acceptance fixtures, not user-experience requirements.
