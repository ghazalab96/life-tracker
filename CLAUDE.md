# Team rules

- Read `openspec/config.yaml` and the current change in `openspec/changes/`
  before working. The specs decide behaviour; `design.md` decides structure
  and the REST contract.
- One short-lived branch and one pull request per task group. `main` is
  protected.
- Build only the groups you are asked for. Do not touch files of the other
  track.
- Every task includes its tests. Tick finished tasks in `tasks.md`.
- If code must differ from the spec, SRS or HLD, stop and ask first.
- Use `npm ci` for existing dependencies. Never commit or print `.env`.
- Every pull request explains in simple English: what was built, which files
  matter, how the parts connect, how to try it.
