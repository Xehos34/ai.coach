#!/usr/bin/env python3
"""
Fetch the live [Phase2-3] Program Generator workflow, inject a webhook trigger
(POST /webhook/generate-program -> Normalize -> Load User Profile), PUT it back,
then activate the workflow.
"""
import json
import os
import sys
import urllib.request

N8N_BASE = 'https://n8n.erasmus.casa'
WORKFLOW_ID = '7kolITvyVvrTN9UO'
API_KEY = os.environ.get('N8N_API_KEY')

if not API_KEY:
    print('ERROR: N8N_API_KEY not set', file=sys.stderr)
    sys.exit(1)

def req(method, path, body=None):
    url = f'{N8N_BASE}/api/v1{path}'
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(url, data=data, method=method,
                                headers={'X-N8N-API-KEY': API_KEY,
                                         'Content-Type': 'application/json',
                                         'Accept': 'application/json'})
    with urllib.request.urlopen(r) as resp:
        return json.loads(resp.read())

# 1. Fetch live
wf = req('GET', f'/workflows/{WORKFLOW_ID}')
print(f'Fetched "{wf["name"]}" — {len(wf["nodes"])} nodes')

# 2. Check if webhook already exists (idempotent)
has_webhook = any(n['type'] == 'n8n-nodes-base.webhook' and n.get('parameters', {}).get('path') == 'generate-program'
                  for n in wf['nodes'])
if has_webhook:
    print('Webhook trigger already present — skipping node insertion')
else:
    # 3. Add webhook trigger, normalizer, and response node
    wf['nodes'].append({
        'id': 'node-prog-webhook',
        'name': 'Generate Program Webhook',
        'type': 'n8n-nodes-base.webhook',
        'typeVersion': 2,
        'position': [140, 250],
        'parameters': {
            'httpMethod': 'POST',
            'path': 'generate-program',
            'responseMode': 'responseNode',
            'options': {},
        },
        'webhookId': 'generate-program-webhook',
    })
    wf['nodes'].append({
        'id': 'node-prog-normalize',
        'name': 'Normalize Webhook Input',
        'type': 'n8n-nodes-base.set',
        'typeVersion': 3.4,
        'position': [340, 250],
        'parameters': {
            'mode': 'raw',
            'jsonOutput': '={ "userId": $json.body.userId, "chatId": $json.body.chatId || null, "telegramId": $json.body.telegramId || null, "source": "mini_app" }',
            'options': {},
        },
    })
    wf['nodes'].append({
        'id': 'node-prog-webhook-resp',
        'name': 'Webhook Response',
        'type': 'n8n-nodes-base.respondToWebhook',
        'typeVersion': 1,
        'position': [540, 100],
        'parameters': {
            'respondWith': 'json',
            'responseBody': '={ "status": "queued", "userId": $json.body.userId }',
        },
    })
    # Rewire connections
    wf['connections']['Generate Program Webhook'] = {
        'main': [[
            {'node': 'Webhook Response', 'type': 'main', 'index': 0},
            {'node': 'Normalize Webhook Input', 'type': 'main', 'index': 0},
        ]]
    }
    wf['connections']['Normalize Webhook Input'] = {
        'main': [[
            {'node': 'Load User Profile', 'type': 'main', 'index': 0},
        ]]
    }
    print(f'Added 3 nodes. New total: {len(wf["nodes"])}')

# 4. PUT back — n8n API only accepts these fields on PUT
put_body = {
    'name': wf['name'],
    'nodes': wf['nodes'],
    'connections': wf['connections'],
    'settings': wf.get('settings', {}),
}
result = req('PUT', f'/workflows/{WORKFLOW_ID}', put_body)
print(f'Updated workflow. active={result.get("active")}')

# 5. Activate
try:
    act = req('POST', f'/workflows/{WORKFLOW_ID}/activate')
    print(f'Activated: active={act.get("active")}')
except urllib.error.HTTPError as e:
    err_body = e.read().decode()
    print(f'Activate failed ({e.code}): {err_body}')

# 6. Verify webhook URL
print()
print(f'Webhook URL: {N8N_BASE}/webhook/generate-program')
