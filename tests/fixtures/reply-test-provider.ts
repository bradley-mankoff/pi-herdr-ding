/**
 * The outside service the pi-herdr-ding tests talk to: a pi provider whose "reply" model
 * answers every request with one line at once, so a turn can run to its end with no network.
 *
 * Its "slow-reply" model answers only when the request is aborted, so a test can stop a
 * turn while the model is still thinking, as the Human stops one with Escape.
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai";
import type { Api, AssistantMessage, Model, ModelInputModality, SimpleStreamOptions, TranscriptContext } from "@earendil-works/pi-ai";

const api = "reply-test";

/** The reply models answer with text only, so the provider never offers image input. */
const textOnlyInput: Array<ModelInputModality> = ["text"];

const replyModel = {
	id: "reply",
	name: "reply",
	reasoning: false,
	input: textOnlyInput,
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
	contextWindow: 100_000,
	maxTokens: 4096,
};

const slowReplyModel = {
	...replyModel,
	id: "slow-reply",
	name: "slow reply",
};

const assistantReply = (requested: Model<Api>): AssistantMessage => ({
	role: "assistant",
	content: [{ type: "text", text: "answered" }],
	api: requested.api,
	provider: requested.provider,
	model: requested.id,
	usage: {
		input: 1,
		output: 1,
		cacheRead: 0,
		cacheWrite: 0,
		totalTokens: 2,
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
	},
	stopReason: "stop",
	timestamp: Date.now(),
});

/** The message a request that pi stopped ends with, as a real provider reports it. */
const abortedReply = (requested: Model<Api>): AssistantMessage => ({
	...assistantReply(requested),
	content: [],
	stopReason: "aborted",
	errorMessage: "Request was aborted",
	timestamp: Date.now(),
});

/** An answer only the abort signal ends: the turn stays under way until the test stops it. */
function slowReplyStream(requested: Model<Api>, options?: SimpleStreamOptions) {
	const stream = createAssistantMessageEventStream();
	const pending = { ...assistantReply(requested), content: [], stopReason: "pending" as const };
	queueMicrotask(() => stream.push({ type: "start", partial: pending }));

	const stop = (): void => {
		const aborted = abortedReply(requested);
		stream.push({ type: "error", reason: "aborted", error: aborted });
		stream.end(aborted);
	};

	const signal = options?.signal;

	if (signal?.aborted) {
		stop();
	} else {
		signal?.addEventListener("abort", stop, { once: true });
	}

	return stream;
}

export default function replyTestProvider(pi: ExtensionAPI): void {
	const streamSimple = (requested: Model<Api>, _context: TranscriptContext, options?: SimpleStreamOptions) => {
		if (requested.id === slowReplyModel.id) {
			return slowReplyStream(requested, options);
		}

		const reply = assistantReply(requested);
		const stream = createAssistantMessageEventStream();
		queueMicrotask(() => {
			stream.push({ type: "start", partial: reply });
			stream.push({ type: "text_start", contentIndex: 0, partial: reply });
			stream.push({ type: "text_delta", contentIndex: 0, delta: "answered", partial: reply });
			stream.push({ type: "text_end", contentIndex: 0, content: "answered", partial: reply });
			stream.push({ type: "done", reason: "stop", message: reply });
		});

		return stream;
	};

	pi.registerProvider("reply-test", {
		name: "Reply test provider",
		api,
		apiKey: "test-key",
		baseUrl: "http://localhost:0",
		models: [replyModel, slowReplyModel],
		streamSimple,
	});
}
