import { configureStore } from '@reduxjs/toolkit';
import { appointmentsApi } from './api/appointmentsApi';
import { authApi } from './api/authApi';
import { baseApi } from './api/baseApi';
import { caregiverGuideApi } from './api/caregiverGuideApi';
import { documentsApi } from './api/documentsApi';
import { medicationsApi } from './api/medicationsApi';
import { onboardingApi } from './api/onboardingApi';
import { profilesApi } from './api/profilesApi';
import { todosApi } from './api/todosApi';
import { vitalsApi } from './api/vitalsApi';
import { authSlice } from './slices/authSlice';
import { profileSlice } from './slices/profileSlice';

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    profile: profileSlice.reducer,
    [appointmentsApi.reducerPath]: appointmentsApi.reducer,
    [authApi.reducerPath]: authApi.reducer,
    [baseApi.reducerPath]: baseApi.reducer,
    [caregiverGuideApi.reducerPath]: caregiverGuideApi.reducer,
    [documentsApi.reducerPath]: documentsApi.reducer,
    [medicationsApi.reducerPath]: medicationsApi.reducer,
    [onboardingApi.reducerPath]: onboardingApi.reducer,
    [profilesApi.reducerPath]: profilesApi.reducer,
    [todosApi.reducerPath]: todosApi.reducer,
    [vitalsApi.reducerPath]: vitalsApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }).concat(
      appointmentsApi.middleware,
      authApi.middleware,
      baseApi.middleware,
      caregiverGuideApi.middleware,
      documentsApi.middleware,
      medicationsApi.middleware,
      onboardingApi.middleware,
      profilesApi.middleware,
      todosApi.middleware,
      vitalsApi.middleware,
    ),
  devTools: process.env.NODE_ENV !== 'production',
});

export type AppStore = typeof store;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
