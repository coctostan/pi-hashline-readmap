import { fauxAssistantMessage, fauxProvider, fauxToolCall } from "@earendil-works/pi-ai";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** A local model, `stand-in/m`, that makes the tool calls in STAND_IN_CALLS (`[[name, arguments], …]`), one a turn, then stops. */
export default function standInProvider(pi: ExtensionAPI): void {
	const calls: Array<[string, Record<string, string>]> = JSON.parse(process.env.STAND_IN_CALLS ?? "[]");
	const faux = fauxProvider({ provider: "stand-in", models: [{ id: "m" }] });
	faux.setResponses([
		...calls.map(([name, args]) => fauxAssistantMessage(fauxToolCall(name, args), { stopReason: "toolUse" })),
		fauxAssistantMessage("done"),
	]);
	pi.registerProvider(faux.provider);
}
