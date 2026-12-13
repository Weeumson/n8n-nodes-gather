import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { gatherSmartObjectApiRequest } from './GenericFunctions';

export class GatherSmartObject implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Gather Smart Object',
		name: 'gatherSmartObject',
		icon: 'file:gatherSmartObject.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["resource"] + ": " + $parameter["operation"]}}',
		description:
			'Send signed events to a Gather 2.0 Smart Object (unofficial community node)',
		defaults: {
			name: 'Gather Smart Object',
		},
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		credentials: [
			{
				name: 'gatherSmartObjectApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Activity', value: 'activity' },
					{ name: 'Counter', value: 'counter' },
					{ name: 'Info', value: 'info' },
					{ name: 'Signal', value: 'signal' },
					{ name: 'Status', value: 'status' },
					{ name: 'Switch', value: 'switch' },
					{ name: 'Variant', value: 'variant' },
					{ name: 'Webhook', value: 'webhook' },
				],
				default: 'webhook',
			},

			// Webhook
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['webhook'] } },
				options: [
					{
						name: 'Ping',
						value: 'ping',
						action: 'Ping the smart object',
						description: 'Verify URL and secret; returns preset, capabilities, and colors',
					},
				],
				default: 'ping',
			},

			// Info
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['info'] } },
				options: [
					{
						name: 'Set',
						value: 'set',
						action: 'Set info name and description',
						description: 'Update the object display name and/or description',
					},
				],
				default: 'set',
			},
			{
				displayName: 'Name',
				name: 'name',
				type: 'string',
				default: '',
				displayOptions: { show: { resource: ['info'], operation: ['set'] } },
				description: 'Display name (max 120 characters). Leave empty to omit.',
			},
			{
				displayName: 'Description',
				name: 'description',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				displayOptions: { show: { resource: ['info'], operation: ['set'] } },
				description: 'Description text (max 2000 characters). Leave empty to omit.',
			},

			// Variant
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['variant'] } },
				options: [
					{
						name: 'Set',
						value: 'set',
						action: 'Set variant color',
						description: 'Switch to a color variant (use Ping to discover colors)',
					},
				],
				default: 'set',
			},
			{
				displayName: 'Color',
				name: 'color',
				type: 'string',
				required: true,
				default: '',
				displayOptions: { show: { resource: ['variant'], operation: ['set'] } },
				description: 'Color name accepted by this object (from Ping → colors)',
			},

			// Switch
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['switch'] } },
				options: [
					{
						name: 'Set State',
						value: 'setState',
						action: 'Set switch state',
						description: 'Set the switch on or off',
					},
					{
						name: 'Toggle',
						value: 'toggle',
						action: 'Toggle switch state',
						description: 'Flip the current switch value',
					},
				],
				default: 'setState',
			},
			{
				displayName: 'On',
				name: 'on',
				type: 'boolean',
				default: true,
				displayOptions: { show: { resource: ['switch'], operation: ['setState'] } },
				description: 'Whether the switch should be on',
			},

			// Counter
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['counter'] } },
				options: [
					{ name: 'Set', value: 'set', action: 'Set counter value', description: 'Set an absolute non-negative count' },
					{ name: 'Increment', value: 'increment', action: 'Increment counter', description: 'Add to the counter (default by 1)' },
					{ name: 'Decrement', value: 'decrement', action: 'Decrement counter', description: 'Subtract from the counter (clamped at 0)' },
					{ name: 'Reset', value: 'reset', action: 'Reset counter', description: 'Clear the counter back to unset' },
				],
				default: 'increment',
			},
			{
				displayName: 'Count',
				name: 'count',
				type: 'number',
				typeOptions: { minValue: 0 },
				required: true,
				default: 0,
				displayOptions: { show: { resource: ['counter'], operation: ['set'] } },
				description: 'Absolute count (integer ≥ 0)',
			},
			{
				displayName: 'By',
				name: 'by',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 1,
				displayOptions: {
					show: { resource: ['counter'], operation: ['increment', 'decrement'] },
				},
				description: 'Amount to change by (positive integer, default 1)',
			},

			// Status
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['status'] } },
				options: [
					{ name: 'Set', value: 'set', action: 'Set status state', description: 'Set indicator to off, on, question, alert, or working' },
					{ name: 'Reset', value: 'reset', action: 'Reset status', description: 'Return status to off' },
				],
				default: 'set',
			},
			{
				displayName: 'State',
				name: 'state',
				type: 'options',
				required: true,
				options: [
					{ name: 'Off', value: 'off' },
					{ name: 'On', value: 'on' },
					{ name: 'Question', value: 'question' },
					{ name: 'Alert', value: 'alert' },
					{ name: 'Working', value: 'working' },
				],
				default: 'on',
				displayOptions: { show: { resource: ['status'], operation: ['set'] } },
			},

			// Signal
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['signal'] } },
				options: [
					{ name: 'Set', value: 'set', action: 'Set signal state', description: 'Set signal to off, on, or alert' },
					{ name: 'Reset', value: 'reset', action: 'Reset signal', description: 'Return signal to off' },
				],
				default: 'set',
			},
			{
				displayName: 'State',
				name: 'state',
				type: 'options',
				required: true,
				options: [
					{ name: 'Off', value: 'off' },
					{ name: 'On', value: 'on' },
					{ name: 'Alert', value: 'alert' },
				],
				default: 'on',
				displayOptions: { show: { resource: ['signal'], operation: ['set'] } },
			},

			// Activity
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['activity'] } },
				options: [
					{
						name: 'Add',
						value: 'add',
						action: 'Add activity entry',
						description: 'Add or update a feed entry (guest-visible in the object popover)',
					},
					{
						name: 'Remove',
						value: 'remove',
						action: 'Remove activity entry',
						description: 'Remove a feed entry by id',
					},
					{
						name: 'Clear',
						value: 'clear',
						action: 'Clear activity feed',
						description: 'Empty the activity feed',
					},
				],
				default: 'add',
			},
			{
				displayName: 'ID',
				name: 'id',
				type: 'string',
				required: true,
				default: '',
				displayOptions: {
					show: { resource: ['activity'], operation: ['add', 'remove'] },
				},
				description: 'Stable entry id (max 128). Re-sending the same id updates the entry.',
			},
			{
				displayName: 'Text',
				name: 'text',
				type: 'string',
				required: true,
				default: '',
				displayOptions: { show: { resource: ['activity'], operation: ['add'] } },
				description:
					'Feed text (max 500). Activity feeds are visible to guests in the object details popover.',
			},
			{
				displayName: 'URL',
				name: 'url',
				type: 'string',
				default: '',
				displayOptions: { show: { resource: ['activity'], operation: ['add'] } },
				description: 'Optional http(s) URL (max 2048). Favicon is derived from the host.',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
			try {
				const resource = this.getNodeParameter('resource', itemIndex) as string;
				const operation = this.getNodeParameter('operation', itemIndex) as string;

				const { type, data } = buildEvent(this, resource, operation, itemIndex);
				const response = await gatherSmartObjectApiRequest.call(this, itemIndex, type, data);

				returnData.push({
					json: response,
					pairedItem: { item: itemIndex },
				});
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: {
							error: error instanceof Error ? error.message : String(error),
						},
						pairedItem: { item: itemIndex },
					});
					continue;
				}
				throw error;
			}
		}

		return [returnData];
	}
}

function buildEvent(
	context: IExecuteFunctions,
	resource: string,
	operation: string,
	itemIndex: number,
): { type: string; data?: IDataObject } {
	if (resource === 'webhook' && operation === 'ping') {
		return { type: 'webhook.ping' };
	}

	if (resource === 'info' && operation === 'set') {
		const name = (context.getNodeParameter('name', itemIndex, '') as string).trim();
		const description = (context.getNodeParameter('description', itemIndex, '') as string).trim();
		const data: IDataObject = {};
		if (name) data.name = name;
		if (description) data.description = description;
		if (Object.keys(data).length === 0) {
			throw new NodeOperationError(
				context.getNode(),
				'Provide at least one of Name or Description for Info → Set.',
				{ itemIndex },
			);
		}
		return { type: 'info.set', data };
	}

	if (resource === 'variant' && operation === 'set') {
		const color = (context.getNodeParameter('color', itemIndex) as string).trim();
		if (!color) {
			throw new NodeOperationError(context.getNode(), 'Color is required for Variant → Set.', {
				itemIndex,
			});
		}
		return { type: 'variant.set', data: { color } };
	}

	if (resource === 'switch') {
		if (operation === 'setState') {
			const on = context.getNodeParameter('on', itemIndex) as boolean;
			return { type: 'switch.set_state', data: { on } };
		}
		if (operation === 'toggle') {
			return { type: 'switch.toggle' };
		}
	}

	if (resource === 'counter') {
		if (operation === 'set') {
			const count = context.getNodeParameter('count', itemIndex) as number;
			return { type: 'counter.set', data: { count } };
		}
		if (operation === 'increment' || operation === 'decrement') {
			const by = context.getNodeParameter('by', itemIndex, 1) as number;
			const data: IDataObject = {};
			if (by !== 1) data.by = by;
			return {
				type: operation === 'increment' ? 'counter.increment' : 'counter.decrement',
				data: Object.keys(data).length ? data : { by: 1 },
			};
		}
		if (operation === 'reset') {
			return { type: 'counter.reset' };
		}
	}

	if (resource === 'status') {
		if (operation === 'set') {
			const state = context.getNodeParameter('state', itemIndex) as string;
			return { type: 'status.set', data: { state } };
		}
		if (operation === 'reset') {
			return { type: 'status.reset' };
		}
	}

	if (resource === 'signal') {
		if (operation === 'set') {
			const state = context.getNodeParameter('state', itemIndex) as string;
			return { type: 'signal.set', data: { state } };
		}
		if (operation === 'reset') {
			return { type: 'signal.reset' };
		}
	}

	if (resource === 'activity') {
		if (operation === 'add') {
			const id = (context.getNodeParameter('id', itemIndex) as string).trim();
			const text = (context.getNodeParameter('text', itemIndex) as string).trim();
			const url = (context.getNodeParameter('url', itemIndex, '') as string).trim();
			const data: IDataObject = { id, text };
			if (url) data.url = url;
			return { type: 'activity.add', data };
		}
		if (operation === 'remove') {
			const id = (context.getNodeParameter('id', itemIndex) as string).trim();
			return { type: 'activity.remove', data: { id } };
		}
		if (operation === 'clear') {
			return { type: 'activity.clear' };
		}
	}

	throw new NodeOperationError(
		context.getNode(),
		`Unsupported resource/operation: ${resource}/${operation}`,
		{ itemIndex },
	);
}
