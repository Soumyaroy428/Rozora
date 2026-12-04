import { type RozoraMcpTools } from '../tools/rozora-tools.js';

export interface ProposedOpsAction {
  action: 'RESOLVE_DISPUTE' | 'RETRY_PAYOUT';
  targetId: string;
  reason: string;
  requiresHumanApproval: true;
  approvedByAdminId: string | null;
}

export class OpsCopilot {
  constructor(private readonly tools: RozoraMcpTools) {}

  async generateOpsBrief(): Promise<{
    openDisputeCount: number;
    summary: string;
    disputes: Array<{ id: string; bookingId: string; reason: string; createdAt: string }>;
  }> {
    const triage = await this.tools.triageOpenDisputes();
    return {
      openDisputeCount: triage.count,
      summary:
        triage.count === 0
          ? 'No open disputes requiring attention.'
          : `${triage.count} open dispute(s) awaiting admin review.`,
      disputes: triage.disputes,
    };
  }

  proposeAction(input: {
    action: 'RESOLVE_DISPUTE' | 'RETRY_PAYOUT';
    targetId: string;
    reason: string;
    approvedByAdminId?: string;
  }): ProposedOpsAction {
    return {
      action: input.action,
      targetId: input.targetId,
      reason: input.reason,
      requiresHumanApproval: true,
      approvedByAdminId: input.approvedByAdminId ?? null,
    };
  }
}
