// Shared class strings for the desktop workspace pages. Kept at module level
// so they are not rebuilt on every render or threaded through props.

const easeOut = "[transition-timing-function:cubic-bezier(0.22,1,0.36,1)]";

export const blockClass =
  "grid content-start gap-6 animate-[fadeIn_0.3s_cubic-bezier(0.22,1,0.36,1)_0.1s_both]";
export const paneHeadClass = "grid gap-1.5";
export const subtitleClass =
  "text-[0.9rem] leading-[1.5] text-[var(--color-text-secondary)]";
export const paneGridClass =
  "grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-6 max-[1280px]:grid-cols-[repeat(auto-fit,minmax(260px,1fr))] max-[1080px]:grid-cols-[repeat(auto-fit,minmax(240px,1fr))]";
export const panelCardClass = `relative grid content-start gap-[18px] overflow-hidden rounded-[20px] border border-[var(--color-line)] bg-[var(--color-bg-card)] p-6 transition-all duration-300 ${easeOut} before:absolute before:left-0 before:right-0 before:top-0 before:h-px before:bg-[linear-gradient(90deg,transparent,var(--color-line-soft),transparent)] hover:-translate-y-0.5 hover:border-[var(--color-line-strong)] hover:bg-[var(--color-bg-card-hover)] hover:shadow-[0_8px_20px_var(--color-surface-deep-20)]`;
export const h3Class =
  "text-[1.1rem] font-semibold tracking-[0.01em] text-white";
export const dataListClass = "grid gap-[18px]";
export const dataItemClass = "grid gap-1";
export const dataLabelClass =
  "text-[0.75rem] font-semibold uppercase tracking-[0.05em] text-[var(--color-text-muted)]";
export const dataValueClass = `break-all rounded-[8px] border border-[var(--color-line)] bg-[var(--color-surface-deep-20)] px-3 py-2 font-mono text-[0.9rem] leading-[1.4] text-[var(--color-text-primary)] transition-all duration-150 ${easeOut} hover:border-[var(--color-line-strong)] hover:bg-[var(--color-surface-soft-hover)]`;
export const summaryGridClass =
  "grid list-none grid-cols-[repeat(auto-fit,minmax(100px,1fr))] gap-[18px] p-0";
export const summaryItemClass = `grid gap-1 rounded-[12px] border border-[var(--color-line)] bg-[var(--color-surface-deep-20)] px-3 py-4 text-center transition-transform duration-150 ${easeOut} hover:scale-[1.03] hover:border-[var(--color-line-strong)] hover:bg-[var(--color-surface-soft-hover)]`;
export const summaryValueClass = "text-[1.4rem] font-bold text-white";
export const summaryLabelClass =
  "text-[0.8rem] font-medium uppercase tracking-[0.05em] text-[var(--color-text-muted)]";
export const overviewListClass = "flex flex-wrap content-start gap-2";
export const overviewChipClass = `rounded-[8px] border border-[var(--color-line)] bg-[var(--color-surface-soft-hover)] px-2.5 py-1.5 font-mono text-[0.8rem] text-[var(--color-text-secondary)] transition-all duration-150 ${easeOut} hover:border-[var(--color-line-strong)] hover:bg-[var(--color-surface-subtle-hover)] hover:text-white`;
export const actionsRowClass = "flex flex-wrap gap-[18px]";
export const inputBaseClass =
  "w-full rounded-[12px] border border-[var(--color-line-strong)] bg-[var(--color-surface-deep-20)] px-[14px] py-3 text-[0.95rem] text-[var(--color-text-primary)] shadow-[inset_0_2px_4px_var(--color-surface-deep-10)] transition-all duration-200 placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-brand-primary)] focus:bg-[var(--color-surface-deep-30)] focus:shadow-[0_0_0_3px_var(--color-brand-primary-ring-strong),inset_0_2px_4px_var(--color-surface-deep-10)] focus:outline-none";
export const selectClass = `${inputBaseClass} cursor-pointer appearance-none pr-10`;
export const detailsClass = "mt-3";
export const metricsClass =
  "flex justify-between gap-3 font-mono text-[0.85rem] text-[var(--color-text-muted)]";
