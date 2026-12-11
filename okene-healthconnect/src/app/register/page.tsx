import { redirect } from "next/navigation";
import { routes } from "@/config/site";

export default function RegisterIndexPage() {
  redirect(routes.patientRegister);
}
