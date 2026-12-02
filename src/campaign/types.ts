import type { IntakeRecord } from './intakeRules';
import type { Optimization } from './performanceRules';

export const DEMO_NOW = '2026-12-01T17:00:00Z';
export const PRIMARY_ID = 'review-desk';
export const APPROVED_SOURCE = 'MSG-014';
export const APPROVED_CLAIM = 'Give teams a shared process for reviewing AI-assisted work.';
export type Region = 'US' | 'DE';
export type AssetKind = 'paid' | 'landing' | 'email' | 'webinar' | 'sales' | 'content' | 'organic';
export interface Asset {
  id: string;
  kind: AssetKind;
  name: string;
  owner: string;
  due: string;
  dependency: string;
  revision: number;
  approvedRevision?: number;
  evidence: string;
  status: 'Approved' | 'Needs review' | 'Draft';
  headline: string;
  body: string;
  cta: string;
  regionalOverride: string;
}
export interface Market {
  region: Region;
  language: string;
  timezone: string;
  reviewer: string;
  cmsAsset: string;
  flightUTC: string;
  approved: boolean;
  held: boolean;
  routed: boolean;
  releasedRevision?: number;
  releaseBasis?: string;
}
export interface Brief {
  objective: string;
  audience: string;
  exclusions: string;
  proposition: string;
  cta: string;
  strategy: string;
  successMetric: string;
  channelOwners: string;
  dependencies: string;
  measurementOwner: string;
  spendCap: number;
  requestedLaunch: string;
}
export interface Campaign {
  id: string;
  name: string;
  code: string;
  type: string;
  owner: string;
  revision: number;
  stage: 'Intake' | 'In production' | 'In review' | 'Scheduled' | 'Released' | 'Deferred' | 'Needs information';
  priority: 'High' | 'Medium' | 'Low';
  rawRequest: string;
  receivedAt: string;
  brief: Brief;
  assets: Asset[];
  markets: Market[];
  budget: { social: number; search: number; production: number };
  claimApproved: boolean;
  claim: string;
  intake?: IntakeRecord;
  optimization?: Optimization;
  audit: { at: string; text: string; owner: string }[];
  receipts: { id: string; channel: string; revision: number; at: string; owner: string }[];
}
export interface CampaignProps {
  campaign: Campaign;
  commit: (next: Campaign) => void;
}
