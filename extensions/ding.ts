/**
 * ding: plays the "needs attention" sound when a pi turn has settled, so a session in a
 * herdr pane tells the Human it is his turn even with herdr's own pi sound off. An
 * extension's event or a command named in the environment can hold one turn's sound.
 */
import { execFile, spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** The macOS system sound the build chose: herdr's own request sound plays nothing with
 * pop-ups off, so the package plays this file directly and shows no pop-up. */
const NEEDS_ATTENTION_SOUND = "/System/Library/Sounds/Ping.aiff";

/** The event another extension emits to keep the turn it is in silent. Its payload is
 * ignored: the event is the hold, and it lasts until this run settles. */
const HOLD_EVENT = "pi-herdr-ding:hold";

/** The environment variable naming a command that may hold the sound. pi gives extensions
 * no settings of their own, so an environment variable is the setting. */
const HOLD_COMMAND_ENV = "PI_HERDR_DING_HOLD_COMMAND";

/** How long the hold command may take before the sound plays anyway. A missing ding can
 * leave the Human away from a pane that needs him, so a slow check fails towards playing. */
const HOLD_COMMAND_TIMEOUT_MS = 2000;

/** Runs the hold command through the shell in the session's folder and reports whether it
 * said to hold the sound. The command gets its own process group, so the timeout kills
 * anything it started and the turn is not left waiting on them. Every failure means play:
 * an exit other than 0, which is also how the shell reports a command it cannot find, and a
 * command still running at the deadline. */
function commandHolds(command: string, cwd: string): Promise<boolean> {
	return new Promise((resolve) => {
		let done = false;

		const finish = (holds: boolean): void => {
			if (done) {
				return;
			}

			done = true;
			clearTimeout(timer);
			resolve(holds);
		};

		let child: ChildProcess;

		try {
			child = spawn("/bin/sh", ["-c", command], {
				cwd,
				detached: true,
				stdio: "ignore",
			});
		} catch {
			// Only a shell that will not start lands here; a command the shell cannot find is
			// the ordinary nonzero exit handled below. Nothing else is set up yet, so resolving here
			// is the whole cleanup.
			resolve(false);

			return;
		}

		const timer = setTimeout(() => {
			try {
				if (child.pid !== undefined) {
					process.kill(-child.pid, "SIGKILL");
				}
			} catch {
				// The command has already exited; its own result decides.
			}

			finish(false);
		}, HOLD_COMMAND_TIMEOUT_MS);

		child.on("error", () => finish(false));
		child.on("exit", (code) => finish(code === 0));
	});
}

export default function ding(pi: ExtensionAPI): void {
	// herdr injects both values into every pane it runs; a session without them is outside
	// herdr, where no one is waiting on a herdr pane to hear this sound.
	if (process.env.HERDR_ENV !== "1" || !process.env.HERDR_PANE_ID) {
		return;
	}

	/** The command named in the environment, or undefined when none is named and only the
	 * event can hold the sound. */
	const holdCommand = process.env[HOLD_COMMAND_ENV]?.trim() || undefined;

	/** Whether the turn in progress was held, by the event or by the command. It is cleared
	 * as the run settles, so a hold covers one settled turn and the next one plays again, and
	 * an event from an extension loaded before or after this one is never lost to handler
	 * order. */
	let held = false;

	pi.events.on(HOLD_EVENT, () => {
		held = true;
	});
	pi.on("agent_before_settle", async (_event, ctx) => {
		if (!holdCommand || !ctx.hasUI) {
			return;
		}

		if (await commandHolds(holdCommand, ctx.cwd)) {
			held = true;
		}
	});
	pi.on("agent_settled", (event, ctx) => {
		const wasHeld = held;
		held = false;

		// The Human stopped the turn with Escape, so whoever ended it is at the pane already and
		// a sound tells him nothing. The hold is still cleared above, so the next turn starts
		// fresh. pi skips agent_before_settle for a stopped turn, so this is the only place the
		// stop can be seen.
		if (event.aborted) {
			return;
		}

		// A print-mode session and a Run node have no screen; only a session someone can see
		// should tell the Human its turn is over.
		if (!ctx.hasUI || wasHeld) {
			return;
		}

		// A sound that fails to play is not worth failing the turn over, and nothing waits on
		// the result, so the callback drops afplay's error instead of reporting it.
		execFile("afplay", [NEEDS_ATTENTION_SOUND], () => {});
	});
}
