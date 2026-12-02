import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";

/** The six anti-slop rules that Cloudflare's preset lacks. They come from the vendored copy in
 * tools/oxlint/anti-slop, which is registered below as the plugin named anti-slop. */
export default defineConfig({
	extends: [cloudflare],
	env: cloudflare.env,
	// Makes npm run lint report TypeScript compiler errors, since npm test strips types and nothing else type-checks.
	options: { ...cloudflare.options, typeCheck: true },
	ignorePatterns: [
		...cloudflare.ignorePatterns,
		".agents/**",
		".beads/**",
		".claude/**",
		".codex/**",
		".cursor/**",
		".gitnexus/**",
		"tools/oxlint/anti-slop/**",
	],
	jsPlugins: [{ name: "anti-slop", specifier: "./tools/oxlint/anti-slop/index.ts" }],
	rules: {
		"anti-slop/no-module-mocking": "error",
		"anti-slop/no-runtime-typeof": "error",
		"anti-slop/no-shape-in-symbol-names": "error",
		"anti-slop/no-unknown-parameters": "error",
		"anti-slop/require-readable-spacing": "error",
		"anti-slop/require-safety-comment-for-type-assertion": "error",
	},
});
