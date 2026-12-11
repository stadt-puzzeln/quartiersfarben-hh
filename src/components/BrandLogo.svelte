<script>
  import { kantonLogoHref } from "$lib/settings.js";

  /** @type {string} */
  export let href = kantonLogoHref;

  export let targetBlank = true;

  /** @type {string} */
  export let ariaLabel = "Quartiersfarben Hamburg – ein Projekt von Stadtpuzzeln";

  /**
   * Sidebar: block-level full width. Matches StataBS `BSLogo` when false.
   */
  export let compact = false;

  /** Single horizontal row with lang / links: shrink + truncate on narrow viewports. */
  export let headerRow = false;
</script>

<a
  {href}
  target={targetBlank ? "_blank" : undefined}
  rel={targetBlank ? "noopener noreferrer" : undefined}
  aria-label={ariaLabel}
  class="flex min-w-0 max-w-full items-center gap-2 no-underline hover:opacity-80 sm:gap-3 {compact &&
  headerRow
    ? 'block'
    : compact
      ? 'w-full'
      : 'inline-flex'}"
>
  <img
    src="/stadtpuzzeln-mark.svg"
    alt=""
    aria-hidden="true"
    class="h-[32px] w-auto shrink-0 lg:h-[44px]"
  />
  <span class="flex min-w-0 flex-col leading-none">
    <span
      class="truncate font-bold text-blue-900 {headerRow
        ? 'text-lg lg:text-xl xl:text-2xl'
        : 'text-base lg:text-lg xl:text-2xl'}"
      title="Quartiersfarben Hamburg"
    >
      <span class="sr-only">Herausgeber/Publisher:</span>
      Quartiersfarben
    </span>
    <span
      class="truncate text-[0.7rem] font-medium uppercase tracking-wide text-gray-500 lg:text-xs"
    >
      von Stadtpuzzeln
    </span>
  </span>
</a>
