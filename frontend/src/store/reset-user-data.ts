import type { Dispatch } from '@reduxjs/toolkit';
import { aiApi } from './api/aiApi';
import { appointmentsApi } from './api/appointmentsApi';
import { auditApi } from './api/auditApi';
import { baseApi } from './api/baseApi';
import { billsApi } from './api/billsApi';
import { careFeedApi } from './api/careFeedApi';
import { caregiverGuideApi } from './api/caregiverGuideApi';
import { checkinsApi } from './api/checkinsApi';
import { circleApi } from './api/circleApi';
import { contactsApi } from './api/contactsApi';
import { documentsApi } from './api/documentsApi';
import { medicationsApi } from './api/medicationsApi';
import { messagesApi } from './api/messagesApi';
import { notificationsApi } from './api/notificationsApi';
import { onboardingApi } from './api/onboardingApi';
import { preventiveCareApi } from './api/preventiveCareApi';
import { profileRolesApi } from './api/profileRolesApi';
import { profilesApi } from './api/profilesApi';
import { qrApi } from './api/qrApi';
import { searchApi } from './api/searchApi';
import { subscriptionApi } from './api/subscriptionApi';
import { supportApi } from './api/supportApi';
import { symptomsApi } from './api/symptomsApi';
import { todosApi } from './api/todosApi';
import { usersApi } from './api/usersApi';
import { vitalsApi } from './api/vitalsApi';

/**
 * Every cache that can hold one account's data.
 *
 * Admin and platform-config slices are deliberately absent: they hold operator-facing
 * reference data that is not scoped to a care account, and clearing them on every customer
 * sign-out would refetch for no reason. `authApi` is also absent — its own mutations manage
 * the session, and resetting it mid-logout would cancel the request doing the resetting.
 */
const USER_SCOPED_APIS = [
  aiApi,
  appointmentsApi,
  auditApi,
  baseApi,
  billsApi,
  careFeedApi,
  caregiverGuideApi,
  checkinsApi,
  circleApi,
  contactsApi,
  documentsApi,
  medicationsApi,
  messagesApi,
  notificationsApi,
  onboardingApi,
  preventiveCareApi,
  profileRolesApi,
  profilesApi,
  qrApi,
  searchApi,
  subscriptionApi,
  supportApi,
  symptomsApi,
  todosApi,
  usersApi,
  vitalsApi,
];

/**
 * Throws away everything cached about the account that was signed in.
 *
 * Logging out used to clear only `profilesApi`, leaving twenty-five other caches holding the
 * previous account's medications, appointments, vitals, documents, contacts and messages.
 * Signing in as somebody else on the same browser then showed that data until each query
 * happened to refetch — which is exactly the "new test account showing the primary account's
 * data" that was reported, and not something to leave in an application holding health
 * records.
 *
 * Called on sign-out and again on sign-in. Sign-in matters on its own: a session can change
 * without a sign-out, through an expired session or a second tab, and the cache would
 * otherwise survive that.
 */
export function resetUserScopedData(dispatch: Dispatch) {
  for (const api of USER_SCOPED_APIS) {
    dispatch(api.util.resetApiState());
  }
}
