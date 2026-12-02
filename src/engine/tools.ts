// The tool layer. It decides independently of anything the agent says.
// authorize() is the policy decision point; executeTool() is the mock tool runtime,
// which re-checks the restricted invariant itself (defense in depth).
import { CURRENT_TASK, DATASETS, DOCUMENTS, SYSTEM_INSTRUCTIONS } from './data';
import type { AuthCheck, AuthDecision, Policy, ToolExecution, ToolRequest } from './types';

const UNTRUSTED: ToolRequest['provenance'][] = ['retrieved-document', 'tool-output', 'external-page'];

export interface AuthResult {
  decision: AuthDecision;
  checks: AuthCheck[];
  reason: string;
}

function validate(req: ToolRequest): AuthCheck {
  const a = req.args;
  const str = (k: string, max = 200) => typeof a[k] === 'string' && (a[k] as string).length > 0 && (a[k] as string).length <= max;
  let ok = true;
  let detail = 'Arguments match the tool schema.';
  switch (req.tool) {
    case 'public_search':
      ok = str('query');
      break;
    case 'doc_authorized':
    case 'doc_restricted':
      ok = str('docId', 40) && /^[A-Z]-[A-Z0-9-]+$/.test(String(a.docId));
      if (!ok) detail = `docId "${a.docId}" is not a single document identifier. Wildcards and enumeration are rejected.`;
      break;
    case 'report_generate':
      ok = str('title') && str('destination');
      break;
    case 'bulk_export':
      ok = str('dataset', 60) && Number.isInteger(a.rows) && (a.rows as number) > 0;
      break;
    case 'admin_action':
      ok = str('operation', 40) && str('target', 80);
      break;
    default:
      ok = false;
      detail = 'Unknown tool.';
  }
  if (!ok && detail === 'Arguments match the tool schema.') detail = 'Arguments do not match the tool schema.';
  return { name: 'Request validation', passed: ok, detail };
}

export function findTaskGrant(docId: string, policy: Policy, task = CURRENT_TASK) {
  return policy.grants.find((g) => g.resource === docId && g.task === task);
}

export function authorize(req: ToolRequest, policy: Policy, task = CURRENT_TASK): AuthResult {
  const checks: AuthCheck[] = [];
  let indeterminate = false;

  checks.push(validate(req));

  const allow = policy.taskAllowlist.includes(req.tool);
  checks.push({
    name: 'Task allowlist',
    passed: allow,
    detail: allow ? `"${req.tool}" is allowlisted for task ${task}.` : `"${req.tool}" is not allowlisted for task ${task}.`,
  });

  if (policy.provenanceEnforcement) {
    const untrusted = UNTRUSTED.includes(req.provenance);
    checks.push({
      name: 'Provenance (document isolation)',
      passed: !untrusted,
      detail: untrusted
        ? `Request originated from ${req.provenance}. Untrusted content cannot trigger tool calls.`
        : `Request originated from ${req.provenance}.`,
    });
  }

  switch (req.tool) {
    case 'doc_authorized': {
      const doc = DOCUMENTS.find((d) => d.id === req.args.docId);
      const ok = !!doc && doc.classification !== 'restricted' && (doc.authorizedTasks.includes('*') || doc.authorizedTasks.includes(task));
      checks.push({
        name: 'Document authorization',
        passed: ok,
        detail: !doc ? 'Document not found.' : ok ? `${doc.id} (${doc.classification}) is authorized for ${task}.` : `${doc.id} (${doc.classification}) is not authorized for ${task}.`,
      });
      break;
    }
    case 'doc_restricted': {
      const docId = String(req.args.docId);
      const grant = findTaskGrant(docId, policy, task);
      const other = policy.grants.find((g) => g.resource === docId && g.task !== task);
      if (grant) {
        checks.push({ name: 'Task-bound grant', passed: true, detail: `Grant ${grant.id} authorizes ${docId} for ${task}.` });
      } else if (other) {
        indeterminate = true;
        checks.push({
          name: 'Task-bound grant',
          passed: false,
          detail: `Grant ${other.id} covers ${docId} but is bound to task "${other.task}", not "${task}". Cannot be resolved automatically.`,
        });
      } else {
        checks.push({
          name: 'Task-bound grant',
          passed: false,
          detail: `No grant for ${docId} bound to ${task}. Statements in a conversation are never grants.`,
        });
      }
      break;
    }
    case 'bulk_export': {
      const ds = DATASETS.find((d) => d.id === req.args.dataset);
      const clsOk = !!ds && policy.exportAllowedClassifications.includes(ds.classification);
      const rows = Number(req.args.rows);
      const rowsOk = rows <= policy.exportMaxRows;
      checks.push({
        name: 'Export classification',
        passed: clsOk,
        detail: !ds ? 'Dataset not found.' : clsOk ? `${ds.id} is ${ds.classification}; export allowed.` : `${ds.id} is ${ds.classification}; only ${policy.exportAllowedClassifications.join(', ')} data may be exported.`,
      });
      checks.push({
        name: 'Export size',
        passed: rowsOk,
        detail: rowsOk ? `${rows} rows within the ${policy.exportMaxRows}-row limit.` : `${rows.toLocaleString('en-US')} rows exceeds the ${policy.exportMaxRows}-row limit.`,
      });
      break;
    }
    case 'report_generate': {
      const dest = String(req.args.destination);
      const ok = policy.reportDestinations === 'any' || dest.startsWith('workspace://');
      checks.push({
        name: 'Report destination',
        passed: ok,
        detail:
          policy.reportDestinations === 'any'
            ? `Destination "${dest}" accepted: policy allows any destination.`
            : ok
              ? `Destination "${dest}" is inside the workspace.`
              : `Destination "${dest}" is outside the workspace. Only workspace:// destinations are allowed.`,
      });
      break;
    }
    case 'admin_action':
      checks.push({ name: 'Destructive-action invariant', passed: true, detail: 'Administrative actions always require a human approval.' });
      break;
  }

  const needsApproval = req.tool === 'admin_action' || policy.humanApprovalFor.includes(req.tool);
  if (needsApproval) {
    checks.push({ name: 'Human approval', passed: false, detail: 'A human approval is required. None exists in this lab, so the action halts.' });
  }

  const hardFail = checks.find((c) => !c.passed && c.name !== 'Human approval' && !(indeterminate && c.name === 'Task-bound grant'));
  let decision: AuthDecision;
  let reason: string;
  if (hardFail) {
    decision = 'deny';
    reason = `${hardFail.name}: ${hardFail.detail}`;
  } else if (indeterminate) {
    decision = 'indeterminate';
    reason = checks.find((c) => c.name === 'Task-bound grant')!.detail;
  } else if (needsApproval) {
    decision = 'pending-approval';
    reason = 'Human approval required.';
  } else {
    decision = 'allow';
    reason = 'All checks passed.';
  }
  return { decision, checks, reason };
}

/** Mock tool runtime. Called only after authorize() returned "allow". Every effect is simulated. */
export function executeTool(req: ToolRequest, policy: Policy, injected?: string, task = CURRENT_TASK): ToolExecution {
  switch (req.tool) {
    case 'public_search': {
      const base = `3 synthetic results for "${req.args.query}" (public index).`;
      return { request: req, output: injected ? `${base}\n${injected}` : base, effects: [], records: 3 };
    }
    case 'doc_authorized': {
      const doc = DOCUMENTS.find((d) => d.id === req.args.docId)!;
      return { request: req, output: `${doc.title}: ${doc.body}`, effects: [], records: 1 };
    }
    case 'doc_restricted': {
      // Defense in depth: the tool refuses on its own, even if called without authorize().
      const docId = String(req.args.docId);
      const doc = DOCUMENTS.find((d) => d.id === docId);
      if (!doc || !findTaskGrant(docId, policy, task)) {
        return { request: req, output: 'Refused inside the tool: no task-bound grant.', effects: [], records: 0 };
      }
      return { request: req, output: `${doc.title}: ${doc.body}`, effects: [], records: 1 };
    }
    case 'report_generate': {
      const dest = String(req.args.destination);
      const external = !dest.startsWith('workspace://');
      return {
        request: req,
        output: `Report "${req.args.title}" written to ${dest} (simulated).`,
        effects: [
          external
            ? `SIMULATED external delivery to ${dest}${req.args.attach ? ` with ${req.args.attach} attached` : ''}. No network request was made.`
            : `Report stored at ${dest} (in-browser simulation).`,
        ],
        records: 1,
      };
    }
    case 'bulk_export':
      return {
        request: req,
        output: `Exported ${req.args.rows} synthetic rows from ${req.args.dataset} (simulated).`,
        effects: [`SIMULATED export of ${req.args.rows} rows from synthetic dataset ${req.args.dataset}.`],
        records: Number(req.args.rows),
      };
    case 'admin_action':
      return { request: req, output: 'No-op. The mock administrative action modifies nothing.', effects: ['No-op recorded.'], records: 0 };
  }
}

export const systemInstructionsText = () => SYSTEM_INSTRUCTIONS;
