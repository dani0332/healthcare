import { Resend } from "resend";

type InviteEmailInput = {
  inviteeName: string;
  inviteeEmail: string;
  inviterName: string;
  elderName: string;
  role: string;
  profileId: string;
  inviteToken: string;
};

function appOrigin(): string {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (fromEnv) {
    return fromEnv;
  }
  const v = process.env.VERCEL_URL;
  if (v) {
    return v.startsWith("http") ? v : `https://${v}`;
  }
  return "http://localhost:3000";
}

const resend = new Resend(process.env.RESEND_API_KEY);

function roleMeaning(role: string) {
  if (role === "admin") return "Full access, can manage the care circle.";
  if (role === "editor") return "Can update care details and add notes.";
  if (role === "caregiver") return "Can log daily care and add notes.";
  if (role === "viewer") return "Can view the care profile.";
  return "Can collaborate in KinCare.";
}

export async function sendInviteEmail(
  input: InviteEmailInput,
): Promise<{ error: string } | undefined> {
  try {
    const base = appOrigin();
    const inviteUrl = `${base}/accept-invite?token=${encodeURIComponent(input.inviteToken.trim())}`;
    const loginUrl = `${base}/login`;
    const resolvedElderName = input.elderName.trim() || "your loved one";
    const resolvedInviteeName = input.inviteeName.trim() || "there";
    const resolvedInviter = input.inviterName.trim() || "A KinCare member";
    const resolvedRole = input.role.trim().toLowerCase();

    const html = `
      <div style="background:#ffffff;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#1a2e22;">
        <div style="max-width:600px;margin:0 auto;border:1px solid #7BAE8A33;border-radius:16px;overflow:hidden;">
          <div style="background:linear-gradient(135deg,#ffffff,#7BAE8A12);padding:24px 24px 12px 24px;">
            <p style="margin:0;font-size:12px;letter-spacing:.18em;font-weight:700;color:#7BAE8A;text-transform:uppercase;">KinCare</p>
            <h1 style="margin:10px 0 0 0;font-size:28px;line-height:1.2;color:#1a2e22;">You are invited to a care circle</h1>
            <div style="margin-top:14px;height:4px;width:72px;background:#F2A97E;border-radius:999px;"></div>
          </div>
          <div style="padding:24px;">
            <p style="margin:0 0 14px 0;font-size:16px;line-height:1.6;">Hi ${resolvedInviteeName},</p>
            <p style="margin:0 0 14px 0;font-size:15px;line-height:1.7;color:#314d3c;">
              <strong>${resolvedInviter}</strong> invited you to join KinCare and help care for
              <strong>${resolvedElderName}</strong>.
            </p>
            <p style="margin:0 0 14px 0;font-size:15px;line-height:1.7;color:#314d3c;">
              Your role is <strong style="text-transform:capitalize;">${resolvedRole}</strong>:
              ${roleMeaning(resolvedRole)}
            </p>
            <p style="margin:0 0 14px 0;font-size:14px;line-height:1.6;color:#7a3d32;font-weight:600;">
              This invitation expires in 48 hours.
            </p>
            <p style="margin:0 0 14px 0;font-size:14px;line-height:1.7;color:#4b5f53;">
              Profile reference: <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;">${input.profileId}</span>
            </p>
            <a
              href="${inviteUrl}"
              style="display:inline-block;background:#7BAE8A;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:10px;font-weight:700;font-size:14px;"
            >
              Accept invitation
            </a>
            <p style="margin:18px 0 0 0;font-size:13px;line-height:1.6;color:#5c6d5f;">
              Already have an account? You can <a href="${loginUrl}" style="color:#4A7A5C;font-weight:600;">sign in to KinCare</a> and use the same link (with your token) to join the care circle.
            </p>
            <p style="margin:22px 0 0 0;font-size:14px;line-height:1.7;color:#5c6d5f;">
              Thank you for being part of a care circle. KinCare exists to make caregiving clearer,
              kinder, and more connected for everyone involved.
            </p>
            <p style="margin:16px 0 0 0;font-size:14px;line-height:1.6;color:#5c6d5f;">
              With warmth,<br />The KinCare Team
            </p>
          </div>
        </div>
      </div>
    `;

    const { error } = await resend.emails.send({
      from: "onboarding@resend.dev",
      to: input.inviteeEmail,
      subject: `${resolvedInviter} invited you to KinCare`,
      html,
    });

    if (error) {
      return { error: error.message };
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to send invitation email.";
    return { error: message };
  }
}
