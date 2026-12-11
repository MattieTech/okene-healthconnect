export type AuthActionState = {
  status: "idle" | "error" | "success" | "unconfigured" | "verification_required";
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

export const INITIAL_AUTH_STATE: AuthActionState = { status: "idle" };
