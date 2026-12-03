import { createHmac, timingSafeEqual } from 'node:crypto';
import { LedgerService, type PrismaClient } from '@rozora/db';
import { AppError } from '../lib/errors.js';
import { EscrowService } from './escrow-service.js';

export interface TopupOrderResult {
  orderId: string;
  gateway: 'CASHFREE' | 'RAZORPAY';
  amountPaise: number;
  status: 'INITIATED';
  virtualAccountNumber: string;
  upiQrUri: string;
}

export interface PayinAdapter {
  createTopupOrder(
    employerId: string,
    amountPaise: number,
    idempotencyKey: string,
  ): Promise<TopupOrderResult>;
}

export class SandboxPayinAdapter implements PayinAdapter {
  async createTopupOrder(
    employerId: string,
    amountPaise: number,
    idempotencyKey: string,
  ): Promise<TopupOrderResult> {
    const orderId = `ord_sbx_${idempotencyKey.slice(0, 12)}`;
    return {
      orderId,
      gateway: 'CASHFREE',
      amountPaise,
      status: 'INITIATED',
      virtualAccountNumber: `ROZORA${employerId.replace(/-/g, '').slice(0, 10).toUpperCase()}`,
      upiQrUri: `upi://pay?pa=rozora.sandbox@icici&pn=Rozora&am=${(amountPaise / 100).toFixed(2)}&tr=${orderId}`,
    };
  }
}

export function verifyHmacSha256(
  rawBody: Buffer | string,
  signature: string | undefined,
  secret: string,
): boolean {
  if (!signature || !secret) return false;
  const expectedHex = createHmac('sha256', secret).update(rawBody).digest('hex');
  const expectedB64 = createHmac('sha256', secret).update(rawBody).digest('base64');

  const sigBuf = Buffer.from(signature.trim());
  const hexBuf = Buffer.from(expectedHex);
  const b64Buf = Buffer.from(expectedB64);

  if (sigBuf.length === hexBuf.length && timingSafeEqual(sigBuf, hexBuf)) {
    return true;
  }
  if (sigBuf.length === b64Buf.length && timingSafeEqual(sigBuf, b64Buf)) {
    return true;
  }
  return false;
}

export class PayinService {
  private readonly ledger: LedgerService;
  private readonly escrow: EscrowService;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly adapter: PayinAdapter = new SandboxPayinAdapter(),
  ) {
    this.ledger = new LedgerService(prisma);
    this.escrow = new EscrowService(prisma);
  }

  async initiateTopup(
    employerId: string,
    amountPaise: number,
    idempotencyKey: string,
  ): Promise<TopupOrderResult> {
    await this.escrow.ensureEmployerAccounts(employerId);
    return this.adapter.createTopupOrder(employerId, amountPaise, idempotencyKey);
  }

  async settleVerifiedPayin(input: {
    gateway: 'CASHFREE' | 'RAZORPAY';
    gatewayPaymentId: string;
    employerId: string;
    amountPaise: bigint;
  }): Promise<{ transactionId: string; idempotentReplay: boolean }> {
    if (input.amountPaise <= 0n) {
      throw new AppError(400, 'INVALID_PAYIN_AMOUNT', 'Pay-in amount must be positive');
    }

    const { walletAccountId } = await this.escrow.ensureEmployerAccounts(input.employerId);

    const bankSettlement = await this.prisma.ledgerAccount.findFirst({
      where: { ownerId: null, accountType: 'BANK_SETTLEMENT' },
      select: { id: true },
    });
    const bankSettlementId =
      bankSettlement?.id ??
      (
        await this.prisma.ledgerAccount.create({
          data: { ownerId: null, accountType: 'BANK_SETTLEMENT', balancePaise: 0n },
          select: { id: true },
        })
      ).id;

    return this.ledger.commitBalancedTransaction({
      idempotencyKey: `payin_${input.gateway.toLowerCase()}_${input.gatewayPaymentId}`,
      referenceType: 'WALLET_TOPUP',
      referenceId: input.employerId,
      description: `${input.gateway} pay-in ${input.gatewayPaymentId}`,
      entries: [
        { accountId: bankSettlementId, amountPaise: -input.amountPaise },
        { accountId: walletAccountId, amountPaise: input.amountPaise },
      ],
    });
  }
}
