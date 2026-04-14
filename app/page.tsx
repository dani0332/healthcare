import { DM_Sans, Lora } from "next/font/google";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KinCareLanding } from "@/components/landing/kincare-landing";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "KinCare — Care coordinated. Family connected.",
  description:
    "KinCare helps families coordinate eldercare: medications, appointments, documents, care circle, emergency QR, and an AI assistant — warm, secure, and free to start.",
};

const lora = Lora({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-lora",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-dm-sans",
  display: "swap",
});

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/dashboard");
  }

  return <KinCareLanding fontClassName={`${lora.variable} ${dmSans.variable}`} />;
}
