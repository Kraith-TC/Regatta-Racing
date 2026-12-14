# Firebase files

- `database.rules.json`: the Realtime Database Rules to publish (rooms stay open for students; `regatta/users/<uid>` only for the signed-in owner).
- `rules-test.mjs`: checks those Rules against the real Firebase Database emulator (needs Java).
  Run: `cd firebase && npx -y firebase-tools emulators:exec --only database --project demo-regatta "node rules-test.mjs"`
- Step-by-step setup in Vietnamese: `docs/huong-dan-firebase-dang-nhap.md`.
