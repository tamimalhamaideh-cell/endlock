export type ModelTierId = 'openrouter/free' | 'z-ai/glm-4.5-air:free' | 'deepseek/deepseek-chat-v3-0324:free' | string;

interface ModelTierPillProps {
  model?: ModelTierId;
  onChange?: (next: ModelTierId) => void;
  disabled?: boolean;
  openDirection?: 'up' | 'down';
  compact?: boolean;
}

/**
 * Intentionally hidden: model selection and routing run silently in the background.
 */
export function ModelTierPill(_props: ModelTierPillProps) {
  return null;
}
