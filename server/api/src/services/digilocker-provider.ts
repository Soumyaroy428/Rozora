import { AppError } from '../lib/errors.js';

export type GenderValue = 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';
export type DocumentCategoryValue = 'IDENTITY' | 'ADDRESS' | 'EDUCATION' | 'STUDENT';

export interface DigiLockerDocumentRecord {
  category: DocumentCategoryValue;
  displayName: string;
  documentSource: 'DIGILOCKER_ISSUED' | 'DIGILOCKER_UPLOADED';
  issuerName?: string;
  issuerDocumentReference?: string;
  doctype?: string;
}

export interface DigiLockerProfileDraft {
  digilockerId: string;
  fullName?: string;
  dobYear?: number;
  gender?: GenderValue;
  addressLine?: string;
  city?: string;
  state?: string;
  pincode?: string;
  eaadhaarVerified: boolean;
  supportedDocuments: string[];
  documents?: DigiLockerDocumentRecord[];
}

export function classifyDigiLockerCategory(doctype?: string, name?: string): DocumentCategoryValue {
  const token = `${doctype ?? ''} ${name ?? ''}`.toUpperCase();
  if (
    token.includes('STUID') ||
    token.includes('STUDENT') ||
    token.includes('BONAFIDE') ||
    token.includes('COLLEGE') ||
    token.includes('ENROL')
  ) {
    return 'STUDENT';
  }
  if (
    token.includes('MARK') ||
    token.includes('DEGREE') ||
    token.includes('SSCER') ||
    token.includes('HSCER') ||
    token.includes('XMARK') ||
    token.includes('XIIMK') ||
    token.includes('CERT') ||
    token.includes('DIPLOMA')
  ) {
    return 'EDUCATION';
  }
  if (token.includes('ADDR') || token.includes('DOMICILE') || token.includes('RESID')) {
    return 'ADDRESS';
  }
  return 'IDENTITY';
}

export interface DigiLockerProviderAdapter {
  readonly mode: 'meripehchaan' | 'sandbox' | 'unconfigured';
  buildAuthorizeUrl(input: { state: string; codeChallenge: string; redirectUri: string }): string;
  exchangeCode(input: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<DigiLockerProfileDraft>;
}

const DEFAULT_AUTHORIZE_URL = 'https://digilocker.meripehchaan.gov.in/public/oauth2/1/authorize';
const DEFAULT_TOKEN_URL = 'https://digilocker.meripehchaan.gov.in/public/oauth2/2/token';
const DEFAULT_API_BASE_URL = 'https://digilocker.meripehchaan.gov.in/public/oauth2/2';

function cleanValue(raw?: string): string {
  const trimmed = raw?.trim() ?? '';
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseDobYear(raw: unknown): number | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  // DigiLocker token responses use YYYY-MM-DD, DD-MM-YYYY, or DD/MM/YYYY
  const ymd = /^(\d{4})[-/]/.exec(trimmed);
  const dmy = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(trimmed);
  const year = ymd ? Number.parseInt(ymd[1]!, 10) : dmy ? Number.parseInt(dmy[3]!, 10) : NaN;
  if (Number.isInteger(year) && year >= 1940 && year <= 2020) {
    return year;
  }
  return undefined;
}

function parseGender(raw: unknown): GenderValue | undefined {
  if (typeof raw !== 'string') return undefined;
  const normalized = raw.trim().toUpperCase();
  if (normalized === 'M' || normalized === 'MALE') return 'MALE';
  if (normalized === 'F' || normalized === 'FEMALE') return 'FEMALE';
  if (normalized === 'O' || normalized === 'T' || normalized === 'OTHER') return 'OTHER';
  return undefined;
}

function readXmlAttr(xml: string, attr: string): string | undefined {
  const match = new RegExp(`\\b${attr}="([^"]*)"`, 'i').exec(xml);
  const value = match?.[1]
    ?.replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .trim();
  return value ? value : undefined;
}

function parseEaadhaarAddress(xml: string): {
  addressLine?: string;
  city?: string;
  state?: string;
  pincode?: string;
} {
  const poaMatch = /<Poa\b[^>]*>/i.exec(xml);
  if (!poaMatch) return {};
  const poa = poaMatch[0];
  const parts = [
    readXmlAttr(poa, 'house'),
    readXmlAttr(poa, 'street'),
    readXmlAttr(poa, 'lm'),
    readXmlAttr(poa, 'loc'),
    readXmlAttr(poa, 'vtc'),
  ].filter(Boolean);
  const city = readXmlAttr(poa, 'dist') ?? readXmlAttr(poa, 'vtc');
  const state = readXmlAttr(poa, 'state');
  const pcRaw = readXmlAttr(poa, 'pc');
  const pincode = pcRaw && /^\d{6}$/.test(pcRaw) ? pcRaw : undefined;
  return {
    ...(parts.length > 0 ? { addressLine: parts.join(', ').slice(0, 300) } : {}),
    ...(city ? { city: city.slice(0, 80) } : {}),
    ...(state ? { state: state.slice(0, 80) } : {}),
    ...(pincode ? { pincode } : {}),
  };
}

/**
 * Live MeriPehchaan / DigiLocker OAuth2 + PKCE requester adapter.
 */
export class MeriPehchaanDigiLockerProvider implements DigiLockerProviderAdapter {
  public readonly mode = 'meripehchaan' as const;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly authorizeUrl: string;
  private readonly tokenUrl: string;
  private readonly apiBaseUrl: string;

  constructor(config: {
    clientId: string;
    clientSecret: string;
    authorizeUrl?: string;
    tokenUrl?: string;
    apiBaseUrl?: string;
  }) {
    this.clientId = cleanValue(config.clientId);
    this.clientSecret = cleanValue(config.clientSecret);
    this.authorizeUrl = cleanValue(config.authorizeUrl) || DEFAULT_AUTHORIZE_URL;
    this.tokenUrl = cleanValue(config.tokenUrl) || DEFAULT_TOKEN_URL;
    this.apiBaseUrl = (cleanValue(config.apiBaseUrl) || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
  }

  buildAuthorizeUrl(input: { state: string; codeChallenge: string; redirectUri: string }): string {
    const url = new URL(this.authorizeUrl);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', this.clientId);
    url.searchParams.set('redirect_uri', input.redirectUri);
    url.searchParams.set('state', input.state);
    url.searchParams.set('code_challenge', input.codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
    return url.toString();
  }

  async exchangeCode(input: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<DigiLockerProfileDraft> {
    const form = new URLSearchParams({
      grant_type: 'authorization_code',
      code: input.code,
      client_id: this.clientId,
      client_secret: this.clientSecret,
      redirect_uri: input.redirectUri,
      code_verifier: input.codeVerifier,
    });

    let tokenRes: Response;
    try {
      tokenRes = await fetch(this.tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Network error';
      throw new AppError(502, 'DIGILOCKER_EXCHANGE_FAILED', `DigiLocker request failed: ${reason}`);
    }

    const tokenRaw = await tokenRes.text().catch(() => '');
    let tokenData: {
      access_token?: unknown;
      digilockerid?: unknown;
      name?: unknown;
      dob?: unknown;
      gender?: unknown;
      eaadhaar?: unknown;
      error?: unknown;
      error_description?: unknown;
    } = {};
    try {
      tokenData = JSON.parse(tokenRaw) as typeof tokenData;
    } catch {
      // Non-JSON response handled below
    }

    if (!tokenRes.ok || typeof tokenData.access_token !== 'string') {
      const msg =
        typeof tokenData.error_description === 'string'
          ? tokenData.error_description
          : typeof tokenData.error === 'string'
            ? tokenData.error
            : `HTTP ${tokenRes.status}`;
      throw new AppError(
        502,
        'DIGILOCKER_EXCHANGE_FAILED',
        `DigiLocker authorization failed: ${msg.slice(0, 180)}`,
      );
    }

    const accessToken = tokenData.access_token;
    const digilockerId =
      typeof tokenData.digilockerid === 'string' && tokenData.digilockerid.trim()
        ? tokenData.digilockerid.trim()
        : `dl_${input.code.slice(0, 16)}`;

    const supportedDocuments: string[] = [];
    const documents: DigiLockerDocumentRecord[] = [];
    try {
      const docsRes = await fetch(`${this.apiBaseUrl}/files/issued`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (docsRes.ok) {
        const docsJson = (await docsRes.json().catch(() => ({}))) as {
          items?: Array<{
            name?: unknown;
            doctype?: unknown;
            issuer?: unknown;
            uri?: unknown;
          }>;
        };
        for (const item of docsJson.items ?? []) {
          const doctype = typeof item.doctype === 'string' ? item.doctype.trim() : undefined;
          const name = typeof item.name === 'string' ? item.name.trim() : undefined;
          const label = name || doctype || '';
          const issuerName = typeof item.issuer === 'string' ? item.issuer.trim() : undefined;
          const issuerDocumentReference =
            typeof item.uri === 'string' ? item.uri.trim().slice(0, 256) : undefined;
          if (label && !supportedDocuments.includes(label)) {
            supportedDocuments.push(label);
          }
          if (label) {
            documents.push({
              category: classifyDigiLockerCategory(doctype, name),
              displayName: label.slice(0, 160),
              documentSource: 'DIGILOCKER_ISSUED',
              ...(issuerName ? { issuerName: issuerName.slice(0, 160) } : {}),
              ...(issuerDocumentReference ? { issuerDocumentReference } : {}),
              ...(doctype ? { doctype: doctype.slice(0, 32) } : {}),
            });
          }
        }
      }
    } catch {
      // Issued docs listing is optional enrichment; keep retrieved token demographics
    }

    const eaadhaarVerified = tokenData.eaadhaar === 'T' || tokenData.eaadhaar === true;
    let addressFields: ReturnType<typeof parseEaadhaarAddress> = {};
    if (eaadhaarVerified) {
      try {
        const xmlRes = await fetch(`${this.apiBaseUrl}/xml/eaadhaar`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(10_000),
        });
        if (xmlRes.ok) {
          const xml = await xmlRes.text().catch(() => '');
          addressFields = parseEaadhaarAddress(xml);
          if (!supportedDocuments.includes('e-Aadhaar')) {
            supportedDocuments.unshift('e-Aadhaar');
          }
          documents.unshift({
            category: 'IDENTITY',
            displayName: 'e-Aadhaar',
            documentSource: 'DIGILOCKER_ISSUED',
            issuerName: 'UIDAI',
            doctype: 'ADHAR',
          });
        }
      } catch {
        // XML fetch is best-effort; user can enter/review address manually
      }
    }

    const fullName =
      typeof tokenData.name === 'string' && tokenData.name.trim()
        ? tokenData.name.trim().slice(0, 120)
        : undefined;
    const dobYear = parseDobYear(tokenData.dob);
    const gender = parseGender(tokenData.gender);

    return {
      digilockerId,
      ...(fullName ? { fullName } : {}),
      ...(dobYear !== undefined ? { dobYear } : {}),
      ...(gender ? { gender } : {}),
      ...addressFields,
      eaadhaarVerified,
      supportedDocuments,
      documents,
    };
  }
}

/**
 * Deterministic dev/test DigiLocker adapter simulating consent + retrieval for review.
 */
export class SandboxDigiLockerProvider implements DigiLockerProviderAdapter {
  public readonly mode = 'sandbox' as const;

  buildAuthorizeUrl(input: { state: string; codeChallenge: string; redirectUri: string }): string {
    const url = new URL(input.redirectUri);
    url.searchParams.set('code', 'sandbox_ok');
    url.searchParams.set('state', input.state);
    void input.codeChallenge;
    return url.toString();
  }

  async exchangeCode(input: { code: string }): Promise<DigiLockerProfileDraft> {
    if (input.code === 'sandbox_reject') {
      throw new AppError(
        422,
        'DIGILOCKER_CONSENT_DENIED',
        'DigiLocker consent was cancelled or rejected',
      );
    }
    return {
      digilockerId: `DL_SANDBOX_${input.code.slice(-8)}`,
      fullName: 'Aarav Sen',
      dobYear: 2002,
      gender: 'MALE',
      addressLine: '14 Sector V, Salt Lake',
      city: 'Kolkata',
      state: 'West Bengal',
      pincode: '700091',
      eaadhaarVerified: true,
      supportedDocuments: ['Aadhaar Card', 'PAN Verification Record'],
      documents: [
        {
          category: 'IDENTITY',
          displayName: 'Aadhaar Card',
          documentSource: 'DIGILOCKER_ISSUED',
          issuerName: 'UIDAI (Sandbox)',
          doctype: 'ADHAR',
        },
        {
          category: 'ADDRESS',
          displayName: 'Aadhaar Address Record',
          documentSource: 'DIGILOCKER_ISSUED',
          issuerName: 'UIDAI (Sandbox)',
          doctype: 'ADHAR',
        },
        {
          category: 'IDENTITY',
          displayName: 'PAN Verification Record',
          documentSource: 'DIGILOCKER_ISSUED',
          issuerName: 'Income Tax Department (Sandbox)',
          doctype: 'PANCR',
        },
      ],
    };
  }
}

/**
 * Production guard when DigiLocker partner credentials are not yet configured.
 */
export class UnconfiguredDigiLockerProvider implements DigiLockerProviderAdapter {
  public readonly mode = 'unconfigured' as const;

  buildAuthorizeUrl(): string {
    throw new AppError(
      503,
      'DIGILOCKER_NOT_CONFIGURED',
      'DigiLocker partner credentials are not configured on the server; use manual entry instead.',
    );
  }

  async exchangeCode(): Promise<DigiLockerProfileDraft> {
    throw new AppError(
      503,
      'DIGILOCKER_NOT_CONFIGURED',
      'DigiLocker partner credentials are not configured on the server; use manual entry instead.',
    );
  }
}

export function createDigiLockerProvider(env: {
  NODE_ENV?: string;
  DIGILOCKER_CLIENT_ID?: string;
  DIGILOCKER_CLIENT_SECRET?: string;
  DIGILOCKER_AUTHORIZE_URL?: string;
  DIGILOCKER_TOKEN_URL?: string;
  DIGILOCKER_API_BASE_URL?: string;
}): DigiLockerProviderAdapter {
  const clientId = cleanValue(env.DIGILOCKER_CLIENT_ID);
  const clientSecret = cleanValue(env.DIGILOCKER_CLIENT_SECRET);
  if (clientId && clientSecret) {
    return new MeriPehchaanDigiLockerProvider({
      clientId,
      clientSecret,
      authorizeUrl: env.DIGILOCKER_AUTHORIZE_URL,
      tokenUrl: env.DIGILOCKER_TOKEN_URL,
      apiBaseUrl: env.DIGILOCKER_API_BASE_URL,
    });
  }
  if (env.NODE_ENV === 'production') {
    return new UnconfiguredDigiLockerProvider();
  }
  return new SandboxDigiLockerProvider();
}
