import { act, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { describe, expect, it } from "vitest";

import { ToastProvider, useToast } from "@minerelay/ui";

function Push({ tone }: { tone: "success" | "error" | "info" }) {
  const { pushToast } = useToast();
  useEffect(() => {
    pushToast(tone, "Saved draft");
  }, [pushToast, tone]);
  return null;
}

describe("shared ToastProvider", () => {
  it.each(["success", "error", "info"] as const)(
    "draws the %s icon as inline SVG instead of an icon-font ligature",
    async (tone) => {
      await act(async () => {
        render(
          <ToastProvider>
            <Push tone={tone} />
          </ToastProvider>,
        );
      });

      const toast = screen.getByRole("status");
      expect(toast).toHaveTextContent(/^Saved draft$/);
      expect(toast.querySelector("svg[aria-hidden='true']")).not.toBeNull();
      expect(toast.querySelector(".material-symbols-outlined")).toBeNull();
    },
  );
});
