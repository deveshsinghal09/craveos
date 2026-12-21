import { z } from "zod";
export const serviceStatus = z.object({ status: z.enum(["ok", "ready", "unavailable"]) });
export type ServiceStatus = z.infer<typeof serviceStatus>;
