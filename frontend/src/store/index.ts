import { configureStore } from '@reduxjs/toolkit';
import { appointmentsApi } from './api/appointmentsApi';
import { adminApi } from './api/adminApi';
import { adminAccessApi } from './api/adminAccessApi';
import { adminAuthApi } from './api/adminAuthApi';
import { platformConfigApi } from './api/platformConfigApi';
import { waitlistAdminApi } from './api/waitlistAdminApi';
import { platformContentApi } from './api/platformContentApi';
import { aiApi } from './api/aiApi';
import { auditApi } from './api/auditApi';
import { authApi } from './api/authApi';
import { baseApi } from './api/baseApi';
import { billsApi } from './api/billsApi';
import { caregiverGuideApi } from './api/caregiverGuideApi';
import { careFeedApi } from './api/careFeedApi';
import { circleApi } from './api/circleApi';
import { profileRolesApi } from './api/profileRolesApi';
import { checkinsApi } from './api/checkinsApi';
import { contactsApi } from './api/contactsApi';
import { supportApi } from './api/supportApi';
import { notificationsApi } from './api/notificationsApi';
import { documentsApi } from './api/documentsApi';
import { medicationsApi } from './api/medicationsApi';
import { messagesApi } from './api/messagesApi';
import { adminMessagesApi } from './api/adminMessagesApi';
import { emailTemplatesApi } from './api/emailTemplatesApi';
import { onboardingApi } from './api/onboardingApi';
import { preventiveCareApi } from './api/preventiveCareApi';
import { profilesApi } from './api/profilesApi';
import { qrApi } from './api/qrApi';
import { symptomsApi } from './api/symptomsApi';
import { subscriptionApi } from './api/subscriptionApi';
import { searchApi } from './api/searchApi';
import { todosApi } from './api/todosApi';
import { usersApi } from './api/usersApi';
import { vitalsApi } from './api/vitalsApi';
import { adminAuthSlice } from './slices/adminAuthSlice';
import { authSlice } from './slices/authSlice';
import { profileSlice } from './slices/profileSlice';

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    adminAuth: adminAuthSlice.reducer,
    profile: profileSlice.reducer,
    [appointmentsApi.reducerPath]: appointmentsApi.reducer,
    [adminApi.reducerPath]: adminApi.reducer,
    [adminAuthApi.reducerPath]: adminAuthApi.reducer,
    [adminAccessApi.reducerPath]: adminAccessApi.reducer,
    [platformConfigApi.reducerPath]: platformConfigApi.reducer,
    [waitlistAdminApi.reducerPath]: waitlistAdminApi.reducer,
    [platformContentApi.reducerPath]: platformContentApi.reducer,
    [aiApi.reducerPath]: aiApi.reducer,
    [auditApi.reducerPath]: auditApi.reducer,
    [authApi.reducerPath]: authApi.reducer,
    [baseApi.reducerPath]: baseApi.reducer,
    [billsApi.reducerPath]: billsApi.reducer,
    [caregiverGuideApi.reducerPath]: caregiverGuideApi.reducer,
    [careFeedApi.reducerPath]: careFeedApi.reducer,
    [circleApi.reducerPath]: circleApi.reducer,
    [profileRolesApi.reducerPath]: profileRolesApi.reducer,
    [checkinsApi.reducerPath]: checkinsApi.reducer,
    [contactsApi.reducerPath]: contactsApi.reducer,
    [supportApi.reducerPath]: supportApi.reducer,
    [notificationsApi.reducerPath]: notificationsApi.reducer,
    [documentsApi.reducerPath]: documentsApi.reducer,
    [medicationsApi.reducerPath]: medicationsApi.reducer,
    [messagesApi.reducerPath]: messagesApi.reducer,
    [adminMessagesApi.reducerPath]: adminMessagesApi.reducer,
    [emailTemplatesApi.reducerPath]: emailTemplatesApi.reducer,
    [onboardingApi.reducerPath]: onboardingApi.reducer,
    [preventiveCareApi.reducerPath]: preventiveCareApi.reducer,
    [profilesApi.reducerPath]: profilesApi.reducer,
    [qrApi.reducerPath]: qrApi.reducer,
    [symptomsApi.reducerPath]: symptomsApi.reducer,
    [subscriptionApi.reducerPath]: subscriptionApi.reducer,
    [searchApi.reducerPath]: searchApi.reducer,
    [todosApi.reducerPath]: todosApi.reducer,
    [usersApi.reducerPath]: usersApi.reducer,
    [vitalsApi.reducerPath]: vitalsApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }).concat(
      appointmentsApi.middleware,
      adminApi.middleware,
      adminAuthApi.middleware,
      adminAccessApi.middleware,
      platformConfigApi.middleware,
      waitlistAdminApi.middleware,
      platformContentApi.middleware,
      aiApi.middleware,
      auditApi.middleware,
      authApi.middleware,
      baseApi.middleware,
      billsApi.middleware,
      caregiverGuideApi.middleware,
      careFeedApi.middleware,
      circleApi.middleware,
      profileRolesApi.middleware,
      checkinsApi.middleware,
      contactsApi.middleware,
      supportApi.middleware,
      notificationsApi.middleware,
      documentsApi.middleware,
      medicationsApi.middleware,
      messagesApi.middleware,
      adminMessagesApi.middleware,
      emailTemplatesApi.middleware,
      onboardingApi.middleware,
      preventiveCareApi.middleware,
      profilesApi.middleware,
      qrApi.middleware,
      symptomsApi.middleware,
      subscriptionApi.middleware,
      searchApi.middleware,
      todosApi.middleware,
      usersApi.middleware,
      vitalsApi.middleware,
    ),
  devTools: process.env.NODE_ENV !== 'production',
});

export type AppStore = typeof store;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
