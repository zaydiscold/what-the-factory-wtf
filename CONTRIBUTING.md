# contributing

honest version up front: i'm probably not maintaining this. i made it for
my site, the docs got written, i'm moving on to a different setup.

so: **fork it.** that's the realistic path if you want to use this for
anything. it's ~250 lines of code. faster to fork than to wait on me.

if you do open a PR or issue, i may or may not see it. no promises either
way.

## if you do send a PR

- small commits, one logical change per PR
- update docs in `docs/` if you change behavior
- add or update an example if your change is user-facing
- include the failing test case or a clear reproduction for bug fixes
- no AI attribution lines in commits — git history already credits you

## bug reports

include node version, what you ran, what you expected, what happened, and
ideally a minimum reproduction.

## philosophy questions

`docs/DESIGN_DECISIONS.md` has the why for each design choice. read that
first. if you still want to discuss, open an issue tagged `philosophy`.

most of those decisions are load-bearing — they're what makes this small
and stay-out-of-the-way. they're not for sale.
