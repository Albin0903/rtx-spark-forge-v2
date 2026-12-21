# Contributing

Improvements to a kernel or to a model belong in [Basalt](https://github.com/jesdga95/basalt) first: everyone gets them there, and this repository has one patch less to carry. Here are welcome: N1X measurements, fixes to the profiles or scripts, and patches that upstream has not merged yet.

A pull request gives its measurement (`tools/measure.py`, both engines' commits) and passes `python scripts/check_repo.py` and `python -m unittest discover -s tests`. Credit the authors of any code you bring in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and in the patch.
