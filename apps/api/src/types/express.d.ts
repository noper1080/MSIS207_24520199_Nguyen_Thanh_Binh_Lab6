declare namespace Express {
  interface Request {
    /** Set by verifyFirebaseToken from the verified ID token. */
    user?: { uid: string; username: string };
  }
}
