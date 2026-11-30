# Runtime and installation

Documents for Apps Script runtime environment, installation acceptance and diagnostic probes:

- `INSTALLATION_AND_RUNTIME_ACCEPTANCE.md`
- `RUNTIME_PROBES.md`

Executable material lives outside docs: temporary Apps Script probes in `runtime/probes/`; application modules and Apps Script test functions in `src/apps_script/`; Node harnesses in `tools/`; CI workflows in `.github/workflows/`.

Probes can mutate data or acquire ScriptLock. Read the probe header and safety classification before execution. CI, static tests and mocked tests are not live runtime acceptance.
