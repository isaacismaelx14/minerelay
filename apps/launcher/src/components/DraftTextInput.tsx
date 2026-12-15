import { useRef, useState, type InputHTMLAttributes } from "react";

type DraftTextInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "defaultValue" | "onChange" | "type"
> & {
  value: string;
  onCommit: (value: string) => void;
};

/**
 * Text input that edits a local draft and commits it on blur or Enter.
 * Used for persisted settings, where saving on every keystroke would write
 * to disk and trigger a settings refresh per character.
 */
export function DraftTextInput({
  value,
  onCommit,
  onBlur,
  onKeyDown,
  ...inputProps
}: DraftTextInputProps) {
  const [draft, setDraft] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  const lastSentRef = useRef<string | null>(null);

  if (value !== syncedValue) {
    setSyncedValue(value);
    setDraft(value);
  }

  const commit = () => {
    if (draft === value || draft === lastSentRef.current) return;
    lastSentRef.current = draft;
    onCommit(draft);
  };

  return (
    <input
      {...inputProps}
      type="text"
      value={draft}
      onChange={(event) => {
        lastSentRef.current = null;
        setDraft(event.target.value);
      }}
      onBlur={(event) => {
        commit();
        onBlur?.(event);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit();
        onKeyDown?.(event);
      }}
    />
  );
}
