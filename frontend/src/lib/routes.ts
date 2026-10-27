export const authRoutes = {
  userLogin: '/login',
  userSignup: '/signup',
  userForgotPassword: '/forgot-password',
  userResetPassword: '/auth/reset-password',
  userMfa: '/mfa',
  userVerifyEmail: '/auth/verify-email',
  userVerifyMfaLogin: '/auth/verify-mfa-login',
  userVerifyLogin: '/auth/verify-login',
  onboarding: '/onboarding',
  // /admin is the admin login screen itself; /admin/login stays as a redirect for old links.
  adminLogin: '/admin',
  adminSignup: '/admin',
  dashboard: '/dashboard',
  profiles: '/profiles',
  newProfile: '/profiles/new',
  appointments: '/appointments',
  messages: '/messages',
  auditLog: '/audit-log',
  checkin: '/checkin',
  checkout: '/checkout',
  ask: '/ask',
  symptoms: '/symptoms',
  preventiveCare: '/preventive-care',
  bills: '/bills',
  contacts: '/contacts',
  newAppointment: '/appointments/new',
  documents: '/documents',
  circle: '/circle',
  inviteCaregiver: '/invite-caregiver',
  resources: '/resources',
  qrCard: '/qr-card',
  todos: '/todos',
  newTodo: '/todos/new',
  medications: '/medications',
  newMedication: '/medications/new',
  importMedication: '/medications/import',
  todayMedications: '/medications/today',
  vitals: '/vitals',
  adminDashboard: '/admin/dashboard',
  settings: '/settings',
  report: '/report',
  acceptInvite: '/accept-invite',
} as const;

export const authReturnTargets = {
  dashboard: authRoutes.dashboard,
  adminDashboard: authRoutes.adminDashboard,
} as const;

export type AuthReturnTarget = keyof typeof authReturnTargets;

export function normalizeAuthReturnTarget(value: string | null | undefined): AuthReturnTarget {
  if (value && value in authReturnTargets) {
    return value as AuthReturnTarget;
  }

  return 'dashboard';
}

function readInternalReturnPath(value: string | null | undefined) {
  const trimmed = value?.trim();

  if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('://')) {
    return null;
  }

  return trimmed;
}

export function normalizeAuthReturnValue(value: string | null | undefined) {
  const internalPath = readInternalReturnPath(value);
  if (internalPath) {
    return internalPath;
  }

  if (value && value in authReturnTargets) {
    return value as AuthReturnTarget;
  }

  return 'dashboard';
}

export function resolveAuthReturnPath(value: string | null | undefined) {
  const internalPath = readInternalReturnPath(value);
  if (internalPath) {
    return internalPath;
  }

  return authReturnTargets[normalizeAuthReturnTarget(value)];
}

export function resolveAuthLandingPath(isAdmin: boolean, value: string | null | undefined) {
  const internalPath = readInternalReturnPath(value);
  const fallback: AuthReturnTarget = isAdmin ? 'adminDashboard' : 'dashboard';

  if (internalPath) {
    if (isAdmin) {
      return internalPath.startsWith('/admin') ? internalPath : authReturnTargets[fallback];
    }

    return !internalPath.startsWith('/admin') ? internalPath : authReturnTargets[fallback];
  }

  if (value && value in authReturnTargets) {
    const target = normalizeAuthReturnTarget(value);
    if ((isAdmin && target === 'adminDashboard') || (!isAdmin && target === 'dashboard')) {
      return authReturnTargets[target];
    }
  }

  return authReturnTargets[fallback];
}

export function buildInternalUrl(pathname: string, params?: Record<string, string | undefined>) {
  const [pathOnly, existingQuery = ''] = pathname.split('?');
  const searchParams = new URLSearchParams(existingQuery);

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value) {
        searchParams.set(key, value);
      }
    }
  }

  const query = searchParams.toString();
  return query ? `${pathOnly}?${query}` : pathOnly;
}

export const profileRoutes = {
  list: authRoutes.profiles,
  create: authRoutes.newProfile,
  detail: (profileId: string) => `/profiles/${encodeURIComponent(profileId)}`,
  edit: (profileId: string) => `/profiles/${encodeURIComponent(profileId)}/edit`,
} as const;

export const medicationRoutes = {
  list: authRoutes.medications,
  create: authRoutes.newMedication,
  import: authRoutes.importMedication,
  today: authRoutes.todayMedications,
  detail: (medicationId: string) => `/medications/${encodeURIComponent(medicationId)}`,
  edit: (medicationId: string) => `/medications/${encodeURIComponent(medicationId)}/edit`,
} as const;

export const appointmentRoutes = {
  list: authRoutes.appointments,
  create: authRoutes.newAppointment,
  detail: (appointmentId: string) => `/appointments/${encodeURIComponent(appointmentId)}`,
  edit: (appointmentId: string) => `/appointments/${encodeURIComponent(appointmentId)}/edit`,
} as const;

export const checkinRoutes = {
  list: authRoutes.checkin,
} as const;

export const askRoutes = {
  list: authRoutes.ask,
} as const;

export const checkoutRoutes = {
  list: authRoutes.checkout,
} as const;

/**
 * Only the public circle page is left. The in-app Care Feed was removed in favour of
 * Messages; well-wishes from a shared link are a separate feature and still live here.
 */
export const careFeedRoutes = {
  publicDetail: (slug: string) => `/circle/${encodeURIComponent(slug)}`,
} as const;

export const messageRoutes = {
  list: authRoutes.messages,
} as const;

export const symptomRoutes = {
  list: authRoutes.symptoms,
} as const;

export const preventiveCareRoutes = {
  list: authRoutes.preventiveCare,
} as const;

export const billRoutes = {
  list: authRoutes.bills,
} as const;

export const contactRoutes = {
  list: authRoutes.contacts,
} as const;

export const documentRoutes = {
  list: authRoutes.documents,
} as const;

export const circleRoutes = {
  list: authRoutes.circle,
  // Under settings rather than /circle/roles: the public care page lives at /circle/<slug>,
  // and a profile whose slug happened to be "roles" would have been unreachable.
  roles: '/settings/roles',
  acceptInvite: authRoutes.acceptInvite,
} as const;

export const caregiverGuideRoutes = {
  list: authRoutes.resources,
} as const;

export const qrRoutes = {
  list: authRoutes.qrCard,
  emergency: (token: string) => `/emergency/${encodeURIComponent(token)}`,
} as const;

export const todoRoutes = {
  list: authRoutes.todos,
  create: authRoutes.newTodo,
  detail: (todoId: string) => `/todos/${encodeURIComponent(todoId)}`,
  edit: (todoId: string) => `/todos/${encodeURIComponent(todoId)}/edit`,
} as const;

export const vitalRoutes = {
  list: authRoutes.vitals,
} as const;

export const reportRoutes = {
  list: authRoutes.report,
} as const;

export const adminRoutes = {
  login: '/admin',
  dashboard: '/admin/dashboard',
  users: '/admin/dashboard/users',
  waitlist: '/admin/dashboard/waitlist',
  messages: '/admin/dashboard/messages',
  emailTemplates: '/admin/dashboard/email-templates',
  audit: '/admin/dashboard/audit',
  admins: '/admin/dashboard/access/admins',
  roles: '/admin/dashboard/access/roles',
  settings: '/admin/dashboard/settings',
  featureFlags: '/admin/dashboard/feature-flags',
  content: '/admin/dashboard/content',
  catalogs: '/admin/dashboard/catalogs',
  plans: '/admin/dashboard/plans',
} as const;
