export type ProfileContext = {
  firstName: string
  isSelf: boolean
}

export function getLabels(ctx: ProfileContext) {
  const name = ctx.firstName
  return {
    dashboardGreeting: ctx.isSelf
      ? "Your health, at a glance"
      : `${name}'s care, at a glance`,
    medications: ctx.isSelf ? "Your Medications" : `${name}'s Medications`,
    appointments: ctx.isSelf ? "Your Appointments" : `${name}'s Appointments`,
    vitals: ctx.isSelf ? "Your Vitals" : `${name}'s Vitals`,
    careFeed: ctx.isSelf ? "Your Care Feed" : `${name}'s Care Feed`,
    documents: ctx.isSelf ? "Your Documents" : `${name}'s Documents`,
    profile: ctx.isSelf ? "My Health Profile" : `${name}'s Profile`,
    medicationsEmpty: ctx.isSelf
      ? "You haven't added any medications yet"
      : `No medications added for ${name} yet`,
    appointmentsEmpty: ctx.isSelf
      ? "You have no upcoming appointments"
      : `No upcoming appointments for ${name}`,
    vitalsEmpty: ctx.isSelf
      ? "No vitals recorded yet"
      : `No vitals recorded for ${name} yet`,
  }
}
