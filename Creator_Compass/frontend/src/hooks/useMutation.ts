import { useCallback, useState } from "react";

export function useMutation<Args extends unknown[], Result>(action: (...args: Args) => Promise<Result>) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const mutate = useCallback(
    async (...args: Args): Promise<Result> => {
      setLoading(true);
      setError("");
      try {
        return await action(...args);
      } catch (reason: unknown) {
        setError(reason instanceof Error ? reason.message : "Something went wrong");
        throw reason;
      } finally {
        setLoading(false);
      }
    },
    [action],
  );

  return { mutate, loading, error, clearError: () => setError("") };
}
