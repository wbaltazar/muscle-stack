// Looking back at earlier questions in a round: each question's screen is remembered as it looked
// right after it was answered, so "Back" can show it again (handy when Auto-next has moved on).
import { useEffect, useRef, useState } from "react";

export interface Review {
  /** the earlier question being shown, or null when on the live one */
  index: number | null;
  canBack: boolean;
  back: () => void;
  /** one question later; past the last reviewed one, back to the live question */
  forward: () => void;
}

/**
 * @param current  the live question's index (questions.length once the round is over)
 * @param answered whether the live question has been answered
 * @param capture  the game's screen state as it is now
 * @param apply    put a captured screen state back
 * @param resetKey changes when a new round starts in the same component
 */
export function useReview<S>(current: number, answered: boolean, capture: () => S, apply: (s: S) => void, resetKey: unknown = 0): Review {
  const history = useRef(new Map<number, S>());
  const live = useRef<S | null>(null);
  const [index, setIndex] = useState<number | null>(null);

  useEffect(() => {
    history.current = new Map();
    setIndex(null);
  }, [resetKey]);
  // runs after every render: the first render with the answer shown is the one to keep
  useEffect(() => {
    if (answered && index === null && !history.current.has(current)) history.current.set(current, capture());
  });

  const back = () => {
    const to = (index ?? current) - 1;
    const s = history.current.get(to);
    if (!s) return;
    if (index === null) live.current = capture();
    setIndex(to);
    apply(s);
  };
  const forward = () => {
    if (index === null) return;
    const to = index + 1;
    if (to >= current || !history.current.has(to)) {
      setIndex(null);
      if (live.current) apply(live.current);
    } else {
      setIndex(to);
      apply(history.current.get(to)!);
    }
  };
  return { index, canBack: history.current.has((index ?? current) - 1), back, forward };
}
