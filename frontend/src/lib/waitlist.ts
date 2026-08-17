import { apiRequest } from './api-client';

export type WaitlistSubmission = {
  firstName: string;
  lastName: string;
  email: string;
};

export type WaitlistResult = {
  id: string;
  email: string;
  alreadyJoined: boolean;
};

export function joinWaitlist(submission: WaitlistSubmission) {
  return apiRequest<WaitlistResult>('/waitlist', {
    method: 'POST',
    data: submission,
  });
}
