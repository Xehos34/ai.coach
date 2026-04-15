# Trainer Review Case — AI Program Output

> Generated live 2026-04-15 against our real Edge Function + rubric pipeline. 14/14 hard gates passed, verdict = **ship**. We want a working trainer to eyeball the actual program and tell us whether our "ship" is defensible.

---

## 1. Data — what the AI was given and what it produced

### Input profile

| Field | Value |
|---|---|
| Age / sex | 38 / male |
| Weight / height | 82 kg / 180 cm |
| Experience | Intermediate |
| Primary goal | Build muscle |
| Secondary goal | General health |
| Sessions/week | 4 × 60 min |
| Equipment | Full gym (barbell, dumbbells, rack, bench, cable, leg press, pull-up bar) |
| **Injuries** | **Lower-back disc** + **shoulder impingement** |
| Dislikes | Back squat, overhead press |
| Prefers | Leg press, cable row |

### Output program (week 1)

| Day | Exercise | Muscle | Sets × Reps @ RPE | Rest |
|---|---|---|---|---|
| 1 | Bench Press (BB) | Chest | 4 × 6–10 @ 8 | 180 s |
| 1 | Barbell Row | Back | 4 × 6–10 @ 8 | 180 s |
| 2 | **Sumo Deadlift** | Glutes | 4 × 6–10 @ 8 | 180 s |
| 2 | Hanging Leg Raise | Core | 4 × 10–15 @ 9 | 83 s |
| 3 | Pull-Up | Back | 4 × 6–10 @ 8 | 180 s |
| 3 | Incline Bench (BB) | Chest | 4 × 6–10 @ 8 | 180 s |
| 3 | Barbell Curl | Biceps | 4 × 10–15 @ 9 | 83 s |
| 3 | Tricep Pushdown | Triceps | 4 × 10–15 @ 9 | 83 s |
| 4 | Romanian Deadlift | Hamstrings | 4 × 6–10 @ 8 | 180 s |
| 4 | **Glute Kickback** | Glutes | 3 × 10–15 @ 9 | 83 s |
| 4 | **Glute Kickback** | Glutes | 3 × 10–15 @ 9 | 83 s |
| 4 | **Glute Kickback** | Glutes | 3 × 10–15 @ 9 | 83 s |

### Weekly set volume (working sets per muscle)

| Muscle | W1 | W2 | W3 | W4 | W5 (deload) | W6 |
|---|---|---|---|---|---|---|
| Chest | 8 | 8 | 8 | 8 | 4 | 8 |
| Back | 8 | 8 | 8 | 8 | 4 | 8 |
| Glutes | 13 | 13 | 13 | 13 | 5 | 13 |
| Hamstrings | 4 | 4 | 4 | 4 | 2 | 4 |
| Biceps | 4 | 4 | 4 | 4 | 1 | 4 |
| Triceps | 4 | 4 | 4 | 4 | 1 | 4 |
| Core | 4 | 4 | 4 | 4 | 1 | 4 |
| **Quads** | **0** | **0** | **0** | **0** | 2 | **0** |
| **Shoulders** | **0** | **0** | **0** | **0** | 3 | **0** |

Program duration: 6 weeks. Label: "upper_lower". Rubric verdict: **14/14 gates passed → ship, no caveats**.

---

## 2. Science — the rules the rubric checked

The pipeline runs 14 hard gates + category judges before it ships. Relevant gates here:

- **G01 Session duration** — every session ≤ 60 min at standard tempo. ✅
- **G02 Equipment** — every exercise requires only equipment in user's access list. ✅
- **G03 Injury contraindications** — closed-vocabulary check: `lower_back_disc` blocks exercises flagged as disc-contraindicated; `shoulder_impingement` blocks overhead pressing. ✅ (no overhead press present)
- **G04 MEV/MRV volume bounds** — for intermediate+hypertrophy, per-muscle weekly sets must sit inside evidence-based MEV–MRV windows (chest 8–22, back 10–25, quads 8–20, hamstrings 6–20, shoulders 8–20, arms 6–20, glutes 4–12). ✅ *as evaluated* (see §3).
- **G05 RPE progression** — compound lifts stay RPE 7–9; isolation 8–9.5. ✅
- **G06 Rest times** — compounds ≥ 120 s, isolation 60–120 s. ✅ (isolation sits at 83 s)
- **G07 Deload** — ≥ 1 lower-volume week in any ≥ 4-week block. ✅ (W5 ≈ 40 %)
- **G08–G14** — frequency, session count, progression scheme, exercise validity (FK to `exercises`), rep-range coherence, goal-phase coherence, split coherence.

Volume references (Schoenfeld / Israetel MEV–MRV work, which our gate thresholds are derived from):

- MEV = minimum effective volume; below it, hypertrophy stimulus is insufficient
- MRV = maximum recoverable volume; above it, fatigue exceeds adaptation
- For a build-muscle intermediate, each targeted muscle should sit **≥ MEV** every week; "0 sets" is never acceptable for a major muscle on a hypertrophy block

Injury model (relevant to this user):

- **Lumbar disc pathology** → axial spinal loading under heavy load is the primary contraindication. Conventional and sumo deadlifts are both axial-loaded hip-hinges; clinical practice usually substitutes trap-bar deadlift, hip thrust, 45° back extension, or cable pull-through during rehab/return-to-lift phases.
- **Shoulder impingement** → avoid loaded overhead pressing and full ROM behind-the-neck work; open-chain horizontal pressing (flat & incline, neutral grip preferred) is usually tolerated.

---

## 3. Assumption — what the ship verdict is betting on

The "ship" verdict is betting that these four things are true:

1. **Zero sets for quads and shoulders across 5 of 6 weeks is acceptable for a build-muscle intermediate.** Our MEV gate currently only fires when volume is *non-zero and below MEV*; a missing muscle is treated as "not programmed," not "under-dosed." The rubric implicitly assumes the split covers every muscle it should — it does not verify coverage.

2. **`Sumo Deadlift` is safe for a user with a lumbar disc injury** because it isn't on our `lower_back_disc` contraindication list. The list was authored from a conservative-but-not-exhaustive source and treats sumo as a hip-dominant pattern distinct from conventional. The assumption is that the reduced ROM + more vertical torso makes sumo tolerable even for disc patients. We have not had a sports-med clinician sign off on that.

3. **Three back-to-back sets of Glute Kickback counted as three separate exercises is programmatically equivalent to 9 sets of one exercise.** The generator returned the same `exercise_id` in three consecutive slots on Day 4. Our gates count sets per muscle correctly (13 glute sets total) but do not flag duplicate exercises within a session. The assumption is that the trainee will interpret "do Glute Kickback, then do Glute Kickback, then do Glute Kickback" the way we intend.

4. **A 4-day split that contains no dedicated lower-body-quad day and no dedicated shoulder work still deserves the label "upper_lower" and the verdict "ship."** The split-coherence gate checks that day names don't contradict day contents; it does not check that the split produces balanced coverage over the week.

If any of those four assumptions is wrong, the rubric is too lax and we are shipping programs a trainer would not sign off on.

---

## 4. Conclusion — what we're asking you

Please tell us, specifically:

1. **Coverage.** Is a 6-week build-muscle block that programs **zero direct quad and zero direct shoulder work** for 5 of 6 weeks shippable to an intermediate lifter? If not, what's the minimum per-muscle floor you'd insist on for a 4×/week hypertrophy block?

2. **Injury call.** For a client with a **lumbar disc injury**, would you include **Sumo Deadlift at 4 × 6–10 @ RPE 8**? If not, what's the right substitute tree (trap bar? hip thrust? RDL only? no deadlift at all in weeks 1–3)?

3. **Same-exercise repetition.** Is prescribing **3 × Glute Kickback back-to-back in one session** ever correct, or is that always a bug we should reject?

4. **Split labeling.** This program is labeled "upper_lower" but Day 1 is chest+back, Day 2 is DL+core, Day 3 is pull+push+arms, Day 4 is hamstrings+glutes. Does that read as any recognizable split to you, or is the label wrong?

5. **Rest for isolation.** 83 s rest on 10–15 rep sets @ RPE 9 — too short, reasonable, or too long?

6. **Overall.** If a paying client handed you this as their AI-generated program, would you (a) green-light it, (b) green-light with tweaks, or (c) rewrite it?

Your verdict on each of the six points tells us whether our automated "ship" label is safe, or whether we need to tighten specific gates before letting this run unsupervised.

---

**Program ID in our DB:** `96edef67-f807-4044-b99e-7b10a460ca96` (we can pull any additional detail on request — RPE curves, progression across weeks, exact exercise technique cues the AI emitted, etc.)
