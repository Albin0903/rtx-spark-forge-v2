# Contributing

Improvements to a kernel or to a model belong in [Basalt](https://github.com/jesdga95/basalt) first: everyone gets them there, and this repository has one patch less to carry. Here are welcome: N1X measurements, fixes to the profiles or scripts, and patches that upstream has not merged yet.

A figure measured on your laptop goes in a benchmark issue; a fault, in a bug issue. The drawings in `docs/assets` come from `docs/results.json`: after changing either it or `scripts/draw_charts.py`, run `python scripts/draw_charts.py`.

A pull request gives its measurement (`tools/measure.py`, both engines' commits) and passes `python scripts/check_repo.py` and `python -m unittest discover -s tests`. Credit the authors of any code you bring in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and in the patch.
