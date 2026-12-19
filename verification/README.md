# Verification results

Results of the checks made on the simulator for the paper *Simulating the debris of overturning masonry façades with rigid blocks:
from the falling panel to the documented collapses*. They tell which results of the model can be relied on and which cannot. The
tests compare the model with itself at finer settings, with a second engine and with exact solutions. They are not a comparison
with real collapses, and no parameter of the model was adjusted on them.

| file | one row per | content |
|---|---|---|
| `runs.csv` | run | extent of every run used in the convergence tests |
| `convergence.csv` | pair of settings | change of the extent between two settings, its interval and the verdict |
| `engine_agreement.csv` | wall | planck.js against PyChrono at the production settings |
| `known_answer_impacts.csv` | impact configuration | error of each engine against an exact solution |
| `integrity_walls.csv` | wall in total collapse | first hinge of the falling panel and what follows it |
| `impact_states.csv` | wall | state of the panel at the instant of break-up |
| `unbroken_panel.csv` | wall in partial collapse | extent of a panel that lands and stays whole, against that of the broken debris |
| `granular_columns.csv` | aspect ratio | collapse of columns of grains |

The column `status` separates the tests whose criteria were written before the runs (`pre-specified`) from those added after the
results had been seen (`post hoc`).

## What they show

- **Total collapse.** In the seven tall, slender walls tested P95 converges and the two engines agree on it within 1 %. In these
  walls the debris phase adds less than half of the tolerance of the test, so the test verifies the break-up geometry only. The debris
  phase taken alone does not converge, and in short, thick walls PyChrono converges in three of eight.
- **Partial collapse.** The extent does not converge. Both engines fail the test in two of the eight walls. Refining the contact
  tolerances does not restore the convergence. With gaps between the blocks the result fails the test or depends on the gap, and other
  measures of the extent drift like P95.
- **Known answers.** At the production setting planck.js passes every pre-specified test except the corner impact at 10 m/s.
  PyChrono fails at least one test at every setting.
- **Integrity.** With no tensile strength, every panel in total collapse cracks before it lands.

## Walls

`C1_H10_t0.60` is the wall of campaign C1 with height H = 10 m and thickness t = 0.60 m. `Hr_m` is the height of the part that
overturns.

| campaign | collapse | blocks (across × along the height) |
|---|---|---|
| C1 | total | 0.15 × 0.15 m |
| C2 | total | 0.40 × 0.20 m |
| C3 | partial, top two thirds | 0.15 × 0.15 m |
| C4 | partial, top third | 0.15 × 0.15 m |

`case1` to `case17` have the geometry of the documented collapses of the paper, with blocks of 0.15 × 0.15 m. Only their geometry is
used here. The materials are the defaults of FaDeS, and seed and variability are those of the program.

## Refinement levels

Each level halves the time step and doubles the solver iterations. Level 0 is the production setting.

| level | planck.js 1.5.0: step, velocity/position iterations | PyChrono 9.0.1 (NSC): step, iterations | PyChrono compliant (SMC): step |
|---|---|---|---|
| 0 | 1/480 s, 60/30 | 2 ms, 200 | 0.1 ms |
| 1 | 1/960 s, 120/60 | 1 ms, 400 | 0.05 ms |
| 2 | 1/1920 s, 240/120 | 0.5 ms, 800 | 0.025 ms |
| 3 | 1/3840 s, 480/240 | 0.25 ms, 1600 (unbroken panel only) | |

In `runs.csv` the step, the iterations and the contact tolerances have their own level, because some tests refine only one of
them. At tolerance level 0 the linear slop of planck.js is 0.5 mm, and the collision envelope and the safe margin of PyChrono are 2
and 1 mm. Each further level halves them.

## Criteria

- **Change.** `change_pct` is the median over the seeds at the setting `to` divided by the median at the setting `from`, minus one,
  over the same seeds. The interval is a paired bootstrap with 4000 resamples of the seeds. A run that reached the limit of 60 s of
  simulated time (`end` = `time cap`) is not used. `varied` tells what changes from `from` to `to`: the refinement level, or the gap in
  mm at the level `at_level`.
- **Verdict.** *Converged*: the change is at most 3 % and its 90 % interval lies within ±6 %. *Not converged*: the whole interval lies
  beyond 3 %, on one side. *Unresolved*: neither. For the tests with more seeds the 95 % interval is given, and the verdict says
  whether it excludes zero.
- **Agreement of the engines.** PyChrono relative to planck.js, medians over the seeds, with a tolerance of 5 %.
  `profile_distance` is the area between the two median height profiles divided by the area of that of planck.js.
- **Known answers.** Each impact is repeated with four timings within the time step and decided on the worst. BI-1 is the ratio of
  the angular velocities after and before the corner impact of a rocking block (error at most 0.02). BI-2 and BI-3 are the velocities of the
  panel after it strikes the residual wall and the street (2 %). BI-4 to BI-6 are final positions (2 % of the slide, at least
  5 mm, and for BI-4 and BI-5 a rotation of at most 1°). Configurations whose exact motion touches the wall again while it is read are
  `excluded`.
- **Integrity.** Angles are rotations of the panel from the vertical. The columns `elastic_…` and `plastic_…` give the rotation at
  the first hinge with that tensile strength, in the elastic cracking and the rigid-plastic form (`none`: the panel lands whole).
- **Unbroken panel.** `bounds_P95` and `bounds_Lmax` tell whether the smallest extent of the whole panel over all its runs is larger
  than the largest one of the broken debris.
- **Grains.** Runout and final height are divided by the initial width of the column. For columns eight grains wide, from an aspect
  ratio of 3, the runout grows with the exponent 0.88 (95 % interval 0.79–1.11), outside the band 0.60–0.80 set for the test.

## Reading the tables

The changes of P95 and Lmax in `convergence.csv` can be recomputed from `runs.csv`. For example, for `case14` in planck.js from
level 2 to level 3, take the rows with `pieces` = `blocks`, `gap_mm` = 0, tolerance level 0 and the step and iteration levels both equal
to 2, then both equal to 3. Keep the first `n_seeds` seeds and compare the two medians.

The planck.js runs at level 0 with no gap can be repeated with the program. Level 0 is its setting, and the main README gives the agreement to expect.
The other settings and PyChrono are not part of the program.
