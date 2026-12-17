// Import-free so client components can use it without pulling lesson content into the bundle.
export const challengeKey = (trackId, lessonId, challengeId) => `${trackId}/${lessonId}/${challengeId}`;
