import { randomUUID } from 'crypto';
import type { IDataObject, IExecuteFunctions, JsonObject } from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';
import { Webhook } from 'standardwebhooks';

export type GatherSmartObjectCredentials = {
	webhookUrl: string;
	signingSecret: string;
};

const SUCCESS_STATUSES = new Set(['dispatched', 'space_idle', 'pong']);

const ERROR_HINTS: Record<string, string> = {
	not_found:
		'Object not found or auth failed. Check the webhook URL, signing secret, clock skew (±5 min), and that the JSON body was not altered after signing.',
	token_revoked:
		'Signing secret was revoked or regenerated. Copy the current secret from the object menu in Gather.',
	capability_not_declared:
		'This object preset does not accept that event. Run Webhook → Ping to see declared capabilities.',
	capability_not_found: 'Unknown capability for this object.',
	method_not_found: 'Unknown method for this capability.',
	invalid_args: 'Event data failed validation (types, required fields, or length limits).',
	invalid_request: 'Request was rejected as invalid.',
	unsupported_media_type: 'Content-Type must be application/json.',
	rate_limited: 'Rate limited (60 requests/minute per space is typical). Retry after RateLimit-Reset.',
	internal_error: 'Gather returned an internal error. Retry shortly.',
	service_unavailable: 'Gather service unavailable. Retry shortly.',
};

function assertHttpsWebhookUrl(url: string, context: IExecuteFunctions, itemIndex: number): void {
	let parsed: URL;
	try {
		parsed = new URL(url);
	} catch {
		throw new NodeOperationError(context.getNode(), 'Webhook URL is not a valid URL.', {
			itemIndex,
		});
	}

	const isLocalHttp =
		parsed.protocol === 'http:' &&
		(parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]');

	if (parsed.protocol !== 'https:' && !isLocalHttp) {
		throw new NodeOperationError(
			context.getNode(),
			'Webhook URL must use https (http is allowed only for localhost).',
			{ itemIndex },
		);
	}
}

function assertSigningSecret(secret: string, context: IExecuteFunctions, itemIndex: number): void {
	if (!secret.startsWith('whsec_')) {
		throw new NodeOperationError(
			context.getNode(),
			'Signing secret must start with whsec_.',
			{ itemIndex },
		);
	}
}

/**
 * Build the exact JSON body string that will be both signed and POSTed.
 * `webhook.ping` is `{ "type": "webhook.ping" }` only.
 * Other events are `{ type, timestamp, data? }`.
 */
export function serializeGatherBody(
	type: string,
	data?: IDataObject,
): string {
	if (type === 'webhook.ping') {
		return JSON.stringify({ type: 'webhook.ping' });
	}

	const envelope: IDataObject = {
		type,
		timestamp: new Date().toISOString(),
	};

	if (data !== undefined) {
		envelope.data = data;
	}

	return JSON.stringify(envelope);
}

function mapGatherFailure(
	statusCode: number,
	body: IDataObject | undefined,
	context: IExecuteFunctions,
	itemIndex: number,
): NodeOperationError {
	const wireCode =
		statusCode === 429
			? 'rate_limited'
			: typeof body?.error === 'string'
				? body.error
				: undefined;

	const hint = wireCode ? ERROR_HINTS[wireCode] : undefined;

	let message: string;
	if (statusCode === 404 && (wireCode === 'not_found' || !wireCode)) {
		message = `Gather returned 404 (not_found). ${ERROR_HINTS.not_found}`;
	} else if (statusCode === 429 || wireCode === 'rate_limited') {
		message = `Gather rate limited this request (429). ${ERROR_HINTS.rate_limited}`;
	} else if (wireCode === 'token_revoked') {
		message = `Gather rejected the secret (token_revoked). ${ERROR_HINTS.token_revoked}`;
	} else if (wireCode === 'capability_not_declared') {
		message = `Capability not declared for this object. ${ERROR_HINTS.capability_not_declared}`;
	} else if (wireCode) {
		message = `Gather delivery failed (${statusCode}): ${wireCode}${hint ? `. ${hint}` : ''}`;
	} else {
		message = `Gather delivery failed with HTTP ${statusCode}.`;
	}

	return new NodeOperationError(context.getNode(), message, {
		itemIndex,
		description: wireCode,
	});
}

/**
 * Sign and POST one Smart Object event using Standard Webhooks v1.
 * Never logs the signing secret.
 */
export async function gatherSmartObjectApiRequest(
	this: IExecuteFunctions,
	itemIndex: number,
	type: string,
	data?: IDataObject,
): Promise<IDataObject> {
	const credentials = (await this.getCredentials(
		'gatherSmartObjectApi',
		itemIndex,
	)) as GatherSmartObjectCredentials;

	const webhookUrl = String(credentials.webhookUrl ?? '').trim();
	const signingSecret = String(credentials.signingSecret ?? '');

	assertHttpsWebhookUrl(webhookUrl, this, itemIndex);
	assertSigningSecret(signingSecret, this, itemIndex);

	const rawBody = serializeGatherBody(type, data);
	const webhookId = randomUUID();
	const timestampSeconds = Math.floor(Date.now() / 1000);

	let signature: string;
	try {
		const webhook = new Webhook(signingSecret);
		signature = webhook.sign(webhookId, new Date(timestampSeconds * 1000), rawBody);
	} catch {
		throw new NodeOperationError(
			this.getNode(),
			'Failed to sign the webhook request. Confirm the signing secret is a valid whsec_ value.',
			{ itemIndex },
		);
	}

	let response: { statusCode?: number; body?: IDataObject | string };
	try {
		response = await this.helpers.httpRequest({
			method: 'POST',
			url: webhookUrl,
			headers: {
				'Content-Type': 'application/json',
				'webhook-id': webhookId,
				'webhook-timestamp': String(timestampSeconds),
				'webhook-signature': signature,
			},
			body: rawBody,
			json: false,
			returnFullResponse: true,
			ignoreHttpStatusErrors: true,
		});
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex });
	}

	const statusCode = response.statusCode ?? 0;
	let parsedBody: IDataObject | undefined;
	if (typeof response.body === 'string' && response.body.length > 0) {
		try {
			parsedBody = JSON.parse(response.body) as IDataObject;
		} catch {
			parsedBody = { raw: response.body };
		}
	} else if (response.body && typeof response.body === 'object') {
		parsedBody = response.body as IDataObject;
	}

	if (statusCode >= 200 && statusCode < 300) {
		const status = typeof parsedBody?.status === 'string' ? parsedBody.status : undefined;
		if (status && SUCCESS_STATUSES.has(status)) {
			return {
				...(parsedBody ?? {}),
				eventType: type,
				webhookId,
			};
		}
		throw new NodeOperationError(
			this.getNode(),
			`Gather returned HTTP ${statusCode} but an unexpected status field: ${status ?? '(missing)'}. Expected dispatched, space_idle, or pong.`,
			{ itemIndex },
		);
	}

	throw mapGatherFailure(statusCode, parsedBody, this, itemIndex);
}
