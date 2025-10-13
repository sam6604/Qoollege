// Types for the result object with discriminated union
type Success<T> = {
  data: T;
  error: null;
};

type Failure<E> = {
  data: null;
  error: E;
};

type Result<T, E = Error> = Success<T> | Failure<E>;

// Main wrapper function with overloads to support both Promise and Function
export async function tryCatch<T, E = Error>(
  fn: () => Promise<T>
): Promise<Result<T, E>>;
export async function tryCatch<T, E = Error>(
  promise: Promise<T>
): Promise<Result<T, E>>;
export async function tryCatch<T, E = Error>(
  promiseOrFn: Promise<T> | (() => Promise<T>)
): Promise<Result<T, E>> {
  try {
    const data = promiseOrFn instanceof Promise
      ? await promiseOrFn
      : await promiseOrFn();
    return { data, error: null };
  } catch (error) {
    return { data: null, error: error as E };
  }
}
