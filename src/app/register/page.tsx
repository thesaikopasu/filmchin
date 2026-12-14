import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Signup and login are the same email-code flow now. */
export default function RegisterPage() {
  redirect("/login");
}
