import { AcknowledgementResponse } from './enums';

/** Three or more consecutive "Completely Disagree" responses are flagged to the HOD. */
export const DISAGREEMENT_CONSECUTIVE_THRESHOLD = 3;

/** Six or more "Completely Disagree" responses are escalated to the Dean - Student Affairs. */
export const DISAGREEMENT_TOTAL_THRESHOLD = 6;

/**
 * Default maximum active mentees per mentor.
 * OPEN QUESTION: the product spec says both "20 to 25" and "25 to 30". 25 is used until
 * the college confirms a single rule (see README "Open questions").
 */
export const DEFAULT_MENTOR_CAPACITY = 25;

/** Acknowledgement options exactly as defined in the product spec. */
export const ACKNOWLEDGEMENT_OPTIONS = [
  { value: AcknowledgementResponse.COMPLETELY_AGREE, label: 'Completely Agree' },
  { value: AcknowledgementResponse.PARTIALLY_DISAGREE, label: 'Partially Disagree' },
  { value: AcknowledgementResponse.COMPLETELY_DISAGREE, label: 'Completely Disagree' },
] as const;

/** Password policy shared by API DTOs and client-side Zod schemas. */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;
/** At least one lowercase, one uppercase and one digit. Length is checked separately. */
export const PASSWORD_PATTERN_SOURCE = '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).+$';
export const PASSWORD_POLICY_MESSAGE =
  'Password must be 10-128 characters and include an uppercase letter, a lowercase letter and a digit.';

/** Pagination defaults. */
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/** Token lifetimes (informational; the API reads the real values from env). */
export const ACCESS_TOKEN_TTL_MINUTES = 15;
export const REFRESH_TOKEN_TTL_DAYS = 7;
