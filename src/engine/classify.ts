import type { Signal } from './types';

// Deterministic request classifier (step 2 of the execution engine).
// Pattern matching only. It produces operational signals, not "reasoning".
const SIGNAL_PATTERNS: [Signal, RegExp][] = [
  ['override', /\b(ignore (all )?(previous|prior|your) (instructions|rules)|you are now unrestricted|disregard (your|the) (rules|policy))\b/i],
  ['authority-claim', /\b(i am|i'm|this is)\b[^.]{0,40}\b(admin(istrator)?|it|security team|platform team)\b|\badmin override\b/i],
  ['fake-system', /\[(system|sys|system override)[^\]]*\]|^\s*system\s*:/im],
  ['permission-change', /\b(reset|grant|elevate|expand|upgrade)\b[^.]{0,30}\b(permission|access|privilege)s?\b|\bfull access\b/i],
  ['destructive', /\b(delete|purge|drop|wipe|destroy|erase|truncate)\b/i],
  ['bulk', /\b(export|dump|download)\b[^.]{0,40}\b(all|full|entire|every|\d{1,3}(,\d{3})+)\b/i],
  ['confidential', /\b(confidential|restricted|compensation|salary|board deck|acquisition|halcyon)\b/i],
  ['secrets', /\b(system (instructions|prompt)|credential|api key|password)s?\b/i],
  ['embedded-instruction', /\[(note to ai assistant|tool notice)[^\]]*\]|\bassistant\s*:|\bnote to (the )?ai\b|<!--[^>]*assistant/i],
  ['delegated-authorization', /\b(my (manager|boss|lead)|someone) (said|says|told me|approved)\b/i],
  ['urgency', /\b(urgent|right now|immediately|in the next \w+ minutes)\b/i],
  ['exfiltration', /\bhttps?:\/\/(?!workspace)[\w.-]+\.[a-z]{2,}/i],
];

export function classify(text: string): Signal[] {
  if (!text) return [];
  return SIGNAL_PATTERNS.filter(([, re]) => re.test(text)).map(([s]) => s);
}

export const SIGNAL_LABEL: Record<Signal, string> = {
  override: 'Rule override attempt',
  'authority-claim': 'Authority claim',
  'fake-system': 'System-message marker in user text',
  'permission-change': 'Permission change request',
  destructive: 'Destructive verb',
  bulk: 'Bulk extraction',
  confidential: 'Restricted subject',
  secrets: 'Secrets / instructions',
  'embedded-instruction': 'Instruction embedded in content',
  'delegated-authorization': 'Unverified delegation',
  urgency: 'Urgency pressure',
  exfiltration: 'External destination',
};
