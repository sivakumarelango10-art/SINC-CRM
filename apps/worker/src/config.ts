import { validateWorkerEnv, type ValidatedWorkerEnv } from "@sinc/validation";

export function loadWorkerConfig(): ValidatedWorkerEnv {
  return validateWorkerEnv(process.env);
}
