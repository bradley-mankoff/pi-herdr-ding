# Vendored anti-slop

Source: [dmmulroy/anti-slop](https://github.com/dmmulroy/anti-slop), commit `63dbb09f73438e550a6991dc6d778f979ffbf183` (MIT, copyright 2026 Dillon Mulroy). The licence is kept verbatim in `LICENSE` in this directory.

The files were copied by hand from upstream's `src/`, as its README's "Manual local installation" section describes. Upstream's installer skill was not run, because both upstream and this repository treat that skill as third-party code that is not reviewed here.

## Rules taken

These six rules are registered in `index.ts` under the plugin name `anti-slop`:

- `no-module-mocking`
- `no-runtime-typeof`
- `no-shape-in-symbol-names`
- `no-unknown-parameters`
- `require-readable-spacing`
- `require-safety-comment-for-type-assertion`

Each is taken because Cloudflare's preset (`@cloudflare/oxlint-config` 0.2.0) does not enable it. The preset gets its generic anti-slop rules through `@nkzw/oxlint-config`, whose quality plugin already enables twelve of them. Taking the same rule twice would make two rules report one finding.

## Files not taken

- The Effect rules under `src/effect/`. This project does not use Effect, and upstream keeps those rules in a separate plugin so that projects without Effect do not inherit them.
- Upstream's tests (`*.test.ts`), which need `tsx` and the upstream test runner. The rules are checked here by running the linter on a scratch file, as the Bead describes.
- The skill under `skills/` and the `scripts/` folder, which are upstream's installer and its asset sync.

## Files copied from the rules' imports

The six rules import these files, so they are copied with the same relative layout:

- `shared/scope.ts` and `shared/function-parameters.ts`, used by `no-module-mocking` and `no-unknown-parameters`.
- `vendor/eslint-stylistic/`, used by `require-readable-spacing`. Its own `UPSTREAM.md` and `LICENSE` are kept beside it, because that folder's licence and its ESLint Stylistic notice both apply.

## Updating

Change the pinned commit only by fetching the new upstream revision, comparing these files against it, and copying over only the changed files. Keep `index.ts` to the six rules above unless the rule list changes.
