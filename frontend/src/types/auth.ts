import type { ReactNode } from 'react';
import type { FieldErrors, FieldValues, Path, UseFormRegister } from 'react-hook-form';
import type { UserGuideProgress, UserPreferences } from './user';

export type AuthMode = 'signup' | 'login' | 'admin' | 'forgot' | 'reset' | 'mfa' | 'verify';

export type AuthUser = {
  id: string;
  email: string;
  fullName: string | null;
  timezone?: string | null;
  emailVerified: boolean;
  mfaEnabled: boolean;
  isAdmin: boolean;
  plan: string;
  preferences: UserPreferences | null;
  guideProgress: UserGuideProgress | null;
  /** Shown on Settings. Null until the account has signed in once. */
  lastLoginAt?: string | null;
  /** When the account itself was created, for "Member since". */
  createdAt?: string | null;
  credentialsUpdatedAt: string;
  deletionRequestedAt?: string | null;
  deletionDueAt?: string | null;
};

export type AuthResponse = {
  authenticated: boolean;
  user: AuthUser | null;
  message?: string;
  pendingVerification?: boolean;
  loginChallengeRequired?: boolean;
  mfaChallengeRequired?: boolean;
  mfaRequired?: boolean;
  tokens?: {
    accessToken: string;
    refreshToken: string;
  };
  otpauthUrl?: string;
  backupCodes?: string[];
  mfaSecret?: string;
  debugToken?: string;
  debugLink?: string;
};

export type AuthFormValues = {
  fullName?: string;
  firstName?: string;
  lastName?: string;
  email: string;
  password: string;
};

export type MfaVerifyFormValues = {
  code: string;
};

export type VerifyEmailFormValues = {
  code: string;
};

export type VerifyLoginFormValues = {
  code: string;
};

export type VerifyLoginMfaFormValues = {
  totpCode?: string;
  backupCode?: string;
};

export type SignupFormValues = {
  fullName: string;
  email: string;
  password: string;
  /** Cloudflare Turnstile token. Absent where the site key is not configured. */
  turnstileToken?: string;
  /** The plan chosen on the pricing page; starts a 14-day trial on that plan. */
  plan?: string;
  billingPeriod?: 'monthly' | 'annual';
  /**
   * The care circle invitation this sign-up came from.
   *
   * Sent so the server can refuse an account for any address other than the invited one --
   * the lock has to hold at registration, not only at acceptance.
   */
  inviteToken?: string;
};

export type LoginFormValues = {
  email: string;
  password: string;
  portal: 'user' | 'admin';
  /** Cloudflare Turnstile token. Absent on the admin portal and where no site key is set. */
  turnstileToken?: string;
  /** "Keep me signed in on this device": a 30-day session instead of the usual one. */
  rememberMe?: boolean;
};

export type ForgotPasswordFormValues = {
  email: string;
};

export type ResetPasswordFormValues = {
  token: string;
  newPassword: string;
};

export type ChangePasswordFormValues = {
  currentPassword: string;
  newPassword: string;
};

export type AuthFormProps = {
  mode: AuthMode;
  initialEmail?: string;
  initialMessage?: string;
  nextPath?: string;
  /**
   * The care circle invitation this sign-up came from.
   *
   * Present, the email is fixed to the invited address and sent to the server with the
   * registration, which refuses any other address for this token.
   */
  inviteToken?: string;
  /** The plan chosen on the pricing page. Registration starts its 14-day trial. */
  plan?: string;
  billingPeriod?: 'monthly' | 'annual';
};

export type AuthPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export type EyeIconProps = {
  open: boolean;
};

export type PasswordStrength = {
  widthClass: string;
  color: string;
  label: string;
};

export type FieldShellProps = {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
  /** Sits on the label's own row, aligned right -- "Forgot password?", for instance. */
  labelAction?: ReactNode;
};

export type InputFieldProps<TFieldValues extends FieldValues = AuthFormValues> = {
  id: Path<TFieldValues>;
  label: string;
  type: string;
  /** `numeric` puts a keypad in front of a phone, rather than a full keyboard. */
  inputMode?: 'text' | 'numeric' | 'tel' | 'email';
  /** Focused on mount: the code field is the only thing to do on that page. */
  autoFocus?: boolean;
  autoComplete?: string;
  placeholder?: string;
  error?: string;
  /** Fixed, with a reason shown underneath: a sign-up from an invitation locks the email. */
  readOnly?: boolean;
  hint?: string;
  /** Keeps the field invalid for styling and assistive technology while hiding a duplicate inline message. */
  suppressErrorMessage?: boolean;
  register: UseFormRegister<TFieldValues>;
};

export type PasswordFieldProps<TFieldValues extends FieldValues = AuthFormValues> = {
  name: Path<TFieldValues>;
  label: string;
  error?: string;
  /** Rendered on the label row, aligned right. */
  labelAction?: ReactNode;
  register: UseFormRegister<TFieldValues>;
  showPassword: boolean;
  onTogglePassword: () => void;
  strength?: PasswordStrength;
};

export type MfaFieldsProps<TFieldValues extends FieldValues = AuthFormValues> = {
  register: UseFormRegister<TFieldValues>;
  errors: FieldErrors<TFieldValues>;
};

export type AuthShellProps = {
  variant: AuthMode;
  children: ReactNode;
};

export type ForgotPasswordFormProps = {
  initialEmail?: string;
  initialMessage?: string;
  portal?: 'user' | 'admin';
};

export type ResetPasswordFormProps = {
  token?: string;
  initialMessage?: string;
};

export type MfaSetupPanelProps = {
  initialMessage?: string;
};

export type VerifyEmailPanelProps = {
  code?: string;
  token?: string;
  initialMessage?: string;
  nextPath?: string;
};

export type VerifyLoginPanelProps = {
  initialMessage?: string;
  nextPath?: string;
};

export type VerifyLoginMfaPanelProps = {
  initialMessage?: string;
  nextPath?: string;
};
