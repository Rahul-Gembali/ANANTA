// Shared dimensions for the rendered four-metre highway guardrail and collider.
export const railOffset = 9.93;
export const railPostWidth = 0.118;
export const railSegment = 4;
// Keep all body corners inside the inner face of posts, with a small clearance
// for suspension roll and body attachments.
export const railClearance = railOffset - railPostWidth / 2 - 0.09;
