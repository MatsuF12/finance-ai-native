// Loading state of a value read from the API. Only types live here, no logic.
export type RemoteState<T> =
  | { status: "loading" }
  | { status: "unauthenticated" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };
