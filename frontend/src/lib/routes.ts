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
  adminLogin: '/admin/login',
  adminSignup: '/admin/signup',
  dashboard: '/dashboard',
  profiles: '/profiles',
  newProfile: '/profiles/new',
  appointments: '/appointments',
  checkin: '/checkin',
  symptoms: '/symptoms',
  preventiveCare: '/preventive-care',
  newAppointment: '/appointments/new',
  documents: '/documents',
  resources: '/resources',
  todos: '/todos',
  newTodo: '/todos/new',
  medications: '/medications',
  newMedication: '/medications/new',
  importMedication: '/medications/import',
  todayMedications: '/medications/today',
  vitals: '/vitals',
  adminDashboard: '/admin/dashboard',
  settings: '/settings',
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

export function resolveAuthReturnPath(value: string | null | undefined) {
  return authReturnTargets[normalizeAuthReturnTarget(value)];
}

export function resolveAuthLandingPath(isAdmin: boolean, value: string | null | undefined) {
  const fallback: AuthReturnTarget = isAdmin ? 'adminDashboard' : 'dashboard';
  if (value && value in authReturnTargets) {
    const target = normalizeAuthReturnTarget(value);
    if ((isAdmin && target === 'adminDashboard') || (!isAdmin && target === 'dashboard')) {
      return authReturnTargets[target];
    }
  }

  return authReturnTargets[fallback];
}

export function buildInternalUrl(pathname: string, params?: Record<string, string | undefined>) {
  const url = new URL(pathname, 'http://localhost');

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value) {
        url.searchParams.set(key, value);
      }
    }
  }

  return `${url.pathname}${url.search}`;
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

export const symptomRoutes = {
  list: authRoutes.symptoms,
} as const;

export const preventiveCareRoutes = {
  list: authRoutes.preventiveCare,
} as const;

export const documentRoutes = {
  list: authRoutes.documents,
} as const;

export const caregiverGuideRoutes = {
  list: authRoutes.resources,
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
