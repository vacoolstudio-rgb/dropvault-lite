// Raised when the database and the model disagree (a counter that cannot go negative did, a row
// that had to exist is missing). Never a request error: it is logged at fatal level and answered 500.
export class InvariantViolation extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvariantViolation';
  }
}
