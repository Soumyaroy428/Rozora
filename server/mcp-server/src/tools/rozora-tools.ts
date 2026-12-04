export interface McpAuditLogger {
  log(entry: {
    actorId: string;
    actorType: 'MCP_AGENT';
    action: string;
    targetId?: string;
  }): Promise<void>;
}

export interface McpShiftRepository {
  getShiftById(shiftId: string): Promise<{
    id: string;
    title: string;
    status: string;
    slotsTotal: number;
    slotsFilled: number;
  } | null>;
  listOpenDisputes(): Promise<
    Array<{ id: string; bookingId: string; reason: string; createdAt: string }>
  >;
}

export class RozoraMcpTools {
  constructor(
    private readonly repo: McpShiftRepository,
    private readonly auditLogger: McpAuditLogger,
    private readonly agentId = 'rozora-mcp-agent',
  ) {}

  async getShiftSummary(shiftId: string) {
    const shift = await this.repo.getShiftById(shiftId);
    await this.auditLogger.log({
      actorId: this.agentId,
      actorType: 'MCP_AGENT',
      action: 'MCP_GET_SHIFT_SUMMARY',
      targetId: shiftId,
    });
    return shift;
  }

  async draftDisputeResponse(disputeId: string, suggestedResolution: string) {
    await this.auditLogger.log({
      actorId: this.agentId,
      actorType: 'MCP_AGENT',
      action: 'MCP_DRAFT_DISPUTE_RESPONSE',
      targetId: disputeId,
    });
    return {
      disputeId,
      draftOnly: true,
      suggestedResolution,
    };
  }

  async triageOpenDisputes() {
    const disputes = await this.repo.listOpenDisputes();
    await this.auditLogger.log({
      actorId: this.agentId,
      actorType: 'MCP_AGENT',
      action: 'MCP_TRIAGE_OPEN_DISPUTES',
    });
    return {
      count: disputes.length,
      disputes,
    };
  }
}
