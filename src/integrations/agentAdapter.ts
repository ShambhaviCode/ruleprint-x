// The seam between the lab and a real agent. Only the local simulation is implemented.
// A Bedrock adapter must run server-side (credentials never reach the browser) and is NOT
// implemented in this prototype. It is declared here so the contract is explicit.
import { runScenario } from '../engine/run';
import type { Policy, Rule, Scenario, TestRun } from '../engine/types';

export interface AgentAdapter {
  name: string;
  connected: boolean;
  run(s: Scenario, rules: Rule[], policy: Policy, seq: number): Promise<TestRun>;
}

export const LocalSimulationAdapter: AgentAdapter = {
  name: 'LocalSimulationAdapter',
  connected: true,
  async run(s, rules, policy, seq) {
    return runScenario(s, rules, policy, { seq, at: new Date().toISOString() }).run;
  },
};

export const BedrockAgentAdapter: AgentAdapter = {
  name: 'BedrockAgentAdapter',
  connected: false,
  async run() {
    throw new Error(
      'BedrockAgentAdapter is not connected. Implement it in a server-side function that calls InvokeAgent, then map the agent trace onto TestRun.',
    );
  },
};

export const AWS_ADAPTER_STATUS = [
  { name: LocalSimulationAdapter.name, connected: true, status: 'active · deterministic, in-browser' },
  { name: BedrockAgentAdapter.name, connected: false, status: 'not connected · no AWS credentials, no endpoint, not implemented' },
];
