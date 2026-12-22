/**
 * Hand-written row types for the hosted Supabase schema (supabase/migrations).
 * Regenerate with `supabase gen types typescript --linked` once a project is
 * linked; these types keep the app compiling without generated output.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type PlanId = "free" | "pro";

export type LedgerKind = "grant" | "hold" | "settle" | "refund" | "purchase";

export interface ProfileRow {
  user_id: string;
  display_name: string | null;
  cohort: string | null;
  guardian_consent: boolean;
  guardian_email: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserSettingsRow {
  user_id: string;
  settings: Json;
  created_at: string;
  updated_at: string;
}

export interface CourseRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  nesa_code: string | null;
  preliminary_code: string | null;
  kla: string;
  selectable: boolean;
  colour: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type SyllabusStatus = "current" | "future" | "superseded";

export interface SyllabusVersionRow {
  id: string;
  code: string;
  title: string;
  course_slugs: string[];
  year: number | null;
  implementation_year: number;
  implementation_note: string | null;
  first_hsc_year: number;
  last_hsc_year: number | null;
  status: SyllabusStatus;
  source_url: string;
  checked_at: string;
  is_derived: boolean;
  created_at: string;
  updated_at: string;
}

export interface CourseSyllabusRow {
  id: string;
  course_id: string;
  syllabus_version_id: string;
  is_primary: boolean;
  created_at: string;
}

export interface UserCourseContextRow {
  id: string;
  user_id: string;
  course_id: string;
  syllabus_version_id: string | null;
  cohort: string | null;
  settings: Json;
  created_at: string;
  updated_at: string;
}

export interface ProgressRow {
  id: string;
  user_id: string;
  course_id: string;
  content_point_id: string;
  state: string;
  mastery: number;
  last_reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuestionRow {
  id: string;
  user_id: string;
  paper_id: string;
  topic_id: string | null;
  kind: QuestionKind;
  origin: QuestionOrigin;
  prompt: string;
  model_answer: string | null;
  criteria: Json;
  marks: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export type QuestionKind = "mc" | "short" | "extended";
export type QuestionOrigin = "generated" | "imported";

export type ErrorKind =
  | "missing-cause"
  | "no-evidence"
  | "term-misuse"
  | "structure"
  | "unsupported-claim"
  | "unfinished";

export interface AnswerRow {
  id: string;
  user_id: string;
  question_id: string;
  response: string;
  marks_awarded: number | null;
  mark_total: number | null;
  ai_mark: number | null;
  is_estimate: boolean;
  criteria_scores: Json;
  error_kinds: ErrorKind[];
  quoted_answer: string | null;
  next_step: string | null;
  feedback: string | null;
  ai_raw_response_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ErrorOverrideRow {
  id: string;
  user_id: string;
  answer_id: string | null;
  error_kind: ErrorKind;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export type PlanBlockKind = "review" | "study" | "practice" | "paper";
export type PlanBlockState = "planned" | "done" | "skipped";

export interface PlanBlockRow {
  id: string;
  user_id: string;
  course_id: string | null;
  title: string;
  /** Local calendar date, serialised as YYYY-MM-DD. Never a timestamp. */
  date: string;
  kind: PlanBlockKind;
  minutes: number;
  state: PlanBlockState;
  moved_from: string | null;
  order_index: number;
  reason: string | null;
  metadata: Json;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface NoteRow {
  id: string;
  user_id: string;
  course_id: string | null;
  topic_id: string | null;
  title: string;
  blocks: Json;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface SourceRow {
  id: string;
  user_id: string;
  course_id: string | null;
  topic_id: string | null;
  kind: string;
  title: string;
  url: string | null;
  storage_path: string | null;
  metadata: Json;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CardRow {
  id: string;
  user_id: string;
  note_id: string | null;
  topic_id: string | null;
  content: Json;
  fsrs: Json;
  due: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CreditLedgerRow {
  id: string;
  user_id: string;
  kind: LedgerKind;
  credits: number;
  ref: string | null;
  hold_id: string | null;
  idempotency_key: string | null;
  created_at: string;
}

export interface SubscriptionRow {
  id: string;
  user_id: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  plan: PlanId;
  status: string;
  interval: "month" | "year" | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
  updated_at: string;
}

export interface PurchaseRow {
  id: string;
  user_id: string;
  stripe_checkout_session_id: string;
  stripe_payment_intent_id: string | null;
  stripe_customer_id: string | null;
  amount_aud: number;
  credits: number;
  status: string;
  created_at: string;
}

export interface SubscriptionEventRow {
  id: string;
  stripe_event_id: string;
  /** Not nullable in the schema: every processed event is tied to a user. */
  user_id: string;
  type: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  processed_at: string;
  created_at: string;
}
