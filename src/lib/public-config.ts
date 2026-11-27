// Shape of the settings sent to browsers (widget + embed page). No ids, no keys.
export type PublicConfig = {
  name: string;
  brandColor: string;
  welcomeMessage: string;
  suggestedQuestions: string[];
  expiresAt: string | null;
  poweredBy: { label: string; url: string };
};
