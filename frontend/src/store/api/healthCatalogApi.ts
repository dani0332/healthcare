import { baseApi } from './baseApi';

export type HealthCatalogItem = {
  id: string;
  name: string;
  isCustom: boolean;
};

type HealthCatalogResponse = {
  items: HealthCatalogItem[];
};

export const healthCatalogApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    searchMedicalConditions: builder.query<HealthCatalogResponse, string>({
      query: (q) => ({
        url: '/health-catalog/medical-conditions/search',
        method: 'POST',
        data: q ? { q } : {},
      }),
    }),
    searchAllergies: builder.query<HealthCatalogResponse, string>({
      query: (q) => ({
        url: '/health-catalog/allergies/search',
        method: 'POST',
        data: q ? { q } : {},
      }),
    }),
    createMedicalCondition: builder.mutation<HealthCatalogItem, string>({
      query: (name) => ({ url: '/health-catalog/medical-conditions', method: 'POST', data: { name } }),
    }),
    createAllergy: builder.mutation<HealthCatalogItem, string>({
      query: (name) => ({ url: '/health-catalog/allergies', method: 'POST', data: { name } }),
    }),
  }),
});

export const {
  useCreateAllergyMutation,
  useCreateMedicalConditionMutation,
  useSearchAllergiesQuery,
  useSearchMedicalConditionsQuery,
} = healthCatalogApi;
