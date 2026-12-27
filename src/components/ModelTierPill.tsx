export type ModelTierId = 'titan-core-instant' | 'webgpu-neural' | string;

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
