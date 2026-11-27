// Errors whose message is safe to show to end users (validation problems, not crashes).
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserFacingError";
  }
}
