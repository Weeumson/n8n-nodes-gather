import type { ICredentialType, INodeProperties, Icon } from 'n8n-workflow';

/**
 * One credential instance maps to one Gather Smart Object.
 * Gather has no space-wide API token for Smart Objects; each object has its own
 * webhook URL and `whsec_…` signing secret (copied from the object's menu in Gather).
 */
export class GatherSmartObjectApi implements ICredentialType {
	name = 'gatherSmartObjectApi';

	displayName = 'Gather Smart Object API';

	documentationUrl =
		'https://github.com/gathertown/webhook-objects/blob/main/docs/reference.md';

	icon: Icon = 'file:../nodes/GatherSmartObject/gatherSmartObject.svg';

	properties: INodeProperties[] = [
		{
			displayName: 'Webhook URL',
			name: 'webhookUrl',
			type: 'string',
			required: true,
			default: '',
			placeholder: 'https://…',
			description:
				'HTTPS webhook URL for this Smart Object (from the object menu in Gather). Use one credential per object.',
		},
		{
			displayName: 'Signing Secret',
			name: 'signingSecret',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			placeholder: 'whsec_…',
			description:
				'Per-object signing secret. Must start with whsec_. Never share this value across objects.',
		},
	];
}
