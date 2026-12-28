import { z } from 'zod';
import { AGENT_STATUSES } from '../models/index.js';
import { text, reqText, bool } from './common.js';

// PUT /admin/agent: provided fields are merged into the singleton.
export const agentSchema = z.object({
  title: reqText(60).optional(),
  status: z.enum(AGENT_STATUSES).optional(),
  active: bool.optional(),
  persona: text(20000).optional(),
});
