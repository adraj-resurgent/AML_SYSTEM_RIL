/** What the browser POSTs to /api/pep-screening */
export interface PepScreeningRequest {
  type: string;         // "Individual" — only supported value this release
  customerId: string;   // required
  fullName: string;     // required → entityName upstream
  alias: string;        // required
  country: string;      // required → country AND countryOfResidence
  dateOfBirth?: string; // yyyy-mm-dd from HTML date input; converted server-side
  gender?: string;
  address?: string;
  pan?: string;
  phoneNumber?: string;
  email?: string;
}

export interface PepAssociation {
  Name: string;
  'Position Description': string;
  Timeline: string;
  'Associaton Description'?: string;
}

export interface PepCheckRecord {
  full_name: string;
  Alias?: string;
  'Derived Aliases'?: string;
  DOB?: string;
  Gender?: string;
  country_name?: string;
  Pep_Type?: string;
  'PEP Category'?: string;
  'PEP Status'?: string;
  composite_score?: string;
  per_score?: string;
  match_status?: string;
  Associations?: PepAssociation[];
  'Image URL'?: string;
  'Source Link'?: string;
  timestamp?: string;
}

export interface CaseOutcome {
  Name: string;
  CaseId: string;
  CompositeApplicationStatus: string;
  Score: string;
  Status: string;
  EntityId: string;
}

export interface EntityCheck {
  HitsFound: { PepCheck?: number };
  PepCheck?: PepCheckRecord[];
  entityName: string;
  entityType: string;
  totalResponseCount: number;
}

export interface ScreeningApiResponse {
  message: string;
  success: boolean;
  data: {
    Case_Outcome: CaseOutcome;
    entitychecks: EntityCheck[];
    pdfUrl: string; // may be "NA"
  };
}

/** Shape returned by /api/pep-screening to the browser */
export interface PepScreeningResult {
  hitCount: number;
  hits: PepCheckRecord[];
  caseOutcome: CaseOutcome | null;
  customerId: string;     // original Customer ID for display/report/audit
  pdfUrl: string | null;  // null when "NA" or absent
}

// ── Pep_Type code → human label ────────────────────────────────────────────
export const PEP_TYPE_LABELS: Record<string, string> = {
  PEP: 'Politically Exposed Person',
  FAM: 'Family Member of PEP',
  RCA: 'Relative / Close Associate',
  ASC: 'Associate',
};
