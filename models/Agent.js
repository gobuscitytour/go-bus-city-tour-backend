import mongoose from 'mongoose';
import { baseOptions } from './shared.js';

export const AGENT_STATUSES = ['Online', 'Away', 'Offline'];

// The website's chat agent. Always one document (key "main") in the "agent" collection.
const AgentSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'main', unique: true, immutable: true },
    title: { type: String, trim: true, default: 'GoBus Agent' },
    // Shown under the title; also sets the dot on the agent's picture (green, amber, grey)
    status: { type: String, enum: AGENT_STATUSES, default: 'Online' },
    // Off = the chat button is hidden on the website
    active: { type: Boolean, default: true },
    // Who the agent is and how it should answer. For the AI model later; private, never in the public API.
    persona: { type: String, trim: true, default: '' },
  },
  {
    ...baseOptions,
    collection: 'agent',
    toJSON: {
      ...baseOptions.toJSON,
      transform: (doc, ret) => {
        baseOptions.toJSON.transform(doc, ret);
        delete ret.key;
        return ret;
      },
    },
  }
);

AgentSchema.statics.getSingleton = async function getSingleton() {
  return this.findOneAndUpdate({ key: 'main' }, { $setOnInsert: { key: 'main' } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
};

export const Agent = mongoose.models.Agent || mongoose.model('Agent', AgentSchema);
