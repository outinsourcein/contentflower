import { z } from "zod";
import { platformSchema } from "./workflows";

export const tenantConfigSchema = z.object({
  userId: z.string().min(1).max(100),
  workflowId: z.string().min(1).max(100),
  config: z.object({
    brandVoice: z.string().max(500).optional(),
    audience: z.string().max(500).optional(),
    defaultHashtags: z.array(z.string().max(80)).max(30).optional(),
    platforms: z.array(platformSchema).max(7).optional(),
    credentialsRef: z.string().max(200).optional(),
  }),
});

export type TenantConfig = z.infer<typeof tenantConfigSchema>;

const configs = new Map<string, TenantConfig>();

export function saveTenantConfig(value: unknown) {
  const config = tenantConfigSchema.parse(value);
  const key = `${config.userId}:${config.workflowId}`;
  configs.set(key, config);
  return { configId: key, persisted: false as const };
}

export function getTenantConfig(userId: string, workflowId: string) {
  return configs.get(`${userId}:${workflowId}`);
}
