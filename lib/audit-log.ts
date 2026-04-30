import { createClient } from '@/lib/supabase/server'

export type AuditAction =
  | 'view_profile'
  | 'create_profile'
  | 'update_profile_health'
  | 'update_profile'
  | 'delete_profile'
  | 'view_medications'
  | 'create_medication'
  | 'activate_medication'
  | 'deactivate_medication'
  | 'refill_medication'
  | 'import_medications'
  | 'update_medication'
  | 'delete_medication'
  | 'log_dose'
  | 'undo_dose'
  | 'view_vitals'
  | 'log_vital'
  | 'delete_vital'
  | 'view_documents'
  | 'upload_document'
  | 'delete_document'
  | 'view_appointments'
  | 'create_appointment'
  | 'update_appointment'
  | 'delete_appointment'
  | 'view_care_feed'
  | 'create_care_feed'
  | 'pin_care_feed'
  | 'delete_care_feed'
  | 'view_bills'
  | 'create_bill'
  | 'update_bill'
  | 'delete_bill'
  | 'view_qr_card'
  | 'update_qr_visibility'
  | 'view_checkin'
  | 'log_checkin'
  | 'view_symptoms'
  | 'log_symptom'
  | 'delete_symptom'
  | 'view_symptom_photo'
  | 'upload_symptom_photo'
  | 'delete_symptom_photo'
  | 'view_circle'
  | 'invite_circle_member'
  | 'update_circle_member'
  | 'accept_circle_invite'
  | 'view_contacts'
  | 'create_contact'
  | 'update_contact'
  | 'delete_contact'
  | 'view_todos'
  | 'create_todo'
  | 'assign_todo'
  | 'update_todo'
  | 'delete_todo'
  | 'view_well_wishes'
  | 'moderate_well_wish'
  | 'update_well_wishes_settings'
  | 'upload_profile_photo'
  | 'delete_profile_photo'
  | 'export_report'
  | 'login'
  | 'logout'
  | 'search'
  | 'accept_terms'

export type AuditResourceType =
  | 'profile'
  | 'medication'
  | 'dose'
  | 'vital'
  | 'document'
  | 'appointment'
  | 'care_feed'
  | 'bill'
  | 'qr_card'
  | 'checkin'
  | 'symptom'
  | 'symptom_photo'
  | 'circle_member'
  | 'contact'
  | 'todo'
  | 'well_wish'
  | 'report'
  | 'auth'

export type AuditLogInput = {
  action: AuditAction
  resourceType: AuditResourceType
  resourceId?: string
  profileId?: string
  metadata?: Record<string, unknown>
}

export async function logAuditEvent(
  input: AuditLogInput,
): Promise<void> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const meta = user.user_metadata ?? {}
    const userName =
      (typeof meta.full_name === 'string' ? meta.full_name : '') ||
      user.email ||
      'Unknown'

    await supabase.from('audit_logs').insert({
      user_id: user.id,
      user_email: user.email,
      user_name: userName,
      action: input.action,
      resource_type: input.resourceType,
      resource_id: input.resourceId ?? null,
      profile_id: input.profileId ?? null,
      metadata: input.metadata ?? null,
    })
  } catch (err) {
    // Audit log failures must never break the main flow
    console.error('Audit log failed:', err)
  }
}
