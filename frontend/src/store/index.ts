import { configureStore } from '@reduxjs/toolkit';
import { authApi } from './api/authApi';
import { baseApi } from './api/baseApi';
import { medicationsApi } from './api/medicationsApi';
import { onboardingApi } from './api/onboardingApi';
import { profilesApi } from './api/profilesApi';
import { authSlice } from './slices/authSlice';
import { profileSlice } from './slices/profileSlice';

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    profile: profileSlice.reducer,
    [authApi.reducerPath]: authApi.reducer,
    [baseApi.reducerPath]: baseApi.reducer,
    [medicationsApi.reducerPath]: medicationsApi.reducer,
    [onboardingApi.reducerPath]: onboardingApi.reducer,
    [profilesApi.reducerPath]: profilesApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }).concat(authApi.middleware, baseApi.middleware, medicationsApi.middleware, onboardingApi.middleware, profilesApi.middleware),
  devTools: process.env.NODE_ENV !== 'production',
});

export type AppStore = typeof store;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
