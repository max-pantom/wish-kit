// Signal analytics (signal.primitive8.cc). The script tag is in each page's <head>; page views are automatic.
// Every call is optional, so the site works the same when the script is blocked.
declare global {
  interface Window {
    signal?: (name: string, props?: Record<string, string>) => void;
  }
}

export const track = (name: string, props?: Record<string, string>) => window.signal?.(name, props);

const REPO = "https://github.com/max-pantom/wish-kit";
document.addEventListener("click", (e) => {
  const link = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
  if (link?.href.startsWith(REPO)) track("github_opened", { path: link.href.slice(REPO.length) || "/" });
});
