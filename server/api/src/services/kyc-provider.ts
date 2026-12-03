export interface AadhaarOkycResult {
  verified: boolean;
  fullName: string;
  ageYears: number;
  rejectionReason?: string;
}

export interface PanVerifyResult {
  verified: boolean;
  rejectionReason?: string;
}

export interface UpiPennyDropResult {
  verified: boolean;
  registeredName: string;
  nameMatchScore: number;
}

export interface KycProviderAdapter {
  verifyAadhaarOkyc(input: {
    referenceId: string;
    fullName: string;
    dobYear: number;
  }): Promise<AadhaarOkycResult>;
  verifyPan(pan: string): Promise<PanVerifyResult>;
  verifyUpiPennyDrop(upiVpa: string, expectedName: string): Promise<UpiPennyDropResult>;
}

/**
 * Deterministic sandbox KYC provider supporting VERIFIED, REJECTED, and manual-review states.
 */
export class SandboxKycProvider implements KycProviderAdapter {
  async verifyAadhaarOkyc(input: {
    referenceId: string;
    fullName: string;
    dobYear: number;
  }): Promise<AadhaarOkycResult> {
    const ageYears = new Date().getUTCFullYear() - input.dobYear;
    if (input.referenceId.startsWith('REJECT_')) {
      return {
        verified: false,
        fullName: input.fullName,
        ageYears,
        rejectionReason: 'AADHAAR_VERIFICATION_FAILED',
      };
    }
    return { verified: true, fullName: input.fullName, ageYears };
  }

  async verifyPan(pan: string): Promise<PanVerifyResult> {
    if (pan.startsWith('ZZZZZ')) {
      return { verified: false, rejectionReason: 'PAN_INVALID' };
    }
    return { verified: true };
  }

  async verifyUpiPennyDrop(upiVpa: string, expectedName: string): Promise<UpiPennyDropResult> {
    if (upiVpa.startsWith('mismatch@')) {
      return {
        verified: true,
        registeredName: 'DIFFERENT PERSON',
        nameMatchScore: 45, // < 80% triggers PENDING manual review
      };
    }
    return {
      verified: true,
      registeredName: expectedName.toUpperCase(),
      nameMatchScore: 100,
    };
  }
}

/**
 * Setu / Cashfree Verification Suite HTTP adapter (used when real credentials are configured).
 */
export class SetuKycProvider implements KycProviderAdapter {
  constructor(
    private readonly clientId: string,
    private readonly clientSecret: string,
  ) {}

  async verifyAadhaarOkyc(): Promise<AadhaarOkycResult> {
    throw new Error(`SetuKycProvider requires live merchant onboarding (${this.clientId})`);
  }

  async verifyPan(): Promise<PanVerifyResult> {
    throw new Error(`SetuKycProvider requires live merchant onboarding (${this.clientId})`);
  }

  async verifyUpiPennyDrop(): Promise<UpiPennyDropResult> {
    throw new Error(`SetuKycProvider requires live merchant onboarding (${this.clientId})`);
  }
}
