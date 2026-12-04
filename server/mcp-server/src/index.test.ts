import assert from 'node:assert/strict';
import { OpsCopilot, RozoraMcpTools } from './index.js';

async function run(): Promise<void> {
  const logs: Array<{ actorId: string; actorType: string; action: string; targetId?: string }> = [];

  const tools = new RozoraMcpTools(
    {
      getShiftById: async (id) => ({
        id,
        title: 'Picker Shift',
        status: 'OPEN',
        slotsTotal: 3,
        slotsFilled: 1,
      }),
      listOpenDisputes: async () => [
        { id: 'd1', bookingId: 'b1', reason: 'Late check-in', createdAt: '2026-12-05T10:00:00Z' },
      ],
    },
    {
      log: async (entry) => {
        logs.push(entry);
      },
    },
  );

  const shift = await tools.getShiftSummary('s1');
  assert.equal(shift?.id, 's1');

  const draft = await tools.draftDisputeResponse('d1', 'Approve partial payout');
  assert.equal(draft.draftOnly, true);

  const triage = await tools.triageOpenDisputes();
  assert.equal(triage.count, 1);

  assert.equal(logs.length, 3);
  assert.ok(logs.every((l) => l.actorType === 'MCP_AGENT'));

  const copilot = new OpsCopilot(tools);
  const brief = await copilot.generateOpsBrief();
  assert.equal(brief.openDisputeCount, 1);

  const proposal = copilot.proposeAction({
    action: 'RESOLVE_DISPUTE',
    targetId: 'd1',
    reason: 'Verified check-in logs',
  });
  assert.equal(proposal.requiresHumanApproval, true);
  assert.equal(proposal.approvedByAdminId, null);
}

void run();
